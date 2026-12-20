// Inspect the deployable ARM template without an Azure login.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

const {parameters,resources,variables,outputs} = JSON.parse(await readFile(process.argv[2],'utf8'))
function one(type) {
  const found = Object.values(resources).filter(resource=>resource.type===type)
  assert.equal(found.length,1,type)
  return found[0]
}

const budget = one('Microsoft.Consumption/budgets')
const site = one('Microsoft.Web/staticSites')
const plan = one('Microsoft.Web/serverfarms')
const storage = one('Microsoft.Storage/storageAccounts')
const app = one('Microsoft.Web/sites')
assert.equal(parameters.alertEmail.type.toLowerCase(),'securestring')
assert.equal(parameters.alertEmail.defaultValue,undefined)
assert.equal(parameters.monthlyBudget.defaultValue,5)
assert.equal(parameters.monthlyBudget.maxValue,5)
assert.equal(budget.properties.filter,undefined)
assert.equal(budget.condition,undefined)
assert.equal(budget.properties.amount,"[parameters('monthlyBudget')]")
assert.equal(budget.properties.timeGrain,'Monthly')
assert.deepEqual(budget.properties.notifications.actual80,{
  enabled:true,operator:'GreaterThanOrEqualTo',thresholdType:'Actual',
  threshold:80,contactEmails:["[parameters('alertEmail')]"]
})
for (const resource of [site,plan,storage]) {
  assert.ok(resource.dependsOn.some(dep=>dep.includes(budget.type)),'Budget must be created first')
}

assert.equal(site.sku.name,'Free')
assert.equal(plan.sku.name,'FC1')
assert.equal(app.properties.httpsOnly,true)
const {functionAppConfig,siteConfig} = app.properties
assert.deepEqual(functionAppConfig.scaleAndConcurrency,{maximumInstanceCount:1,instanceMemoryMB:512})
assert.deepEqual(functionAppConfig.runtime,{name:'dotnet-isolated',version:'10.0'})
assert.match(outputs.siteOrigin.value,/Microsoft\.Web\/staticSites.*swa-learn-stage-.*defaultHostname/)
assert.deepEqual(siteConfig.cors,{allowedOrigins:[outputs.siteOrigin.value],supportCredentials:false})
assert.equal(parameters.enableTestStore.defaultValue,false)
const settings = Object.fromEntries(siteConfig.appSettings.map(({name,value})=>[name,value]))
assert.equal(settings.LearnerEnableTestStore,"[string(parameters('enableTestStore'))]")
assert.equal(settings.AzureWebJobsStorage__accountName,storage.name)
assert.equal(settings.AzureWebJobsStorage,undefined)

assert.equal(storage.properties.allowBlobPublicAccess,false)
assert.equal(storage.properties.allowSharedKeyAccess,false)
assert.equal(one('Microsoft.Storage/storageAccounts/blobServices/containers').properties.publicAccess,'None')
assert.equal(app.identity.type,'SystemAssigned')
assert.equal(functionAppConfig.deployment.storage.authentication.type,'SystemAssignedIdentity')
const role = one('Microsoft.Authorization/roleAssignments')
assert.match(role.scope,/Microsoft\.Storage\/storageAccounts.*llapistage/)
assert.match(role.properties.principalId,/Microsoft\.Web\/sites.*learn-stage-.*identity\.principalId/)
assert.equal(role.properties.roleDefinitionId,"[variables('blobOwner')]")
assert.match(variables.blobOwner,/b7e6dc6d-f1e8-4753-8033-0f276bb0955b/)
assert.deepEqual(Object.keys(outputs).sort(),['apiOrigin','appName','siteOrigin'])
assert.doesNotMatch(JSON.stringify(outputs),/listKeys|listSecrets|alertEmail/i)
console.log('Verified staging budget, hosting, browser origin, profile defaults and storage identity.')

if (process.argv[3]) {
  const portal = JSON.parse(await readFile(process.argv[3],'utf8'))
  const rows = Object.values(portal.resources)
  const module = rows.find(row=>row.type==='Microsoft.Resources/deployments')
  assert.equal(module.name,'api-stage')
  assert.equal(module.properties.mode,'Incremental')
  assert.equal(module.properties.parameters.enableTestStore.value,false)
  assert.equal(module.properties.parameters.monthlyBudget.value,5)
  assert.deepEqual(module.properties.template.resources,resources)
  assert.equal(portal.parameters.enableMainPublisher.defaultValue,false)
  assert.match(portal.variables.publish,/enableMainPublisher.*resourceGroup\(\).name, 'rg-learner-api-stage'/)
  assert.equal(rows.length,5)
  for (const row of rows.filter(row=>row!==module)) assert.equal(row.condition,"[variables('publish')]")
  const role = rows.find(row=>row.type==='Microsoft.Authorization/roleDefinitions')
  assert.deepEqual(role.properties.permissions,[{
    actions:['Microsoft.Web/sites/read','Microsoft.Web/sites/publish/Action'],
    dataActions:[],notActions:[],notDataActions:[]
  }])
  assert.deepEqual(role.properties.assignableScopes,['[resourceGroup().id]'])
  const grant = rows.find(row=>row.type==='Microsoft.Authorization/roleAssignments')
  assert.match(grant.scope,/Microsoft.Web\/sites.*learn-stage-/)
  const trust = rows.find(row=>row.type.endsWith('/federatedIdentityCredentials'))
  assert.deepEqual(trust.properties,{
    issuer:'https://token.actions.githubusercontent.com',
    subject:'repo:tyson-benson/language-learning:ref:refs/heads/main',
    audiences:['api://AzureADTokenExchange']
  })
  console.log('Verified portal template, exact main branch trust and app-only publish role.')
}

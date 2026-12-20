import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'

function read(path) {
  const template = JSON.parse(readFileSync(path,'utf8'))
  delete template.metadata?._generator
  return template
}

const portal = read(new URL('portal.json',import.meta.url))
const template = read(new URL('site-publisher.json',import.meta.url))
const resources = Object.values(template.resources)
const definition = 'Microsoft.Authorization/roleDefinitions'
const assignment = 'Microsoft.Authorization/roleAssignments'
const role = resources.find(r=>r.type===definition)
const grant = resources.find(r=>r.type===assignment)

// The API workflow supplies an independent compilation. Course-only builds
// can check the exact deployable permissions without installing Bicep.
if (process.env.SITE_PUBLISHER_TEMPLATE) {
  test('the checked-in site publisher matches the freshly compiled Bicep',()=>{
    assert.deepEqual(read(process.env.SITE_PUBLISHER_TEMPLATE),template)
  })
}

test('site publication is opt-in, limited to the staging group and changes only RBAC',()=>{
  assert.deepEqual(Object.keys(template.parameters),['enableMainSitePublisher'])
  assert.equal(template.parameters.enableMainSitePublisher.type,'bool')
  assert.equal(template.parameters.enableMainSitePublisher.defaultValue,false)
  assert.equal(template.variables.publish,
    "[and(parameters('enableMainSitePublisher'), equals(resourceGroup().name, 'rg-learner-api-stage'))]")
  assert.deepEqual(resources.map(r=>r.type).sort(),[assignment,definition])
  for (const resource of resources) {
    assert.equal(resource.condition,"[variables('publish')]")
    assert.equal(resource.resources,undefined)
  }
  assert.equal(template.outputs,undefined)
  assert.doesNotMatch(JSON.stringify(template),/listSecrets\(|listKeys\(/i)
})

test('a distinct custom role allows only staging site read and deployment token retrieval',()=>{
  assert.equal(role.name,"[guid(resourceGroup().id, 'publish-staging-static-site')]")
  assert.notEqual(role.name,portal.resources.find(r=>r.type===definition).name)
  assert.equal(role.properties.type,'CustomRole')
  assert.deepEqual(role.properties.assignableScopes,['[resourceGroup().id]'])
  assert.deepEqual(role.properties.permissions,[{
    actions:['Microsoft.Web/staticSites/read','Microsoft.Web/staticSites/listSecrets/action'],
    notActions:[],dataActions:[],notDataActions:[]
  }])
})

test('the existing main-only identity gets one assignment on the existing stage Static Web App',()=>{
  const publisher = portal.resources.find(r=>r.type==='Microsoft.ManagedIdentity/userAssignedIdentities')
  const federation = portal.resources.find(r=>r.type===publisher.type+'/federatedIdentityCredentials')
  assert.deepEqual(federation.properties,{
    issuer:'https://token.actions.githubusercontent.com',
    subject:'repo:tyson-benson/language-learning:ref:refs/heads/main',
    audiences:['api://AzureADTokenExchange']
  })
  const stage = portal.resources.find(r=>r.name==='api-stage').properties.template
  const site = stage.resources.find(r=>r.type==='Microsoft.Web/staticSites')
  assert.equal(site.sku.name,'Free')
  assert.equal(template.variables.suffix,'[uniqueString(resourceGroup().id)]')
  assert.equal(template.variables.suffix,portal.variables.suffix)
  assert.equal(template.variables.suffix,stage.variables.suffix)
  const id = r=>"resourceId('"+r.type+"', "+r.name.slice(1,-1)+")"
  assert.equal(grant.scope,'['+id(site)+']')
  assert.deepEqual(grant.properties,{
    principalId:"[reference("+id(publisher)+", '"+publisher.apiVersion+"').principalId]",
    principalType:'ServicePrincipal',
    roleDefinitionId:'['+id(role)+']'
  })
  assert.deepEqual(grant.dependsOn,[grant.properties.roleDefinitionId])
})

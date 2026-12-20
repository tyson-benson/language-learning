// The portal generates an outer deployment name. Keep the inner name stable
// for the release and cost checks, with the disposable profile store disabled.
@secure()
@minLength(5)
param alertEmail string

@description('First day of the initial UTC budget month. Reuse it when redeploying.')
param budgetStart string = utcNow('yyyy-MM-01')

module stage './staging.bicep' = {
  name: 'api-stage'
  params: {
    alertEmail: alertEmail
    monthlyBudget: 5
    budgetStart: budgetStart
    enableTestStore: false
  }
}

output appName string = stage.outputs.appName
output apiOrigin string = stage.outputs.apiOrigin
output siteOrigin string = stage.outputs.siteOrigin

@description('Opt in only for the tyson-benson/language-learning repository. Grant main permission to publish this staging worker. Disabling the option later does not revoke an existing assignment.')
param enableMainPublisher bool = false

var suffix = uniqueString(resourceGroup().id)
var publish = enableMainPublisher && resourceGroup().name == 'rg-learner-api-stage'

resource worker 'Microsoft.Web/sites@2024-11-01' existing = {
  name: 'learn-stage-${suffix}'
}

resource publisher 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = if (publish) {
  name: 'publish-learn-stage-${suffix}'
  location: resourceGroup().location
  dependsOn: [stage]
}

resource federation 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = if (publish) {
  parent: publisher
  name: 'learner-api-main'
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: 'repo:tyson-benson/language-learning:ref:refs/heads/main'
    audiences: ['api://AzureADTokenExchange']
  }
}

resource role 'Microsoft.Authorization/roleDefinitions@2022-04-01' = if (publish) {
  name: guid(resourceGroup().id, 'publish-staging-worker')
  properties: {
    roleName: 'Publish learner staging worker ${suffix}'
    description: 'Read the target site and publish its deployment package.'
    type: 'CustomRole'
    permissions: [
      {
        actions: [
          'Microsoft.Web/sites/read'
          'Microsoft.Web/sites/publish/Action'
        ]
        notActions: []
        dataActions: []
        notDataActions: []
      }
    ]
    assignableScopes: [resourceGroup().id]
  }
  dependsOn: [stage]
}

resource grant 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (publish) {
  name: guid(worker.id, publisher.id, role.id)
  scope: worker
  properties: {
    principalId: publisher!.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: role.id
  }
  dependsOn: [stage]
}

output publisherClientId string = publish ? publisher!.properties.clientId : ''

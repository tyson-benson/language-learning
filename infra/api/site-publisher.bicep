// Opt in separately after portal.bicep creates the main-only identity and
// the isolated Static Web App. This deployment never reads the site token.
@description('Allow the existing main publisher to read the staging site and retrieve its deployment token. Turning this off does not revoke an existing grant.')
param enableMainSitePublisher bool = false

var suffix = uniqueString(resourceGroup().id)
var publish = enableMainSitePublisher && resourceGroup().name == 'rg-learner-api-stage'

resource site 'Microsoft.Web/staticSites@2025-03-01' existing = {
  name: 'swa-learn-stage-${suffix}'
}

resource publisher 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: 'publish-learn-stage-${suffix}'
}

resource role 'Microsoft.Authorization/roleDefinitions@2022-04-01' = if (publish) {
  name: guid(resourceGroup().id, 'publish-staging-static-site')
  properties: {
    roleName: 'Publish learner staging site ${suffix}'
    description: 'Read the staging Static Web App and retrieve its deployment token.'
    type: 'CustomRole'
    permissions: [
      {
        actions: [
          'Microsoft.Web/staticSites/read'
          'Microsoft.Web/staticSites/listSecrets/action'
        ]
        notActions: []
        dataActions: []
        notDataActions: []
      }
    ]
    assignableScopes: [resourceGroup().id]
  }
}

resource grant 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (publish) {
  name: guid(site.id, publisher.id, role.id)
  scope: site
  properties: {
    principalId: publisher.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: role.id
  }
}

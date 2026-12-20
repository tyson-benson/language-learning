// Run in a dedicated staging resource group, separate from the site and course media.
var location = resourceGroup().location
param learnerIssuer string = ''
param learnerAudience string = ''
param learnerClientId string = ''
param enableTestStore bool = false

@secure()
@minLength(5)
@description('Required billing contact. Azure stores this address on the budget.')
param alertEmail string

@minValue(1)
@maxValue(5)
@description('Monthly alert budget in the subscription billing currency.')
param monthlyBudget int = 5

@description('First day of the initial budget month. Keep the same date on subsequent deployments.')
param budgetStart string = utcNow('yyyy-MM-01')

var suffix = uniqueString(resourceGroup().id)
var blobOwner = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'b7e6dc6d-f1e8-4753-8033-0f276bb0955b')

// Reserve a distinct origin for later browser sign-in. No production site,
// repository integration or deployment token is required.
resource site 'Microsoft.Web/staticSites@2025-03-01' = {
  name: 'swa-learn-stage-${suffix}'
  location: 'eastasia'
  sku: { name: 'Free', tier: 'Free' }
  properties: {
    stagingEnvironmentPolicy: 'Disabled'
    buildProperties: { skipGithubActionWorkflowGeneration: true }
  }
  dependsOn: [spendingAlert]
}

var origin = 'https://${site.properties.defaultHostname}'

resource storage 'Microsoft.Storage/storageAccounts@2024-01-01' = {
  name: 'llapistage${suffix}'
  location: location
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
  }
  dependsOn: [spendingAlert]
}

resource blobs 'Microsoft.Storage/storageAccounts/blobServices@2024-01-01' = {
  parent: storage
  name: 'default'
}

resource packages 'Microsoft.Storage/storageAccounts/blobServices/containers@2024-01-01' = {
  parent: blobs
  name: 'packages'
  properties: { publicAccess: 'None' }
}

resource plan 'Microsoft.Web/serverfarms@2024-11-01' = {
  name: 'plan-learn-stage-${suffix}'
  location: location
  kind: 'functionapp'
  sku: {
    tier: 'FlexConsumption'
    name: 'FC1'
  }
  properties: { reserved: true }
  dependsOn: [spendingAlert]
}

resource app 'Microsoft.Web/sites@2024-11-01' = {
  name: 'learn-stage-${suffix}'
  location: location
  kind: 'functionapp,linux'
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    functionAppConfig: {
      runtime: {
        name: 'dotnet-isolated'
        version: '10.0'
      }
      deployment: {
        storage: {
          type: 'blobContainer'
          value: '${storage.properties.primaryEndpoints.blob}${packages.name}'
          authentication: { type: 'SystemAssignedIdentity' }
        }
      }
      scaleAndConcurrency: {
        maximumInstanceCount: 1
        instanceMemoryMB: 512
      }
    }
    siteConfig: {
      minTlsVersion: '1.2'
      cors: {
        allowedOrigins: [origin]
        supportCredentials: false
      }
      appSettings: [
        { name: 'AzureWebJobsStorage__accountName', value: storage.name }
        { name: 'LearnerIssuer', value: learnerIssuer }
        { name: 'LearnerAudience', value: learnerAudience }
        { name: 'LearnerClientId', value: learnerClientId }
        { name: 'LearnerEnableTestStore', value: string(enableTestStore) }
      ]
    }
  }
}

resource hostAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: storage
  name: guid(storage.id, app.id, blobOwner)
  properties: {
    principalId: app.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: blobOwner
  }
}

resource spendingAlert 'Microsoft.Consumption/budgets@2024-08-01' = {
  name: 'learner-api-staging'
  properties: {
    category: 'Cost'
    amount: monthlyBudget
    timeGrain: 'Monthly'
    timePeriod: { startDate: '${budgetStart}T00:00:00Z' }
    notifications: {
      actual80: {
        enabled: true
        operator: 'GreaterThanOrEqualTo'
        thresholdType: 'Actual'
        threshold: 80
        contactEmails: [alertEmail]
      }
    }
  }
}

output appName string = app.name
output apiOrigin string = 'https://${app.properties.defaultHostName}'
output siteOrigin string = origin

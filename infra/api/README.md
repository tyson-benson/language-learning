# Stage the learner API independently

The [staging template](staging.bicep) is opt-in. The studio still works as a guest without an API. The profile store holds **disposable test data in memory** and defaults to disabled. Restart, deployment or scaling to zero can erase every profile. Use test identities only. Durable history and sync are separate work under #1291 and #1292.

## Hosting and cost

Both hosts support [.NET 10 isolated](https://learn.microsoft.com/azure/static-web-apps/languages-runtimes).

| Option | Trade-off |
| --- | --- |
| Free Static Web Apps with managed Functions | Lowest fixed cost, same-origin `/api`, and built-in sign-in options. Code release and rollback follow the site. |
| Static Web Apps with a linked Function App | Same-origin routing to an independently managed backend. [Linking requires Standard](https://learn.microsoft.com/azure/static-web-apps/apis-overview). |
| Free site calling a separate [Flex Consumption app](https://learn.microsoft.com/azure/azure-functions/flex-consumption-plan) directly | Selected for staging. Independent API release and rollback, managed storage identity, no fixed plan upgrade. Requires exact CORS configuration and a delegated access token. |

Use `{apiOrigin}/api/v1` on the Function App. The site sends an Entra External ID bearer token for private requests. CORS allows only the staging site's default HTTPS origin. The [worker verifies the token](../../docs/learner-api.md) on each profile request. Public lessons, guest saves and media have no dependency on this host.

The plan uses 512 MB, one on-demand instance at most and zero always-ready instances. Expect cold starts. At 10,000 isolated executions billed for one second each, monthly use would be 5,000 GB-s and 10,000 executions. That fits within the [PAYG on-demand grants](https://azure.microsoft.com/pricing/details/functions/) of 100,000 GB-s and 250,000 executions **if available across the subscription**. Longer executions and other apps consume those grants. Add [storage](https://azure.microsoft.com/pricing/details/storage/blobs/), network and applicable [identity costs](https://azure.microsoft.com/pricing/details/microsoft-entra-external-id/). Confirm the region and billing currency in the [calculator](https://azure.microsoft.com/pricing/calculator/) before provisioning.

Pass a billing contact to enable the group [budget alert](https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets). The default alerts at 80% of five billing-currency units per month. Notifications may lag by more than a day and spending continues. Review actual Cost Analysis totals and [Functions metrics](https://learn.microsoft.com/azure/azure-functions/monitor-functions-reference) after the rehearsal. Record execution count and divide `OnDemandFunctionExecutionUnits` by 1,024,000 for GB-s. No application telemetry workspace is provisioned.

## Prepare a staging release

Use a dedicated API resource group and a separate staging Static Web App in the same subscription. [The site template](../azuredeploy.json) can create the latter. Register a staging-only SPA and API in External ID as described in the [API contract](../../docs/learner-api.md). Configure the SPA's registered redirect on the staging site. Keep credentials out of parameters, ZIPs and web assets.

Use Azure CLI with Bicep, .NET 10, Node 24 and zip. Run the following in Bash from the repository root. The provisioning principal needs deployment and resource writes in the staging group, storage role assignment permission there, budget write if selected, and read access to the staging site. The runtime receives [Storage Blob Data Owner](https://learn.microsoft.com/azure/azure-functions/manage-connections) on its own private host and package account only. No media or site permissions are granted.

```bash
set -euo pipefail
az account show --query '{subscription:id, name:name}'
region=australiaeast
group=rg-learner-api-stage
az functionapp list-flexconsumption-runtimes --location "$region" -o table
az group create -n "$group" -l "$region" -o none

# Set these values from the staging site and the two app registrations.
params=(
  stagingSiteGroup="${STAGE_SITE_GROUP:?}" stagingSiteName="${STAGE_SITE_NAME:?}"
  learnerIssuer="${LEARNER_ISSUER:?}" learnerAudience="${API_CLIENT_ID:?}"
  learnerClientId="${SPA_CLIENT_ID:?}" alertEmail="${BUDGET_EMAIL:-}"
  budgetStart="${BUDGET_START:-$(date -u +%Y-%m-01)}" monthlyBudget=5
  enableTestStore=false
)
az deployment group what-if -g "$group" -f infra/api/staging.bicep -p "${params[@]}"
```

Verify the region offers `dotnet-isolated 10.0`, the target site is staging, and no production resource changes appear. Keep the original budget start date on subsequent deployments. Omitting the email on a later incremental deployment leaves any existing budget in place.

```bash
az deployment group create -g "$group" -n api-stage -f infra/api/staging.bicep -p "${params[@]}" -o none
read_stage_output() { az deployment group show -g "$group" -n api-stage --query "properties.outputs.$1.value" -o tsv; }
app=$(read_stage_output appName)
api=$(read_stage_output apiOrigin)
site=$(read_stage_output siteOrigin)
release=$(mktemp -d)
dotnet publish api/Learner.Api -c Release -o "$release/publish"
(cd "$release/publish" && test -f host.json && test ! -f local.settings.json && zip -qr "$release/api.zip" .)
az functionapp deployment source config-zip -g "$group" -n "$app" --src "$release/api.zip" -o none
node infra/api/smoke.mjs "$api" "$site" disabled
```

## Rehearse and roll back

1. Allow time for the identity assignment to propagate before [publishing the ZIP](https://learn.microsoft.com/azure/azure-functions/flex-consumption-how-to). Keep the last known-good ZIP and deployment settings privately. Limit the release principal to deployment on this Function App.
2. To exercise profiles, change `enableTestStore` to `true`, rerun the deployment and run `node infra/api/smoke.mjs "$api" "$site" test`. Compare first and warm request times. Reject any unexpected CORS grant, public profile response or mismatch in the selected mode.
3. For an authenticated GET, pipe a short-lived staging access token from a trusted token provider into `node infra/api/smoke.mjs "$api" "$site" test --signed-in` on standard input after checking the exact API hostname. Never pass the token on the command line. Then follow the contract for a conditional profile write, a stale retry and a second learner. Check that the browser can read the ETag. Record status, timing and request ID only. Keep credentials, learner IDs, bodies and recordings out of logs.
4. Block just the API origin in the test browser and confirm an already loaded exercise and hosted lesson still work. Disable the profile integration, redeploy with `enableTestStore=false` and repeat the disabled smoke check. To roll back the binary, republish the previous ZIP with the same CLI command. Leave the studio, its browser data and the media account untouched.

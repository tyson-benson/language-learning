# Stage the learner API independently

The [staging template](staging.bicep) is opt-in. The studio still works as a guest without an API. The template defaults to disabled profiles. Its test store holds **disposable test data in memory**. Restart, deployment or scaling to zero can erase that test store. [Hosted staging](../../docs/learner-storage.md#deployment-decision) uses Azure SQL for signed-in profiles. Use test identities only. Durable history and sync are separate work under #1291 and #1292.

The package includes approved course catalogues and an optional study-history
route. Keep `LearnerEnableJournal` absent or false for a profile-only release.
The test store cannot enable the route. CI grants no SQL memberships and
does not change the sign-in app.

## Preserve the hosted SQL configuration

The original template creates a baseline. It omits the SQL settings and
the Function's VNet integration. Review the deployment preview before using
it against an existing app. A full redeployment can replace those settings.
A normal code release uses the worker workflow.

1. Keep the existing CORS and identity settings, system-assigned identity and
   subnet integration. Match the workflow's expected mode to the target.
   The default **disabled** mode requires both store flags off. For existing
   SQL staging use **sql** or **journal** to preserve signed-in access.
2. Confirm migration 001 and procedure execution for the Function identity.
   Set `LearnerSqlConnection` to
   `Server=tcp:<server>.database.windows.net,1433;Initial Catalog=learner-stage;Authentication=Active Directory Managed Identity;Encrypt=True;TrustServerCertificate=False;`.
   Supply neither a password nor a client ID for the system-assigned identity.
3. Keep `LearnerEnableTestStore=false` and set `LearnerEnableSqlStore=true`.
   Check for `profiles=sql` and rejection of anonymous reads. Verify a real
   authenticated save and reload. Health alone never opens a SQL connection.
4. For rollback, turn both flags off. Preserve the database and revision history.
   Switching to the temporary store would allocate unrelated identities.

## Enable study history on staging

1. Keep the staging SQL store and managed identity. With the journal switch
   off, verify the existing migration and profile grant before adding the
   [journal role](../../database/README.md#007--journal-worker-role). Apply
   migrations 002 through 007 in order. Only the existing Function principal
   needs membership in `LearnerJournalRuntime`. Keep the SQL firewall narrow.
2. Expose the delegated `journal.sync` scope beside `profile.readwrite`
   on the existing staging API and authorise the staging SPA for that scope.
   No Graph, directory role or application permission is required.
3. Set a fresh GUID for `LearnerJournalDeploymentId` shared by the workers
   and set `LearnerEnableJournal=true` on the staging Function. Publish
   **Check learner API** from main with **journal**, the exact staging origins
   and the publish option. Verify SQL health, the sync preflight and anonymous
   401 challenge. An anonymous probe never opens the database.
4. Run **Publish the staging studio** with **journal**. It checks the worker
   before building and compares the deployed account frame and bootstrap
   with the release files. Verify an [authenticated two-browser journey](../../docs/identity.md#optional-study-history-build).
5. To suspend sync, turn off `LearnerEnableJournal` and republish the staging
   site in **identity** mode. Preserve the schema, queues and SQL profiles.
   For a new deployment boundary, rotate the deployment GUID after draining
   the old worker sessions.

## Hosting and cost

Both hosts support [.NET 10 isolated](https://learn.microsoft.com/azure/static-web-apps/languages-runtimes).

| Option | Trade-off |
| --- | --- |
| Free Static Web Apps with managed Functions | No plan upgrade, same-origin `/api`, and built-in sign-in options. Allow for a cold first request. Code release and rollback follow the site. |
| Static Web Apps with a linked Function App | Same-origin routing to an independently managed backend. [Linking requires Standard](https://learn.microsoft.com/azure/static-web-apps/apis-overview). |
| Free site calling a separate [Flex Consumption app](https://learn.microsoft.com/azure/azure-functions/flex-consumption-plan) directly | Selected for staging. Independent API release and rollback, managed storage identity, no fixed plan upgrade. Requires exact CORS configuration and a delegated access token. |

Use `{apiOrigin}/api/v1` on the Function App. The site sends an Entra External ID bearer token for private requests. CORS allows only the staging site's default HTTPS origin. The [worker verifies the token](../../docs/learner-api.md) on each profile request. Public lessons, guest saves and media have no dependency on this host.

The plan uses 512 MB, a [limit of one on-demand instance](https://learn.microsoft.com/azure/azure-functions/event-driven-scaling#limit-scale-out) for the HTTP group and zero always-ready instances. Expect cold starts. At 10,000 isolated executions billed for one second each, monthly use would be 5,000 GB-s and 10,000 executions. That fits within the [PAYG on-demand grants](https://azure.microsoft.com/pricing/details/functions/) of 100,000 GB-s and 250,000 executions **if available across the subscription**. Longer executions and other apps consume those grants. Add [storage](https://azure.microsoft.com/pricing/details/storage/blobs/), network and applicable [identity costs](https://azure.microsoft.com/pricing/details/microsoft-entra-external-id/). Confirm the region and billing currency in the [calculator](https://azure.microsoft.com/pricing/calculator/) before provisioning.

A group [budget](https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets) and contact are required. Azure creates the budget before the hosts and storage. At the default five billing-currency units per month, the actual-cost notification triggers at four. Notifications can lag by more than a day. Spending continues after an alert. No telemetry workspace is provisioned.

## What runs without Azure access

The [API workflow](../../.github/workflows/learner-api.yml) runs on API, database and staging tooling changes independently of course-only releases. It has read-only repository access. SQL schema and replay checks belong to #1291.

- Run the .NET profile tests, check the compiled Bicep template and run `node --test infra/api/*.test.mjs`.
- Start the published worker under Functions Core Tools in six fresh directories. Check health, unique request IDs, browser headers, profile GET and PUT and all six [journal operations](../../docs/learner-api.md#study-history). Exercise disabled, test, SQL, journal, SQL and disabled modes. The SQL check uses a dummy loopback address. No signed-in test uses a live identity.
- Play B01-09, seek, resume a practice turn, grade a review, export progress and reopen a new tab. Block the API in the browser and verify one saved grade and one pending journal entry. Pull requests run over loopback HTTP and offline. Main uses the current Azure site and a separate offline build. This never stops a service.
- Package the checked worker, including its hidden Functions files, and verify the checksum. Main retains the release for 14 days. Preserve a successful release privately before replacing it.

[First rehearsal](https://github.com/tyson-benson/language-learning/actions/runs/50628930445) on the Linux runner, with 20 warm health checks per worker and zero unexpected responses:

| Profile setting | Start through first health | Warm median | Warm p95 | Anonymous GET and PUT |
| --- | ---: | ---: | ---: | ---: |
| Disabled | 2,713 ms | 2.28 ms | 10.25 ms | 503 |
| Disposable test store | 2,113 ms | 2.10 ms | 10.01 ms | 401 |
| Disabled again | 2,108 ms | 2.09 ms | 10.23 ms | 503 |

The loopback and offline journeys each recovered one grade with zero guest API requests. These worker timings measure local processes. Hosted Functions latency, live CORS, signed-in isolation and actual Azure charges still require a staging deployment.

## Provision an isolated stage

Use Bash, Azure CLI with Bicep and Node 24 at the repository root. Select the intended subscription. The template creates its own Free Static Web App in East Asia to reserve an exact browser origin. The [separate staging workflow](../../.github/workflows/learner-site.yml) can publish a guest build before identity is available. The first deployment needs no identity registrations.

The provisioning principal needs resource deployment, budget write and storage role assignment permissions in the dedicated group. Creating the group itself requires subscription-level group creation permission. The runtime receives [Storage Blob Data Owner](https://learn.microsoft.com/azure/azure-functions/manage-connections) on its own private host and package account only. Grant no access to public course media or the live site.

```bash
set -euo pipefail
az account show --query '{subscription:id, name:name}'
export AZURE_SUBSCRIPTION_ID="${AZURE_SUBSCRIPTION_ID:?Set the approved subscription ID}"
test "$(az account show --query id -o tsv)" = "$AZURE_SUBSCRIPTION_ID"
region=australiaeast
group=rg-learner-api-stage
az functionapp list-flexconsumption-runtimes --location "$region" --runtime dotnet-isolated -o table
```

Confirm version 10.0 is offered. Set `BUDGET_EMAIL` privately. Set `BUDGET_START` to the first day of the initial budget month in YYYY-MM-01 format and retain it on redeployment. After approval for the PAYG resources, create the staging group and inspect the planned changes.

```bash
az group create -n "$group" -l "$region" -o none
params=(alertEmail="${BUDGET_EMAIL:?}" budgetStart="${BUDGET_START:?}" monthlyBudget=5 enableTestStore=false)
stage=(-g "$group" -n api-stage -f infra/api/staging.bicep)
az deployment group what-if "${stage[@]}" -p "${params[@]}"
```

Check the group, region, alert, Free site, FC1 plan, private storage and role scope before applying. Keep the preview private because it may show the contact address.

```bash
az deployment group create "${stage[@]}" -p "${params[@]}" -o none
read_stage_output() { az deployment group show -g "$group" -n api-stage --query "properties.outputs.$1.value" -o tsv; }
api=$(read_stage_output apiOrigin)
site=$(read_stage_output siteOrigin)
```

## Portal deployment and passwordless publishing

For an operator without local Azure CLI access, the [portal template](portal.bicep) wraps the same resources in a deployment named `api-stage`. Rebuild it with `bicep build infra/api/portal.bicep --outfile infra/api/portal.json`. CI checks the [compiled template](portal.json) against source. In Custom deployment, select the dedicated **rg-learner-api-stage** group in Australia East. Use an immutable commit URL with the [Deploy to Azure link](https://learn.microsoft.com/azure/azure-resource-manager/templates/deploy-to-azure-button). Enter the billing contact only in the secure portal parameter.

Opt in to `enableMainPublisher` only for this repository. The operator needs permission to create the managed identity, its federation, the scoped custom role and its assignment. The role grants only site read and [SCM publication](https://learn.microsoft.com/azure/app-service/resources-kudu) on this one staging app. The trust is bound to `tyson-benson/language-learning` on `refs/heads/main` and excludes pull requests. Treat changes to workflows on main as privileged. Published code runs with the app’s host storage identity. Never use this staging app or storage account for live learner information. To revoke access, remove the assignment and the federated credential. Incremental deployment with the flag off cannot revoke them.

Store `publisherClientId`, tenant ID and subscription ID in the repository’s Actions secrets as `LEARNER_STAGE_CLIENT_ID`, `LEARNER_STAGE_TENANT_ID` and `LEARNER_STAGE_SUBSCRIPTION_ID`. No client secret or publish profile is needed. The publisher cannot inspect budget contacts or app settings. Before each manual release, verify the unfiltered group budget and alert, the exact CORS origin and expected store flags. In **Check learner API**, run the workflow on main with both deployment origins and the publish option selected. The job uses the checked package from that run. A push or pull request never triggers staging publication.

## Publish the separate staging website

The [website publisher](site-publisher.bicep) is a second, independent opt-in.
Deploy its [compiled template](site-publisher.json) incrementally in
`rg-learner-api-stage` with `enableMainSitePublisher=true` after provisioning the
worker publisher. It assigns the existing main-branch identity a custom role
on the one staging Static Web App. The role reads site metadata and retrieves
the [site deployment token](https://learn.microsoft.com/cli/azure/staticwebapp/secrets).
It grants no permission to edit the worker configuration, production site,
course storage or budget. The deployed site is public. Use only test data.

On **main**, run **Publish the staging studio** manually. The guest option
also serves as rollback. The **demo** option enables [two simulated learners](../../docs/identity.md#try-simulated-learners-on-azure)
and checks their isolation in Chromium before and after publishing. Neither
option needs an API or registration. For **identity**,
configure the [external directory and API](../../docs/identity.md) first and set
these repository variables to the public identifiers of the test registrations.

| Variable | Value |
| --- | --- |
| `LEARNER_EXTERNAL_SUBDOMAIN` | First label of the external tenant's ciamlogin.com hostname |
| `LEARNER_EXTERNAL_TENANT_ID` | External directory GUID from the issuer URL. Keep the Azure publisher tenant separate. |
| `LEARNER_EXTERNAL_SPA_ID` | Browser application client ID |
| `LEARNER_EXTERNAL_API_ID` | API application client ID |

Keep the subscription directory and publisher IDs in the existing Actions
secrets. These are separate from the browser settings. Before publishing, the identity workflow
requires the same enabled store (`test` or `sql`) across eleven health checks.
It also checks CORS and a 401 Bearer challenge for anonymous profile reads.
These probes do not open a SQL connection. Verify an authenticated read, save
and reload before relying on persistence.
Each mode bundles its own course files. A separate job signs in, checks the
exact Free site, masks its token and passes it directly to the deployment
action. It checks deployed bytes and verifies the sign-in callback is present
only for the identity build. A failed verification may follow a successful
upload. Check which build is live before retrying.

To withdraw website publication rights, remove the **Publish learner staging
site** assignment from the staging site and reset its deployment token. Setting
the opt-in flag to false leaves the existing assignment in place. Removing
the shared federated credential would also disable worker deployments.

## Release and roll back

Allow the storage role to propagate. For a CLI release the operator needs read access to this deployment, both host resources and the group budget, plus [package deployment](https://learn.microsoft.com/azure/azure-functions/flex-consumption-how-to) on this Function App only. Select a successful main run at the intended commit and use its artifact unchanged. The checksum detects accidental changes. Verify provenance through the workflow run.

```bash
release=$(mktemp -d)
gh run download "${RUN_ID:?}" -n "learner-api-${COMMIT_SHA:?}" -D "$release"
node infra/api/release.mjs "$release"
node infra/api/release.mjs "$release" --publish
```

The first call checks the package, subscription, deployment, both hostnames and current budget alert. The second publishes and checks the disabled API. A failed smoke check can occur **after** publication. A null `published` value means the result of the upload is uncertain. Inspect deployment status before retrying. To roll back, restore the disabled parameters, repeat the release with the previous verified artifact and require a passing disabled smoke test. On the first release, keep profiles disabled and stop the staging app if necessary. Leave the public studio, media and browser storage unchanged.

## Measure and verify

- Run `node infra/api/smoke.mjs "$api" "$site" disabled`. Record the first response separately from ten warm samples. The first request may already be warm. Inspect the GET and PUT preflights, untrusted origin rejection and anonymous profile status.
- When the [External ID registrations](../../docs/learner-api.md) are ready, preview and apply the template again using the same budget values, `learnerIssuer`, `learnerAudience`, `learnerClientId` and `enableTestStore=true`. Run the same smoke command with `test`. For one signed-in GET, verify the exact API hostname and pipe a short-lived staging token from a trusted provider to the command with `test --signed-in` via stdin. Keep tokens off the command line. Exercise two disposable accounts, conditional writes and a stale retry using the API contract. Restore the original disabled deployment and repeat the disabled smoke check.
- With an expanded LFS checkout, run `npm ci --ignore-scripts`, `npm run build`, `npx playwright install chromium`, then `node infra/api/check-outage.mjs "$PUBLIC_STUDIO_ORIGIN" "$api"`. Use the public Azure studio origin for the hosted guest journey. The offline leg serves only files from the bundled build.
- Run `node infra/api/usage.mjs` with read access to the deployment, [Functions metrics](https://learn.microsoft.com/azure/azure-functions/monitor-functions-reference) and [group costs](https://learn.microsoft.com/rest/api/cost-management/query/usage). It reports UTC month-to-date executions, GB-s and provisional pre-tax cost in billing currency. Billing is queried even when the worker has no metrics. Incomplete results produce a nonzero exit. Missing or delayed charges stay null. Recheck later and reconcile with Cost Analysis. Retain only the aggregate measurements, status and request IDs.

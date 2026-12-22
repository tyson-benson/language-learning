# Publish lesson media to Azure Blob Storage

The [media template](media-storage.json) adds a dedicated StorageV2 account and a `media` container to an existing Azure resource group. The site URL stays the same, so browser progress stays on the same origin. Storage, transactions and outbound data can incur PAYG charges. The template uses the Hot tier and locally redundant storage.

**Only publish material intended for public distribution.** Anyone with a blob URL can read it. Anonymous clients cannot list the container. The CORS rule gives the studio permission to read responses in a browser. It cannot make a public file private. Keep master recordings, audition takes, learner recordings, keys and private notes outside the published files.

## Create the media resources once

After this change reaches main, [open the media template in Azure Portal](https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Ftyson-benson%2Flanguage-learning%2Fmain%2Finfra%2Fmedia-storage.json) or use the CLI below. This template leaves the existing Static Web App in place.

Use the intended PAYG subscription and an existing project resource group. The generated account name is stable for that group. Inspect the preview for conflicting resources before deployment. The deployment identity needs resource creation rights and permission to assign a role at the container scope. The publisher receives no role on the subscription or resource group.

1. Check the site's actual HTTPS origin. The default is `https://purple-stone-0a8e48d00.3.azurestaticapps.net`. For another hostname set `origin` below to its exact origin without a path or trailing slash. Use the same origin in the build and the CORS rule.
2. Check the repository’s [OIDC subject format](https://docs.github.com/en/actions/reference/security/oidc#immutable-subject-claims). The [repository setting](https://docs.github.com/en/rest/actions/oidc#get-the-customization-template-for-an-oidc-subject-claim-for-a-repository) is available with `gh api repos/tyson-benson/language-learning/actions/oidc/customization/sub` for an authorised user. Use `name` for the name-based subject or `immutable` for the subject containing owner and repository IDs. The template trusts only the chosen main branch subject. An environment-bound job or a custom subject template would require an explicit matching credential.
3. From the repository root in Bash with Azure CLI signed in, review the account and preview the deployment. Replace the example group if needed. Change `location` if the preferred media region differs.

```bash
az account show --query '{subscription:name,id:id,tenant:tenantId}' --output table
group=rg-language-learning
origin=https://purple-stone-0a8e48d00.3.azurestaticapps.net
subject=name
args=(--resource-group "$group" --name language-learning-media
      --template-file infra/media-storage.json
      --parameters location=australiaeast siteOrigin="$origin" oidcSubjectFormat="$subject")
az deployment group validate "${args[@]}" --output none
az deployment group what-if "${args[@]}"
```

After checking the preview, deploy in the same shell. Alternatively, in Azure Portal choose **Deploy a custom template**, load the file in the editor and use the same parameters.

```bash
az deployment group create "${args[@]}" --mode Incremental --query properties.outputs --output json
```

The deployment provisions a user-assigned managed identity and one [federated identity credential](https://learn.microsoft.com/azure/developer/github/connect-from-azure-openid-connect). GitHub Actions obtains a short-lived token for `tyson-benson/language-learning` on `refs/heads/main`. The publisher receives [Storage Blob Data Contributor on the media container](https://learn.microsoft.com/azure/storage/blobs/assign-azure-role-data-access) only. This built-in role includes delete rights. Keep old media for rollback. Shared Key authentication is disabled, HTTPS and TLS 1.2 are required, and the blob service permits cross-origin GET, HEAD and OPTIONS with byte ranges for the configured studio.

If the media account and publisher must be set up separately, use `createPublisher=false` in the deployment parameters. This skips the identity, federation and grant and returns an empty client ID. Reapply with the default setting once the deployer can assign roles, or use a separately configured publisher with equivalent federation and scope. Switching this parameter off during an incremental deployment leaves previously created resources in place.

## Connect GitHub and verify

After the media-aware workflow reaches main, copy each nonempty deployment output's **value** to its matching [Actions repository variable](https://github.com/tyson-benson/language-learning/settings/variables/actions). Leave the existing `AZURE_STATIC_WEB_APPS_API_TOKEN` repository secret in place for the app shell. The media publisher needs no client secret, account key or SAS.

| Repository variable | Deployment output |
| --- | --- |
| `AZURE_CLIENT_ID` | Client ID of the user-assigned identity |
| `AZURE_TENANT_ID` | Microsoft Entra tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Subscription containing the media account |
| `SWA_ORIGIN` | Exact site origin from the CORS rule |
| `MEDIA_BASE_URL` | Public container URL ending in `/media`. Set this last to enable split publication. |

Run the [studio workflow](https://github.com/tyson-benson/language-learning/actions/workflows/azure-static-web-apps.yml) manually on main. Check the upload, verification and site deployment steps. Open `/?lesson=badge-mix-up` at the studio origin, jump to a line, choose **Clear**, and use **Hear word**. Confirm that images and audio come from Blob Storage and the word guide can fetch a recording across origins.

If login fails, compare the federated credential's subject and audience with the main branch job. For an upload permission error check the container role and allow time for Azure role propagation. For browser failures check the full **Origin** and [CORS rule](https://learn.microsoft.com/rest/api/storageservices/cross-origin-resource-sharing--cors--support-for-the-azure-storage-services). Keep the last working site and versioned media available until verification passes. While the complete site still fits the app's limits, clearing `MEDIA_BASE_URL` and running the workflow on main restores bundled delivery. For larger releases republish the last working split release.

## Monitor a split release

The studio workflow reports the SWA size and file count separately from the current manifest’s audio and artwork bytes. The upload step reports new files and bytes only. Repeating a release should add zero bytes. Older hashes still occupy storage, so compare the manifest with the account’s used capacity when reviewing growth.

- The site check warns at 200 MB or 12,000 files and fails above 250 MB or 15,000 files. The combined size warning signals when a bundled rollback may become impractical. Build the actual fallback to check it before relying on it.
- Review [Blob Storage cost drivers](https://learn.microsoft.com/en-us/azure/storage/blobs/blob-storage-estimate-costs) for Australia East, Standard Hot LRS. Count stored bytes across all retained versions, list and upload transactions, reads including range requests, and outbound transfers including verification, streaming and offline downloads. A repeat release still verifies every active file.
- In [Cost Management](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets), filter the resource group budget to the media account. Use the owner’s monthly allowance in the subscription billing currency and notify the owner at 80% and 100% of actual spend. Check transaction and egress trends if an alert fires. Alerts do not cap usage. This template creates no budget or notification recipients.

## Verify and roll back

Before the site changes, the publisher checks every file for its digest, content type, exact browser origin and one-year public immutable cache policy. Each MP3 must also return the expected first byte on a range request. After publication, open the app with a clean browser, then reopen a downloaded lesson offline. Check the artwork, pace changes, seeking, the word guide and saved progress after reconnecting.

If the live checks fail, restore the last tested site using the workflow above. For a bundled fallback, remove only the MEDIA_BASE_URL variable and run main again. Leave the container, publisher and existing URLs intact. Confirm the app uses local media and a saved bookmark resumes. To switch back, restore the container URL from deployment outputs and rerun the checks. The rollback fixture in [media.test.js](../tests/media.test.js) exercises two revisions, bundled fallback and return to split delivery against retained media.

Never expire files based on age alone. Keep hashes referenced by supported releases, rollback builds and offline packs. Before any cleanup, compare an inventory with those manifests, investigate unrecognized paths and review an explicit list of unreferenced files. Retain any file whose use by an older client is uncertain. The workflow performs no deletion.

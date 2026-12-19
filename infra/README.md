# Host the learning studio on Azure

The [template](azuredeploy.json) creates one public Azure Static Web App on the Free plan. All languages use the same site and HTTPS address. The app plays existing recordings. Progress and review dates stay in the learner’s browser, so changing domains creates a separate progress store.

## Connect the site once

1. [Open the template in Azure](https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Ftyson-benson%2Flanguage-learning%2Fmain%2Finfra%2Fazuredeploy.json) after this template is on main. Select the intended subscription and a dedicated resource group such as `rg-language-learning` in Australia East. The Static Web App location defaults to East Asia. Review the Free SKU and deploy.
2. Open the new app and select **Manage deployment token**. Store that token in [GitHub Actions repository secrets](https://github.com/tyson-benson/language-learning/settings/secrets/actions) as `AZURE_STATIC_WEB_APPS_API_TOKEN`. Keep it out of source control and logs. The template deliberately leaves workflow management to this repository.
3. Run [Test and publish the learning studio](https://github.com/tyson-benson/language-learning/actions/workflows/azure-static-web-apps.yml) on main. Pull requests exercise the build without publishing. Main publishes the assembled `dist/site/`. Leave `MEDIA_BASE_URL` unset for bundled delivery.
4. Before bulk audio production, use the [media setup guide](media-storage.md) and [Azure template](media-storage.json) to enable split delivery. The existing Static Web App keeps its hostname. Only the recordings and nested lesson art move to a separate public container.

## Build and inspect

Use Node 24.15 or newer within 24.x from the repository root. Expand Git LFS and prepare the current course packages before running the build. The build replaces the generated site, media and manifest in `dist/`. The source files under `web/` stay unchanged. The CLI also compiles the [Angular dashboard and shared TypeScript services](../docs/frontend-architecture.md) into the site in both delivery modes.

The bundled build works locally, including when opened from an extracted ZIP.

```bash
git lfs pull
npm ci --ignore-scripts
node tools/course-map.cjs check
node tools/sessions.cjs check
node infra/build-site.cjs
node infra/size.mjs dist/site
```

To rehearse split delivery without contacting Azure, run the course checks above and supply a placeholder public container URL. This command only stages the files.

```bash
node infra/build-site.cjs --media-base https://samplemedia.blob.core.windows.net/media
node infra/size.mjs dist/site
node --test tests/media*.test.js
```

| Generated location | Content |
| --- | --- |
| `dist/site/` | Static Web Apps upload. Includes the shell, fonts, CSS backgrounds, course scripts and a content-hashed media index in split mode. |
| `dist/media/` | Public MP3s and nested course WebPs in split mode. Every filename includes the SHA-256 of its bytes. |
| `dist/media-manifest.json` | Release inventory outside the site, with the source path, blob name, SHA-256, byte count and MIME type. |

The split build maps the original course path to its public URL. It rejects Git LFS pointers and URLs containing credentials. A changed take receives a new URL. A change to the course shell alone reuses the existing recordings.

## Publish and verify

The main workflow uses the configured identity. For manual verification of an existing split build, use the same `MEDIA_BASE_URL` and `SWA_ORIGIN` as the [deployment outputs](media-storage.md#connect-github-and-verify). The last command below only reads public files.

```bash
node infra/build-site.cjs --media-base "$MEDIA_BASE_URL"
node infra/size.mjs dist/site
node infra/verify-media.cjs "$SWA_ORIGIN"
```

For a new release, `bash infra/publish-media.sh "$SWA_ORIGIN"` requires Azure CLI with the publisher signed in. It lists existing names, stages missing revisions and uploads them with [upload-batch](https://learn.microsoft.com/cli/azure/storage/blob#az-storage-blob-upload-batch) and overwrite disabled. It then runs the same public verification. Downloads must return the expected SHA-256, size, content type and [CORS origin](https://learn.microsoft.com/rest/api/storageservices/cross-origin-resource-sharing--cors--support-for-the-azure-storage-services). Each MP3 must also return the correct first byte and [206 range response](https://learn.microsoft.com/rest/api/storageservices/get-blob). A failure blocks publication of the new shell. No generated URL contains a SAS or a storage key.

Keep previous media revisions available for rollback. Revert the affected source revision and republish using the same mode. While the full bundled site fits the size check, it is also possible to clear `MEDIA_BASE_URL` and redeploy the bundled site. Changing delivery mode leaves the browser's progress on the original origin.

## Monitor size and release cost

The [size check](size.mjs) warns at 200 MB or 12,000 files and fails above 250 MB or 15,000 files. Check the actual **site** folder and monitor [Azure quotas](https://learn.microsoft.com/azure/static-web-apps/quotas) independently. The badge lesson review build had 197 MP3s and 13 lesson stills, together about 30.6 MB. These leave the Static Web Apps package in split mode. Review storage, request and outbound transfer costs as new material is added.

The publisher currently reads the full manifest and verifies all media on each release. As more courses are added, track those verification bytes and elapsed time. Split the media index by course or session and use saved verification evidence for unchanged revisions before full scans become expensive. Retain periodic full audits.

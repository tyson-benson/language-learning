# Host the learning studio on Azure

The [template](azuredeploy.json) creates one public Azure Static Web App on the Free plan. All languages use the same site and HTTPS address. The app plays existing recordings. Progress and review dates stay in the learner’s browser, so changing domains creates a separate progress store.

## Connect the site once

1. [Open the template in Azure](https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Ftyson-benson%2Flanguage-learning%2Fmain%2Finfra%2Fazuredeploy.json) after this template is on main. Select the intended subscription and a dedicated resource group such as `rg-language-learning` in Australia East. The Static Web App location defaults to East Asia. Review the Free SKU and deploy.
2. Open the new app and select **Manage deployment token**. Store that token in [GitHub Actions repository secrets](https://github.com/tyson-benson/language-learning/settings/secrets/actions) as `AZURE_STATIC_WEB_APPS_API_TOKEN`. Keep it out of source control and logs. The template deliberately leaves workflow management to this repository.
3. Merge the workflow into main or run [Test and publish the learning studio](https://github.com/tyson-benson/language-learning/actions/workflows/azure-static-web-apps.yml) manually on main. The job checks Git LFS, runs the lesson tests, measures the site, and publishes only `web/`. It compares the live homepage, catalogue and a recording with the checkout and links to the verified site in its summary. Pull requests only run checks.

Future pushes to main that change the site or its deployment settings publish automatically. Revert a faulty course change on main to republish the preceding content. If the token is reset, replace the repository secret and rerun the workflow.

## Plan for recordings

After `git lfs pull`, run `node infra/size.mjs`. It warns at 200 MB or 12,000 files and fails above 250 MB or 15,000 files. See [Microsoft's quotas](https://learn.microsoft.com/azure/static-web-apps/quotas) for the separate 500 MB total across environments and the monthly bandwidth shared across a subscription.

The original 23-session pilot has 147 MP3s totalling 7.42 MB for 9 minutes 30 seconds of speech. A recorded hour at that rate is about 47 MB. The 3,900 hours of study include practice and repeated listening.

| Level | Pilot scenes | Average audio per scene | Estimate for 200 episodes |
| --- | ---: | ---: | ---: |
| Beginner | 7 | 0.229 MB | 46 MB |
| Intermediate | 4 | 0.467 MB | 93 MB |
| Advanced | 4 | 0.674 MB | 135 MB |

The estimate counts unique recordings referenced by exercise slots at each level, excluding the eight short introductory sessions and extra story readings. It assumes one new scene per episode. For a larger course, extrapolating the recorded bytes per advertised minute of those scenes to all planned study hours gives about 14 GB. Reuse reduces the total. Extra performances and illustrations increase it.

Before bulk audio production, move recordings to a dedicated Blob Storage account. Keep the studio URL stable. Use a per-course media base URL, versioned audio paths and local files for offline use. Upload and verify the blobs before excluding them from the site package, then update the playback check to test the remote files. The pilot needs no storage account.

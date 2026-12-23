# Learner profile API v1

This [isolated .NET 10 Function](../api/Learner.Api) runs separately from the static studio. Lessons, guest saves and practice recordings stay on the device. Account study uses the optional journal described below. Only an explicit profile save sends profile fields to the API.

**Use disposable test accounts.** In test mode a worker keeps an in-memory map of verified issuer and subject pairs to random learner IDs, profiles and revision tags. Restarting the process, scaling to zero or deploying a build clears that map. Different workers have different maps. A stale save must fail after a restart. A new GET will report a new learner ID and an empty profile. Never automatically upload a cached profile after this happens. The optional SQL store for #1291 uses the same HTTP contract. Profile access alone cannot upload study history.

## Current staging service

The [identity site](https://github.com/tyson-benson/language-learning/actions/runs/50777540144)
and [Function](https://github.com/tyson-benson/language-learning/actions/runs/50780654682)
now use External ID and [SQL profiles](learner-storage.md#deployment-decision).
The switch discarded disposable profiles. Entra accounts remain valid.
Reopen any profile left open across the switch to obtain its current revision.
Production remains guest-only.

## Study history

The [journal Function](../api/Learner.Api/JournalFunction.cs) handles POST
requests under `/api/v1/sync/{operation}`. It returns 503 unless all of
the following are configured. The profile-only release leaves study history disabled.

- Working SQL profile configuration, `LearnerEnableJournal=true` and
  `LearnerJournalDeploymentId` set to the same nonzero GUID on each worker.
- A [packaged course catalogue](device-sync.md#check-uploaded-content-against-the-course)
  that matches the release pins. The worker checks the files once at startup.

Anonymous calls then return 401 before opening SQL. A valid profile-only
token returns 403. The browser also needs the same API's delegated
`journal.sync` scope. No directory roles or Graph permissions are involved.
The API uses [migration 007](../database/README.md#007--journal-worker-role).
An absent grant or unavailable database prevents a successful exchange.

`status` returns the current generation for an enrolled learner. `challenge`
and `register` verify the device key. `push`, `pull`, `words` and `retire` require
the resulting short-lived ticket in `X-Learner-Device-Ticket`. Keep it out of
logs. Allow the staging site's exact origin, POST, Authorization, Content-Type
and this ticket header in the CORS preflight. Verify CORS and recovery with
disposable learners before offering sync. Turning the journal switch off
leaves profiles available.

### Personal dictionary

Apply [migration 008](../database/008-words.up.sql) after 007 before publishing
the new client. `POST /api/v1/sync/words` uses the same enrolled course,
device ticket and `journal.sync` permission. It accepts up to eight edits
per exchange and returns up to sixteen changed rows after the supplied
cursor. Examples retain their source course. Notes belong to the learner,
language and study generation. Only the latest value is stored, separately
from the study event log. Exact retries are idempotent. A stale edit returns
the current row so the learner can choose between versions.

## First hosted rehearsal

On 21 December 2026 the [manual staging run](https://github.com/tyson-benson/language-learning/actions/runs/50693413656) published [d798669](https://github.com/tyson-benson/language-learning/commit/d798669b39f88b222d0d024dca791b34c6a6c37b) to the separate Australia East Flex worker. Profiles remained disabled. The worker role grants read and publish permission on that Function App only.

[PR #1322](https://github.com/tyson-benson/language-learning/pull/1322) added a separate role for the same main-branch publisher on the staging Static Web App. The [guest deployment](https://github.com/tyson-benson/language-learning/actions/runs/50695746277) verified all five checks including removal of the callback. [Website rollback and revocation](../infra/api/README.md#publish-the-separate-staging-website) are independent of the worker. [SQL profile tests](learner-storage.md) run against disposable LocalDB in CI. See the [staging database record](learner-storage.md#deployment-decision) for the Azure configuration.

| Hosted check from the GitHub runner | Observed |
| --- | --- |
| First health request | HTTP 200 in 2,116 ms |
| Ten subsequent health requests | All HTTP 200, median 198.5 ms, p95 628 ms |
| GET and PUT preflight from staging | Both HTTP 204 with the matching origin and requested headers |
| Untrusted origin preflight | HTTP 204 with no permission to read the response |
| Anonymous profile read | Expected HTTP 503 with a correlated unavailable error |
| Overall | 15 checks, zero unexpected responses |

These timings include the network path. The initial request does not prove the host was cold. Azure confirmed an unfiltered monthly group budget and an 80% actual-cost email alert. Usage was still settling at the first check. Reconcile later using the [usage report](../infra/api/README.md#measure-and-verify).

With the API blocked in Chromium, the same run recovered one grade and recorded zero guest API calls both on the Azure studio and in the offline bundle. The [studio release](https://github.com/tyson-benson/language-learning/actions/runs/50692374831) matched all 134 reference captures. Its two-account preview used a simulated identity provider. Live identity and persistence tests remain separate.

For a worker replacement, retain the checked package and checksum from the staging run before the 14-day retention ends. Restore that package using the [rollback procedure](../infra/api/README.md#release-and-roll-back). The first release had no earlier hosted binary to restore. During a release, keep profiles disabled until the new worker passes its checks. Guest lessons and saves continue independently.

## Check the API locally

Use the .NET 10 SDK and Azure Functions Core Tools v4. Run these commands at the repository root.

```sh
dotnet test api/Learner.Api.Tests -c Release
cd api/Learner.Api
cp -n local.settings.example.json local.settings.json
func start --port 7071
```

The [tests](../api/Learner.Api.Tests/ProfileTests.cs) use temporary signing keys, the production JWT bearer handler and an in-process HTTP context. They exercise authentication, access controls, switching accounts, concurrent writers, malformed requests, three independent course positions and process loss. No Azure account or private key is required. The [sample settings](../api/Learner.Api/local.settings.example.json) leave profiles disabled. HTTP triggers can run without local storage. If your host requires storage, start Azurite and set `AzureWebJobsStorage` to `UseDevelopmentStorage=true` in the ignored local file.

From another terminal, check the public route and the closed profile route.

```sh
curl -i http://localhost:7071/api/v1/health
curl -i http://localhost:7071/api/v1/profile
```

Expect 200 with `{"status":"ok","version":1,"profiles":"disabled"}` and 503 respectively. Health reports the worker's configuration. It does not contact the identity service or verify data durability.

## Exercise the SQL adapter

On Windows with SQL Server LocalDB, `dotnet test api/Learner.Api.Tests -c Release`
runs the [handler tests](../api/Learner.Api.Tests/SqlProfileTests.cs) against temporary
databases. They use locally signed identities, the real bearer handler and
[profile procedure](../database/001-profiles.up.sql). They require no app
settings, tenant or Azure credentials. Other operating systems skip the
LocalDB cases. The [worker checks](../infra/api/check-worker.mjs) separately
exercise anonymous requests to the published package in each mode.

| Health mode | Store settings | Behaviour |
| --- | --- | --- |
| `disabled` | Both flags off by default. Conflicting flags, malformed settings or missing identity configuration also disable the route. | Health remains available. Profile requests return 503. |
| `test` | Only `LearnerEnableTestStore` is true. | The process owns disposable profiles. |
| `sql` | Only `LearnerEnableSqlStore` is true and `LearnerSqlConnection` names a server and database. | The verified issuer and subject select a durable learner. The database supplies each revision. |

Keep connection settings outside source control. Health reports the configured
mode without connecting to a database. The SQL adapter budgets eight seconds
per operation. A connection failure, timeout or unreadable profile returns
503 without a replacement identity or revision. After an uncertain save,
keep the draft and read the current profile with the same identity. Compare
the saved data and revision before deciding whether to submit again. An
old revision returns 412 even if the client missed a successful response.

To retire SQL access, turn both flags off and check for `disabled` health and
503 on the profile endpoint. Follow the [migration recovery steps](../database/README.md)
if the schema also needs to be retired. Switching to the test store creates
a separate set of disposable identities. The [hosted staging template](../infra/api/staging.bicep)
leaves SQL unconfigured.

## Enable authenticated staging

Follow the [browser sign-in setup](identity.md) for two Microsoft Entra External ID app registrations and [staging instructions](../infra/api/README.md) for a separate API origin. For local browser testing add only your exact local site origin to the Core Tools `Host.CORS` setting. Keep production credentials, token contents and live learner data out of this rehearsal.

| Function setting | Value |
| --- | --- |
| `LearnerIssuer` | Exact `issuer` returned by the external tenant's [OpenID metadata](https://learn.microsoft.com/entra/identity-platform/active-directory-token-and-claims), including the path and any trailing slash. The worker uses this HTTPS authority for signing key discovery. |
| `LearnerAudience` | Application ID (GUID) of the Web API registration issuing v2 access tokens |
| `LearnerClientId` | Application ID (GUID) of the authorised browser app, distinct from the API |
| `LearnerEnableTestStore` | `true` only for the disposable staging store |

Read the metadata from `https://<tenant-name>.ciamlogin.com/<tenant-id>/v2.0/.well-known/openid-configuration`. Its issuer can use the tenant GUID in the host name. Confirm discovery works at the issuer URL with `/.well-known/openid-configuration` appended. Configure the API to expose a delegated `profile.readwrite` permission to the staging browser app. The Function trigger itself requires no host key. The worker [validates access tokens](https://learn.microsoft.com/entra/identity-platform/claims-validation) on every profile call, including the signature, exact issuer, lifetime, audience, tenant, authorised client, subject and delegated scope. It ignores proxy identity headers and accepts no learner ID in the request body. A valid registration and enabled test store change health to `"profiles":"test"`. Unauthenticated requests now return 401.

## Read and replace a profile

1. Send `GET /api/v1/profile` with `Authorization: Bearer <access-token>`. Success is 200 with `{"learnerId":"<opaque GUID>","profile":null}` for a new learner, or a populated profile. Keep the quoted `ETag` response header in memory for that session. Even empty profiles have distinct tags.
2. Send `PUT /api/v1/profile` with the same authentication, `Content-Type: application/json` and `If-Match` equal to the exact tag. Send the profile object below as UTF-8. Success is 200 with the same envelope and a fresh tag. Keep all existing languages and enrolments when updating preferences.
3. Try resending the old tag. Expect 412. Reload the profile before editing again. A second learner must see a separate empty profile and cannot use the first learner's tag. On expiry, sign out or account switch, discard all in-memory profile state and acquire a new session before reading.

```json
{
  "version": 1,
  "displayName": "Ren",
  "timeZone": "Australia/Sydney",
  "dailyMinutes": 25,
  "languages": [
    {"language": "ja", "level": "beginner", "readingAid": "kana", "speechSpeed": "slow", "dailyMinutes": 15},
    {"language": "zh", "level": "intermediate", "readingAid": "none", "speechSpeed": "natural", "dailyMinutes": 10}
  ],
  "enrolments": [
    {"language": "ja", "course": "ja-aobane", "resume": "B01-E01-S009"},
    {"language": "ja", "course": "ja-other", "resume": null},
    {"language": "zh", "course": "zh-market", "resume": null}
  ]
}
```

The two extra courses illustrate independent positions. Only registered catalogue entries can open a course. The API stores opaque course and session references, including those from a different catalogue version. It grants no entitlement to new content. A resume reference identifies a session. Cue offsets, reviews, recordings and device download settings remain outside this profile.

- Require every shown property with matching case. Reject duplicate and unknown properties. Limit the request to 64 KiB.
- Allow 0–60 UTF-16 units in a display name, excluding controls. Use an IANA time zone or UTC. All daily goals are integers from 1 to 1,440.
- Allow 32 distinct language tags at most, each up to 35 characters with a two- or three-letter lowercase prefix and optional hyphen-separated alphanumeric subtags. Levels are `beginner`, `intermediate` and `advanced`. Reading aids are `none`, `kana` and `romaji`. Speech speeds are `natural` and `slow`.
- Allow up to 128 distinct course IDs matching `[a-z0-9-]{1,64}`. Each must reference a listed language. Resume is null or an identifier matching `[A-Za-z0-9._:-]{1,128}`.

## Diagnose a failed request

Responses from these handlers set `Cache-Control: no-store` and `X-Request-Id`. Errors use `{"error":{"code":"profile_changed","requestId":"<request ID>"}}`. Profile diagnostics include only the request ID, status and elapsed time. Keep headers, response bodies, subject identifiers and bearer tokens out of logs.

| HTTP | Code | Action |
| --- | --- | --- |
| 400, 413, 415 | `invalid_profile`, `too_large`, `json_required` | Correct the document, size or media type. |
| 401, 403 | `unauthorized`, `forbidden` | Renew the session or check the app registration, client and delegated permission. |
| 412, 428 | `profile_changed`, `precondition_required` | Reload, check the current learner and review the latest version before saving. |
| 503 | `unavailable` | Check configuration, identity discovery and storage availability. Preserve drafts and reload before retrying a save. Guest study remains available. |

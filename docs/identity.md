# Sign in to a staging profile

The normal build is guest-only. It emits no identity bundle or redirect page.
The optional staging build gives a test learner access to the [profile API](learner-api.md).
Staging uses [Azure SQL for profiles](learner-storage.md#deployment-decision).
The optional in-memory test store loses profiles on restart. Guest saves, backups and recordings stay on the device. Signing in does not transfer
guest work or make a shared browser's guest data private.

## Create a staging learner

On the [staging studio](https://victorious-pond-040e23300.6.azurestaticapps.net/)
open **Learner profile** and choose **Create learner account**. If Microsoft
shows **Sign in**, choose **No account? Create one** before entering an email.
Check for **Create account**, verify the code in your inbox and set a password.
Use a separate email from the tenant creator to [preserve direct administrator access](https://learn.microsoft.com/entra/external-id/customers/troubleshooting-known-issues).

On a shared computer Microsoft can reuse a previous session even when you
choose **Create learner account**. Use **Sign out** before switching users.
By default the selected account survives closing the profile and reloading the
same tab. On shared devices leave **Remember me on this device** unchecked
and **Sign out** before leaving. If a learner and a directory administrator already share
an email, open the [Entra admin centre](https://entra.microsoft.com/) with
the workforce account and switch directories to administer External ID.

Use **Sign in** for an existing learner. The app waits up to five minutes for a
response. After closing the popup, choose **Cancel and return to guest** to retry.
Entra keeps the account independently of the profile database.

## Remember a private device and study offline

1. In the signed-in study build, select **Remember me on this device** before
   signing in. If already signed in for one tab, wait for **Synced**, sign out
   and sign in again with this option selected. Anyone using this browser
   profile can open the local study copy for up to 30 days. Use a private device.
2. Open **Account dashboard** and wait for **Synced**. Choose **Downloads**,
   save a lesson and verify it. Reopen the usual studio address in the same
   browser profile while offline and check for **Account study · Offline**.
   A downloaded file alone does not establish an account or enrolment.
3. Listen or practise. The status shows queued activity once saved on the device.
   Reconnect with the app open. Wait for **Synced** before switching devices.
   A locally reopened profile is read-only. Choose **Reload settings online** to edit it.
4. **Sign out** removes local access across remembered tabs. Downloads are
   public course material. Removing them leaves progress and queued work alone.
   If access expires, sign in again as the same learner to send pending work.
   For a password reset, choose **Sign in**, enter your email and follow
   **Forgot password?** in Microsoft’s window. Only Microsoft handles the code.

The remembered selection contains a random identifier, expiry and account
comparison digest. A separate offline record holds the associated learner ID
and Japanese settings. Study history stays in the existing partitioned IndexedDB
journal. The service worker excludes the redirect page and all API traffic.
MSAL manages its own credential cache. If Microsoft offers **Stay signed in**,
accept it only on a private device. If silent renewal cannot verify the original
account, the learner must sign in again. No local record authorises an upload.
A cold offline launch needs an existing, successfully synced reader. Before
uploading, the client checks the live profile and enrolment, then proves the
original device key for the stored generation.

## Optional study history build

Setting `LEARNER_JOURNAL=1` alongside a complete staging identity build
adds the same API's delegated `journal.sync` scope to interactive sign-in and
silent renewal. Choose **journal** in the staging release workflow after
[enabling the worker](learner-api.md#study-history). Guest, demo and
profile-only identity releases exclude the HTTPS journal client.

1. Use a private browser profile with a test learner. Sign in and, if needed,
   choose **Enrol and save** for Aobane. Account study requires an enrolment.
2. Choose **Account dashboard** to load this learner's progress and study.
   Opening the dashboard registers the browser and retries queued work.
   The top bar shows **Account study** and the sync state. Play a lesson,
   seek, pause and wait for **Synced**. Reload the tab to reopen the dashboard.
3. On another device sign in to the same account, open **Account dashboard**
   and check the audio position, practice checkpoint and review queue.
   Reopen the dashboard to refresh an older snapshot on an idle device.
4. To study locally, expand **On this device** and choose **Use guest dashboard**.
   Your account stays signed in. Reopen **Learner profile** to return to account study.

To bring in earlier work, choose **Check account progress** on the original device.
The panel shows completions, reviews, attempts, audio bookmarks and due cards.
It shows the last successful sync, queued records and connection errors.
Choose **Preview import from this device** to review this browser's records. **Cancel**
leaves them here. **Copy guest activity** rechecks the preview before queuing
the copy and leaves the source untouched. A changed save requires a new preview.

Choose **Study with account** to resume a sequence turn or an audio
bookmark. With no active checkpoint, the course dashboard opens.
**Review account cards** opens the recovered review queue. Check the
status bar for queued work. Choose **Back to profile** to return to the
summary. Sign in on another device and repeat these steps after sync.
The account dashboard and lessons launched from Account history use this journal. Course
links under **On this device** use the shared browser save.

**Disconnect** closes this view. Signing out clears the view and stops
requests. Neither action erases the IndexedDB copy or revokes the device.
Opening account study needs a connection. Once open, lessons already
loaded can record work during an outage. Reconnect and check for
**Synced** before replacing the device. See the [recovery test and
limits](device-sync.md#resume-account-study-in-the-player).

## Personal study tools

Open **Account dashboard** to study with your signed-in profile. **Today’s plan**
uses the saved goal and time zone. Choose the five-minute option for a short
visit. **Study insights** shows practice and listening activity from your
account. The plan can change as more study arrives from another device.

Open a word in the transcript, practice or Foundations and save it to
**My words**. Search your entries, replay an available example, add tags or
notes, archive a word or export the notebook as JSON. The export includes
private notes. Guest words stay on the device. Wait for **Synced** before
opening the same account elsewhere. If two devices change the same note,
compare both versions in **My words** and choose which one to keep.

In **Review**, the daily limit belongs to this account in this browser.
You can pause a card for this visit and undo the pause. Enable **Confirm ratings**
to check each rating and undo or save it before moving on. **Retry missed**
is practice only and leaves the original schedule intact.

## Try simulated learners on Azure

When the **demo** build is deployed, open the [staging studio](https://victorious-pond-040e23300.6.azurestaticapps.net/)
and choose **Learner profile**. Use sample details only. Anyone using this browser
can try either learner. The [public studio](https://purple-stone-0a8e48d00.3.azurestaticapps.net/)
keeps the guest experience.

1. Choose **Try River**, enrol in Aobane, select *The badge mix-up* and save.
2. Sign out and choose **Try Fern**. Check that Fern has no enrolment.
3. Choose **Expire session**, then **Try River** to recover the saved choice.
4. Reload the page to discard both demo profiles. Opening a lesson as a guest
   also clears profile edits and enrolments. Guest course activity stays in
   the browser, including any lessons opened as a guest.

After saving an Aobane enrolment, select **Try device sync** to
[rehearse an offline review](device-sync.md) with a simulated phone and
laptop. The optional guest copy stays in the tab and leaves the guest
journal intact. **Try saved device sync** instead keeps sample reviews on
this browser across reloads. To resume, select the same demo learner, enrol,
save and reopen that option. Use **Clear sample reviews** to remove the
selected learner’s samples. This mode cannot copy guest progress.

The **demo** workflow option bundles an in-memory provider limited to the
staging origin. It uses no identity registration, popups, API calls or
saved login credentials. The profile data lives only in the current
document. The sign-in tests below remain separate. To remove the demo,
publish **guest**. No API deployment is needed.

### Verification on 21 December 2026

The [demo build check](https://github.com/tyson-benson/language-learning/actions/runs/50700906760)
used Chromium at 320 pixels with a fresh guest and the actual demo bundle.
It saved a lesson, switched learners, expired a session and reopened the
profile without changing the guest save. Reloading reset both profiles.
The [studio regression run](https://github.com/tyson-benson/language-learning/actions/runs/50700906730)
passed 271 tests, matched all 134 reference captures and verified rollback.

The [manual Azure workflow](https://github.com/tyson-benson/language-learning/actions/runs/50701532791)
checks the exact staging assets and runs the same journey against the
published site. A separate browser test uses additional course fixtures to
cover three enrolments across two languages. These checks cannot demonstrate
real authentication, provider recovery or cross-device sync.

## Configure staging in an external tenant

Aobane uses one External ID directory with staging-specific registrations.
Keep production guest-only until it has its own registrations and callback.
The Azure publisher continues to use the workforce directory.

1. In Microsoft Entra External ID, [register two applications](https://learn.microsoft.com/entra/identity-platform/quickstart-register-app).
   Use separate IDs for the single-page app and API. For the API, request v2 access tokens
   and [expose the delegated scope](https://learn.microsoft.com/entra/identity-platform/scenario-protected-web-api-expose-scopes)
   `api://<api-application-id>/profile.readwrite`. Add that delegated permission to
   the SPA and have the tenant administrator grant consent. No client secret or
   application permission belongs in this browser flow.
2. Register the exact HTTPS staging URL ending in `/profile-redirect.html` as a
   **Single-page application** redirect. The [MSAL redirect bridge](https://learn.microsoft.com/entra/msal/javascript/browser/redirect-bridge)
   must load at that path for both sign-in and sign-out. Keep the callback free
   of routing, analytics, redirects and Cross-Origin-Opener-Policy headers.
3. Associate the SPA with an [External ID sign-up and sign-in flow](https://learn.microsoft.com/entra/external-id/customers/how-to-user-flow-sign-up-sign-in-customers).
   For email and password, enable and rehearse [self-service password recovery](https://learn.microsoft.com/entra/external-id/customers/how-to-enable-password-reset-customers).
   The provider collects passwords and recovery codes.
4. Follow the [API staging guide](../infra/api/README.md) to configure the matching
   issuer, API audience, SPA client ID, CORS origin and one profile store.

## Build and rehearse

For the existing Azure stage use the [manual staging workflow](../infra/api/README.md#publish-the-separate-staging-website).
The guest option removes the sign-in build. Use the identity option only with
the staging tenant and its matching API configuration.

For a separate build use the staging guide's `site` and `api` outputs. Both are bare HTTPS origins,
without trailing slashes, credentials, query strings or paths. Set `TENANT_SUBDOMAIN`
to the first label of the external tenant's `<tenant>.ciamlogin.com` hostname.
Use the external directory GUID as `TENANT_ID`. MSAL discovers endpoints from
`https://<subdomain>.ciamlogin.com/<tenant-id>/` so it can verify the GUID-based
issuer against that directory. In a clean checkout with expanded Git LFS assets,
run the following.

```bash
npm ci --ignore-scripts
LEARNER_WEB_ORIGIN="${site:?}" LEARNER_API_ORIGIN="${api:?}" \
LEARNER_TENANT="${TENANT_SUBDOMAIN:?}" LEARNER_TENANT_ID="${TENANT_ID:?}" \
LEARNER_CLIENT_ID="${SPA_CLIENT_ID:?}" \
LEARNER_API_ID="${API_CLIENT_ID:?}" npm run build
```

Publish only to the designated staging site. An incomplete configuration fails
the build. The client refuses other origins and embedded frames. Rebuilding
without all six variables removes the feature.

- Open the learner profile and sign in using the popup. Save a distinctive
  preference, sign out and repeat with another test account. Confirm neither
  the other account nor the guest profile receives that preference.
- Test a cancelled popup and an expired session. MSAL uses tab storage
  by default and its local cache on a remembered device. Failed renewal can
  require a fresh login. Use **Sign out** to clear the selection
  and ask the provider to sign out. An upstream provider may retain its own session.
- Disable the API and confirm guest study still works. Check errors and request
  IDs without copying token values or learner data into reports.
- Run `node --test tests/learner-identity.test.mjs` for local build and session
  checks. These use a simulated identity provider. A real hosted popup, account
  recovery and API interaction require the staging setup above.

## Save a lesson for each course

In **Learner profile**, enrol in a course, choose a saved lesson and select **Save profile**.
The choice is a manual bookmark. Changing your language, studying as a guest
or editing other settings leaves it alone. Choose **No saved lesson** and save
to clear it. Lessons missing from this edition stay saved until you replace
or clear them. Only a lesson listed for that course and language can open.

**Resume lesson** opens a guest bookmark. For a signed-in account, expand
**On this device** and choose **Open Aobane as guest** to open the saved
lesson in the shared guest player. This closes the profile.
Only the course and lesson appear in the link. The browser may remember the
lesson in its history and guest save. Playback time, practice and reviews
stay on the device. A failed save leaves the draft open without a resume link.

## Preview guest progress

After the API accepts a signed-in test account, expand **On this device** and choose **Preview guest progress** in the profile. The current course summary counts completed sessions, saved cards, reviews and audio bookmarks for everyone who studied as a guest in this browser. Opening the preview makes no account changes. When the active track has a recognised last lesson and the course is enrolled, **Use this lesson link** selects that lesson in the profile editor. Choose **Save profile** to keep the link. This sends the usual profile fields. It leaves grades, attempts and playback time on the guest device. If local copies disagree, review them separately in Restore progress. Hiding the preview, closing the dialog, switching accounts or ending the session discards it.

After a bundled guest build, run `node tools/check-profile-preview.mjs` with Chromium installed. The test supplies a simulated sign-in provider and profile responses only inside Playwright. It checks a narrow viewport, a second browser with an empty history, two accounts, session expiry, profile backups, stale writes, undo and isolation of guest storage. A real tenant is still needed for consent, sign-in, sign-out and recovery verification.

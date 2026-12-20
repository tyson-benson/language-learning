# Session audio and playback checks

The [shared media service](../web/shared/media-session.js) keeps a small in-memory window for the current activity. A lesson link can call `warmLesson(id)` on pointer or keyboard intent. This loads the selected package, resolves the bookmarked chapter and delivery, and only prepares that recording. It never plays sound or changes progress.

The [player](../web/shared/platform.js) uses one media element for a playlist. When a chapter changes, it prepares the next chapter and alternate recordings up to 20 seconds long. The exercise player reuses a pending or completed hint across redraws of the same exchange. Reviews prepare the current card. A session can retain up to three speculative recordings and the active recording, with at most two concurrent speculative transfers and a limit of 768 KiB per prefetched MP3. Normal playback and browser buffering are separate from those limits.

Only a complete audio response can become a local playback URL. An early tap cancels the pending hint and calls native play immediately. In that race a partial transfer can cost extra bytes. Playback URLs are revoked on source changes or exit. Missing CORS headers, a failed hint, unsupported streaming or a larger recording leave the original media URL available. Browser Save-Data, 2G, offline mode and extracted file bundles skip speculative requests. There is no persistent offline cache.

## Reproduce the timing check

Run these commands after expanding Git LFS and installing Node 24 dependencies. Set `CHROMIUM_PATH` or `WEBKIT_PATH` to use an installed executable. For a quicker smoke check set `SAMPLES=2`.

```sh
npm ci --ignore-scripts
npm run build
npx playwright install chromium webkit
node tools/check-playback.mjs chromium
node tools/check-playback.mjs webkit
```

The [timing harness](../tools/check-playback.mjs) serves the compiled, bundled Angular app from `dist/site/` on loopback. Run the build without `--media-base`. The harness rejects split builds so the network profile applies to every recording. It disables HTTP caching and delays each lesson package and MP3 by 100 ms. Each sample gets a fresh browser context. Alternate cold (Save-Data) and warm (normal preloading) runs verify that the active media source is a direct URL or prepared blob respectively.

The podcast test focuses **The badge mix-up** on the Learn dashboard. The exercise opens `?lesson=B01-01` and plays Ren’s first greeting. The slower recording opens `?lesson=badge-mix-up`, plays chapter two and switches to **Sound it out**. After switching, the check seeks to the fourth transcript cue. Each case allows 400 ms before the measured click or tap. All selectors require the Angular controls, so a classic fallback fails the check.

The timing starts at the click and ends at the browser’s first `playing` event. These figures exclude the waiting time before the click and any downstream speaker latency. Request counts and bytes are median MP3 responses served during setup and the first 200 ms after playback, including look-ahead. This includes dashboard preparation and, for the slower recording, audio leading up to the switch. Use the full 20 samples per case for timing comparisons. A two-sample smoke run exercises the paths and media sources only.

For a full measurement on a pull request, include `[measure-playback]` in the description when opening it. The release workflow records 20 cold and 20 warm samples per case for Chromium desktop and WebKit with touch emulation in the run summary. Ordinary runs keep the two-sample smoke check.

## Compiled Angular results

[Release candidate 8db283a](https://github.com/tyson-benson/language-learning/actions/runs/50616361456) ran 20 samples per case on the same Linux runner with Chromium 151.0.7922.34 and WebKit 26.5. The table gives the median and 95th percentile from activation to playback. Request counts and bytes are the same in both browsers. These measurements use the controlled delay described above. They do not measure physical devices or the Azure network.

| Case | Chromium desktop median / p95 (ms) | WebKit touch viewport median / p95 (ms) | MP3 requests | Bytes served |
| --- | ---: | ---: | ---: | ---: |
| Podcast, cold | 237 / 249 | 307 / 310 | 1 | 328,124 |
| Podcast, warm | 36 / 47 | 111 / 125 | 2 | 437,368 |
| Exercise, cold | 122 / 124 | 159 / 160 | 1 | 20,106 |
| Exercise, warm | 22 / 23 | 53 / 63 | 2 | 33,315 |
| Sound it out, cold | 120 / 121 | 139 / 141 | 3 | 576,852 |
| Sound it out, warm | 20 / 21 | 38 / 42 | 6 | 1,383,624 |

Preparing the podcast saved a median 201 ms in Chromium and 196 ms in WebKit for 109,244 extra bytes. Switching to the slower performance saved about 100 ms in both browsers for 806,772 extra bytes. Keep the data-saving path available. Compare cold and warm cases within this run. Earlier measurements used different builds and runner conditions.

## Historical classic results

The table predates the compiled Angular benchmark. Each case used 20 samples. The WebKit run uses a mobile viewport with touch emulation on Linux. Physical iOS playback and production network latency need separate checks.

| Case | Chromium desktop median / p95 (ms) | WebKit mobile viewport median / p95 (ms) | MP3 requests | Bytes served |
| --- | ---: | ---: | ---: | ---: |
| Podcast, cold | 245 / 265 | 321 / 362 | 1 | 328,124 |
| Podcast, warm | 34 / 48 | 127 / 161 | 2 | 437,368 |
| Exercise, cold | 121 / 131 | 168 / 219 | 1 | 20,106 |
| Exercise, warm | 16 / 24 | 69 / 91 | 2 | 33,315 |
| Sound it out, cold | 121 / 130 | 134 / 141 | 3 | 576,852 |
| Sound it out, warm | 20 / 27 | 35 / 45 | 6 | 1,383,624 |

Preloading used more bytes, particularly when switching dialogue performances while a different next chapter was already prepared. On a fresh tap without pointer or keyboard intent, the first lesson still pays its package and recording delay. The direct player remains available if the preloader is omitted.

For regression checks run `node --test tests/media-session.test.js tests/media-runtime.test.js tests/playlist.test.js tests/lessons.test.js`. For a later physical playback check, verify an iPhone can start and resume a bookmarked chapter, change takes, open a dictionary word, navigate away mid-play and reconnect after an interrupted Blob transfer.

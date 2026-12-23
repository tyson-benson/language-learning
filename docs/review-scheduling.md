# Review scheduling

## Decision

Keep `aobane-v1` for cards. A Good advances through 1, 3, 7, 14, 30 and 60 days. Hard schedules one day and lowers the stage by one, with a floor of zero. Again resets the stage and returns in ten minutes. The existing daily limit, pause, undo and temporary retry controls still apply. There is no retention target in this rule.

A version 1 review event identifies this policy and retains its grade, timestamp, stage and due date. Keep the original event journal and the frozen baseline. Replaying grades in study order can reconcile late offline reviews while keeping both source decisions. Legacy cards with no grades keep their saved stage and due date. A future policy needs a new version before it can write to the journal. The experiment only produces a separate in-memory schedule, tagged with its version and target, and leaves the learner API and local storage unchanged.

## Practice by skill

Open **Review → Practice by skill** to check all tracks and return to the lesson containing the earliest due exercise with a known session. A lesson opens at its normal practice entry point. Reference drills and retired sessions still count but may have no lesson link.

The `practice-v1` projection starts from observed attempts. It never converts card ratings, legacy completion counts or passive listening into skill results. Reading and context choices count towards recognition, audio choices towards listening. Recall and speaking are self-assessed, as are Foundations drills. A self-assessment says nothing about pronunciation accuracy. The panel shows independent checked answers and independent self-rated successes separately. Hints, transcripts and examples have their own counts. Help in the prior 24 hours applies to the next graded answer for that exercise and turn. A miss remains a miss.

Each session, activity, turn, skill and assessment mode has its own schedule. The first graded answer and later answers at least 24 hours after the previous attempt can advance it. Quick retries and ungraded skips earn no extra success. Independent answers advance through the same six intervals as cards. Supported answers drop one stage, misses reset to zero and either is due in one day. Attempts from other learners, languages and courses are excluded. The journal is read again when the panel opens. Unique event IDs, elapsed milliseconds and a stable order by time, device, sequence and ID make replay independent of upload order and local clock zone.

## Offline comparison

Run `node tools/compare-review.mjs` for the daily series and `node --test tests/review*.test.mjs` for replay checks. The fixed synthetic fixture starts the forecast at midnight UTC on 23 December 2026. It uses 320 dated ratings on 70 cards plus one baseline-only card. Seven grade patterns cover steady recall, difficulty, lapse, recovery and sparse history. The most recent rating is staggered across ten days. Every policy sees exactly the same grades and timestamps.

| Policy | Target | Cards due in 30 days | Mean per day | Peak including backlog | Estimated recall at scheduled time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Aobane v1 | None | 70 | 2.33 | 49 | 94.47% |
| FSRS-7 trial | 90% | 41 | 1.37 | 37 | 90.46% |
| FSRS-7 trial | 95% | 70 | 2.33 | 37 | 93.49% |

Each card contributes its next due time once. Overdue cards enter day one. Repeated future grades, user limits and new cards are outside this forecast. All policies keep the eleven cards with fewer than three dated ratings on the existing schedule. Ten cards ending in Again keep their ten-minute retry. The same FSRS model estimates recall for the remaining 50 cards at their respective scheduled intervals, including dates beyond the window. These are synthetic model estimates. Actual learner retention remains unmeasured.

The 90% target brings 29 fewer distinct cards into this window at a lower estimated recall. The 95% target brings as many cards into the window as the current policy and misses its target because of the one-day floor. This fixture cannot establish a learning benefit or a long-term workload reduction. Before switching defaults, validate against held-out delayed ratings, record actual daily repetitions including lapses, and test a versioned migration with rollback.

## Model and policy choices

The offline tool uses the [FSRS-7 equations](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm#fsrs-7) and the [open-spaced-repetition benchmark model](https://github.com/open-spaced-repetition/srs-benchmark/blob/main/models/fsrs_v7.py) with the 34 default weights pinned in `fsrs-7-2026-12`. The implementation uses elapsed fractional days, short and long stability bounded to 0.001–36,500 days, difficulty from 1 to 10 and the benchmark's probability rescaling. Aobane's Again, Hard and Good map to ratings 1, 2 and 3. There is no Easy input. The candidate chooses the longest whole-day interval that meets the target between 1 and 36,500 days. The one-day floor, three-rating minimum and immediate lapse retry are experiment choices. No model fitting, random interval changes or network requests occur.

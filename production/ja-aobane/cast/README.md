# Aobane character references

[Production guide](../README.md) · [Voice cast](../../../web/courses/ja/aobane/recordings.js) · [Host direction](../../../docs/courses.md#directing-voices-across-lessons) · [Station references](../../../docs/meet-ren.md#visual-continuity)

The 18 sheets show 52 distinct characters across the four tracks. The transport worker Ren appears twice, in uniform and off duty. The set includes every entry in the 21-role Japanese voice cast, both hosts, the other named story characters and selected supporting roles. Keep the learner in first person. Sample booking names, badge distractors and passing crowds do not establish recurring identities.

## Meet the cast in Learn

Learners can open a profile, listen to a recorded session, practise, read a chapter or jump to an outline in Curriculum. To keep this index accurate with each production batch, check the following before updating the episode and parent on GitHub.

- Keep [profiles](../../../courses/ja/aobane/shared/cast-profiles.json) in left-to-right panel order. Reuse the same ID when wardrobe changes. Use an alias for a nickname. Keep internal casting notes here, outside the learner biography.
- In [appearances](../../../courses/ja/aobane/shared/cast-appearances.json), credit the permanent session IDs supported by the recording, illustration, reading or practice. Check the actual lesson when its cast differs from the outline. For example, SI03 uses Ishii and Ono. The same name alone does not establish that two characters are the same.
- Reserve episode IDs for unproduced plans and module IDs for appearances with no confirmed episode. When a session becomes playable, replace the planned link with the appropriate session credits. The reader derives chapter links from its dialogue speakers. Check each new name against the corresponding profile.
- Run `node --test tests/cast.test.mjs`, build the studio and follow one of the updated links in **Learn → Meet the cast**. Record the result alongside the episode evidence. Only the sheets named by the profiles are published to the media directory. Offline lesson downloads omit portrait files.

## Choosing references

- **Scene** means an existing illustration establishes the face. Compare the panel with the [station interview](../../../web/courses/ja/aobane/lessons/badge-mix-up/interview.webp), [studio](../../../web/courses/ja/aobane/lessons/meet-ren/studio.webp), [bus](../../../web/courses/ja/aobane/lessons/when-the-answer-is-no/point.webp) or [window seat](../../../web/courses/ja/aobane/window.webp).
- **Cover** means the design follows a figure on the [arcade](../../../web/courses/ja/aobane/cafe.webp) or [lodge](../../../web/courses/ja/aobane/lodge.webp) cover. The assignment of faces to roles is provisional.
- **Proposal** means a new design for review. A costume, prop or proposed appearance here does not change a script, assign a voice or imply editorial acceptance.

Read each row from left to right across its sheet. Use the same face and recording key across all tracks. Start each illustration with the relevant sheet and the last matching scene. Keep the warm, hand-painted light, natural proportions and fine outlines. Check the face, silhouette, clothing, props and side of the frame at every cut. The labels and profile studies belong on reference sheets only.

Record the sheet, cast keys and any wardrobe change in the episode handoff. Reconcile a new appearance with its earlier scenes before promoting it. Update this index and the affected GitHub issues as new characters or corrections enter production. A key absent from the voice cast is a visual identifier only. Ellie and Tom use the host voices in the course guide.

## Continuity decisions

- **B01 drivers** · The [confirmation](../../../web/courses/ja/aobane/lessons/right-bus/bus.webp) and [correction](../../../web/courses/ja/aobane/lessons/when-the-answer-is-no/point.webp) show a similar silver-haired driver, but use different recordings. Keep the silver-haired driver for the correction. The glasses on the second driver are a proposed distinction. Review both shots together before revising them. No runtime stills change in this set.
- **Across tracks** · Ren keeps the same face at work and with Aki. Emi’s café, Nao and Sōta’s club and Mori’s access map connect the stories. Preserve the same cast when a track changes. In LB01 the first bus sketch is on a receipt, even though the reference drawing shows Aki with a sketchbook.
- **Inside the club’s stories** · The apprentice 蓮 and transport worker レン have separate identities. The shop れんげ is a listening distractor. The nickname みおっち belongs to 高瀬美緒. Check the title before drawing Mina, whose name also appears in a *One More Chair* exercise. Keep the animated characters separate from the club watching them.

## Sheets

| No. | Track | Open the full illustration | Left to right |
| ---: | --- | --- | --- |
| 01 | All tracks | [In the studio](hosts.webp) | Ellie · Tom |
| 02 | Aobane | [The welcome desk](station.webp) | Ren · Emi · Haru |
| 03 | Aobane | [Two bus doors](bus.webp) | Bus driver · Second driver · Dispatcher |
| 04 | Aobane | [Arrivals](stationstaff.webp) | Station announcer · Gate attendant · Guesthouse host |
| 05 | Aobane | [New neighbours](town.webp) | Seki · Kishi · Chika |
| 06 | Aobane | [Around the café](community.webp) | Emi’s friend · Festival drummer · Baker |
| 07 | Aobane | [A cloth in the wind](onomichi.webp) | Stencil dyer · Dyer’s sister · Filmmaker |
| 08 | Aobane & Love | [Family ties](family.webp) | Ren’s grandmother · Emi’s aunt · Haru’s sister |
| 09 | Anime & gaming | [The media club](club.webp) | Nao · Sōta · New viewer |
| 10 | Anime & gaming | [After the screening](convention.webp) | Club guest · Yamada · Illustrator |
| 11 | Anime & gaming | [On the screen](screen.webp) | Mina · Mio Takase · Ren, the apprentice |
| 12 | Anime & gaming | [Other worlds](stories.webp) | Rival · Watchmaker · Little star |
| 13 | Love | [The window seat](love.webp) | Aki · Ren · Ren’s mother |
| 14 | Love | [Letters and visits](sendai.webp) | Editor · Wedding friend · Sendai cat |
| 15 | snow.deal | [At the lodge](lodge.webp) | Mori · Ono · Kato |
| 16 | snow.deal | [At reception](desk.webp) | Ishii · Receptionist · New starter |
| 17 | snow.deal | [Mountain partners](slopes.webp) | Shuttle owner · Rental owner · Ski instructor |
| 18 | snow.deal | [A winter visit](resort.webp) | Inn owner · Coach operator · Lodge guest |

### 01 · In the studio

![All tracks character studies of Ellie, Tom](hosts.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Ellie | `ellie` | B01 | Scene | Copper curls, round glasses and a teal blouse. Ellie sits on the left and invites the learner to listen. |
| Tom | `tom` | B01 | Scene | Dark curls, close beard and a rust overshirt. Tom sits on the right. His reactions give the learner time to think. |

### 02 · The welcome desk

![Aobane character studies of Ren, Emi, Haru](station.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Ren | `ren` | B01 · B03 · B04 · B05 · B06 · B07-E01 · LB01 | Scene | Keep the tousled black hair, teal tie, wing pin and navy uniform at [breakfast](../../../web/courses/ja/aobane/lessons/sweet-or-savoury/ren.webp). At [the desk](../../../web/courses/ja/aobane/lessons/which-side-of-the-river/ren.webp), keep the uniform and add the map and red pencil. In B05 Ren voices Tanaka throughout. See sheet 13 for his off-duty look. Ren also voices Tanaka throughout B06 and off camera at the window in B07-E01. |
| Emi | `emi` | B01 · B03 · B04 · B05 · B06-E01 | Scene | The café owner has a chestnut bob, gold studs and a yellow cardigan. She already knows Ren at the station. At [the café](../../../web/courses/ja/aobane/lessons/what-is-on-today/welcome.webp), add a moss-green apron over the cardigan and cream blouse. Leave her bag off. On [the train](../../../web/courses/ja/aobane/lessons/a-train-to-the-coast/coast.webp) she plays a new companion without the work apron. She has it on again at [closing time](../../../web/courses/ja/aobane/lessons/an-invitation-for-emi/closing.webp) and leaves it behind for [Friday evening](../../../web/courses/ja/aobane/lessons/an-invitation-in-another-town/dusk.webp). On the [mountain](../../../web/courses/ja/aobane/lessons/what-comes-with-the-board/counter.webp) she adds a teal jacket over the yellow cardigan. |
| Haru | `haru` | B01 · B03 · B04 · B05 · B06-E01 · B07-E01 | Scene | In B03 and B04 he voices Tanaka’s lines while Ren speaks as himself. The radio producer carries a microphone and wears round glasses. In B05 he is himself again. Keep his headphones and olive jacket from [the café](../../../web/courses/ja/aobane/lessons/after-the-morning-show/haru.webp) to [the studio](../../../web/courses/ja/aobane/lessons/a-pause-on-the-line/producer.webp). His later lost bag has a red strap. His B06 appearance is the silent Friday flashback. For the [Sunday bulletin](../../../web/courses/ja/aobane/lessons/weather-on-the-radio/report.webp) keep the round glasses, headphones and olive overshirt. Snow covers the blossoms outside the booth. |

### 03 · Two bus doors

![Aobane character studies of Bus driver, Second driver, Dispatcher](bus.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Bus driver | `driver` | B01-E04 | Scene | The silver-haired driver grips the rail with his right glove and redirects the traveller with his open left palm. Keep the striped tie and winged cap. |
| Second driver | `second-driver` | B01-E03 · E04 | Proposal | He confirms the route. A squarer jaw and silver glasses distinguish him from the older driver in future shots. |
| Dispatcher | `dispatcher` | B01-E05 · B04-E02 · A07 | Scene | At [the timetable desk](../../../web/courses/ja/aobane/lessons/the-weekend-column/desk.webp), keep the greying hair, navy jacket with teal stripe, radio and clipboard. The two practice destinations belong to a rehearsal. |

### 04 · Arrivals

![Aobane character studies of Station announcer, Gate attendant, Guesthouse host](stationstaff.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Station announcer | `announcer` | B04-E05 · I05 | Proposal | Voice only in the Sakai rehearsal. The train disruption reaches travellers over the PA. A teal scarf and headset distinguish the announcer. |
| Gate attendant | `attendant` | B03 · I05 | Scene | Plays the [platform cashier](../../../web/courses/ja/aobane/lessons/lunch-on-the-platform/kiosk.webp) in B03-E05 with a green cap and apron over a cream shirt. The traveller later asks for clarification at the gate. The green cap and ticket punch identify the railway role. |
| Guesthouse host | `guesthouse-host` | B02-E01–E04 · B07-E01 | Scene | [Guesthouse counter](../../../web/courses/ja/aobane/lessons/whose-booking/host.webp) · Pearls and indigo kimono. Flower tag left, mountain right. Chieko approved 26 December 2026. Both keys remain on the counter through E01. Tanaka keeps the mountain key to room 203 after [the handoff](../B02.md). At the [downstairs window](../../../web/courses/ja/aobane/lessons/weather-on-the-radio/window.webp), keep the pearls, indigo hemp-leaf pattern and brown obi. Only the mountain key sits beside the cream radio and tea. |

### 05 · New neighbours

![Aobane character studies of Seki, Kishi, Chika](town.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Seki | `seki` | I03 · I11 · I13 | Proposal | The downstairs neighbour shares a recipe and a badminton invitation. Short curls and a coral jacket carry across visits. |
| Kishi | `kishi` | A23–A26 | Proposal | The Osaka designer brings a station sketch. Keep their copper fringe, angular glasses and rolled proofs together. |
| Chika | `chika` | A30–A33 · A07 | Proposal | A new hire at Emi’s café keeps a closing log. The sage apron, dark plait and spare key identify her shifts. |

### 06 · Around the café

![Aobane character studies of Emi’s friend, Festival drummer, Baker](community.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Emi’s friend | `emi-friend` | A13 | Proposal | Emi’s childhood friend has moved back with her son. Keep the low ponytail and teal blouse for the Wednesday dinner story. |
| Festival drummer | `drummer` | I17 · I18 | Proposal | The festival photograph leads to a coastal invitation. The white headband and paired sticks link the two encounters. |
| Baker | `baker` | A33 | Proposal | A cracked oven door changes the breakfast orders. Flour on the striped apron helps place the baker at work. |

### 07 · A cloth in the wind

![Aobane character studies of Stencil dyer, Dyer’s sister, Filmmaker](onomichi.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Stencil dyer | `stencil-dyer` | A15–A17 | Proposal | The bookshop customer runs a dye workshop. Pair his indigo workwear with the pierced wave stencil. |
| Dyer’s sister | `dyer-sister` | A16 · A17 | Proposal | She unfolds the cloth that complicates the family story. Keep the wave pattern aligned with her brother’s stencil. |
| Filmmaker | `filmmaker` | A17 | Proposal | A few seconds of harbour footage change how the siblings appear. Keep the small camera, cap and ochre tee. |

### 08 · Family ties

![Aobane & Love character studies of Ren’s grandmother, Emi’s aunt, Haru’s sister](family.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Ren’s grandmother | `ren-grandmother` | A34 · A35 · LA18 | Proposal | She runs a sewing circle in Sendai. Aki draws the bus and the grandmother embroiders it. Leave one thread loose. |
| Emi’s aunt | `emi-aunt` | A02 · A15–A18 | Proposal | The Onomichi bookseller keeps the postcards. Her glasses on a cord and copper cardigan frame the conversation. |
| Haru’s sister | `haru-sister` | A21 | Proposal | Her farewell dinner falls on the night of Emi’s reading. Chestnut waves suggest the family likeness. |

### 09 · The media club

![Anime & gaming character studies of Nao, Sōta, New viewer](club.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Nao | `nao` | B06-E05 · FB01 · LB03 | Scene | The artist hosts the club and knows Aki. Her short bob, hoops and red varsity jacket follow the arcade cover. As the [bike clerk](../../../web/courses/ja/aobane/lessons/bikes-by-the-lake/lake.webp) she keeps the red jacket, cream stripes and gold hoops. This is a role-play. |
| Sōta | `sota` | FB01 · LB03 | Cover | Nao’s co-op teammate wears an olive overshirt and dark watch. Keep the same face when he joins Ren and Aki. |
| New viewer | `viewer` | FB02 | Proposal | Her viewing limit changes the spoiler boundary. The high ponytail and teal frames distinguish her from the visiting guest. |

### 10 · After the screening

![Anime & gaming character studies of Club guest, Yamada, Illustrator](convention.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Club guest | `club-guest` | FB02 | Proposal | The visiting fan has his own voice. A grey hoodie and rust vest distinguish him from Sōta and the new viewer. |
| Yamada | `yamada` | FA23 | Proposal | The sound professional selects the footsteps for each scene. Use headphones and a portable recorder. |
| Illustrator | `convention-illustrator` | FA23 | Proposal | The artist drew the empty rooms in One More Chair. An architectural sketch separates this artist from Aki and Nao. |

### 11 · On the screen

![Anime & gaming character studies of Mina, Mio Takase, Ren, the apprentice](screen.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Mina | `mina` | FB04 · FI01 · FI06 | Proposal | The fictional lead carries a perforated ticket. Use the pale ribbon and apricot cape to follow her through Cloud Train. |
| Mio Takase | `mio-takase` | FA11 | Proposal | The guest in One More Chair is also called Miocchi. Keep one face across the place card, nickname and reunion. |
| Ren, the apprentice | `apprentice-ren` | FA15 · FA16 | Proposal | The missing watchmaker’s apprentice is a separate character. The watch changes wrists between the two stills on purpose. |

### 12 · Other worlds

![Anime & gaming character studies of Rival, Watchmaker, Little star](stories.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Rival | `cloud-train-rival` | FB06 | Proposal | The Cloud Train rival shouts at a passenger. The blue travel coat and red scarf should read clearly in a short cut. |
| Watchmaker | `watchmaker` | FA15 | Proposal | In The Clockmaker’s Summer, listen for the apology. Keep the master’s loupe distinct from the apprentice’s wristwatch. |
| Little star | `little-star` | FA18 | Proposal | The Paper Planets character objects to a bad fold. The bent point supplies the visual clue for the joke. |

### 13 · The window seat

![Love character studies of Aki, Ren, Ren’s mother](love.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Aki | `aki` | B05-E05 · LB01 · LI04 · LA18 | Scene | The illustrator wears an olive hair slide and red knit. Keep her loose bun and bus sketch. Akimaru is her nickname. Keep the hair slide, bun and red cardigan when she plays a [museum companion](../../../web/courses/ja/aobane/lessons/an-invitation-in-another-town/outside.webp) in B05. The rehearsal leaves her own story unchanged. |
| Ren | `ren` | LB01 · LA10 | Scene | The transport worker from sheet 02 wears a casual navy jacket. His timetable holds the receipt with Aki’s first sketch. |
| Ren’s mother | `ren-mother` | LI07 · LA15 | Proposal | She visits from Sendai and later shares a dumpling tradition. A plum coat and green scarf distinguish her from his grandmother. |

### 14 · Letters and visits

![Love character studies of Editor, Wedding friend, Sendai cat](sendai.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Editor | `picture-book-editor` | LA16 · LA23 | Proposal | Aki’s illustration work leads to her own pitch. Red reading glasses and a book of rooftops identify the editorial meeting. |
| Wedding friend | `wedding-friend` | LA20 | Proposal | One invitation arrives for two people. Keep the knotted cord and ivory envelope in close-up as the couple discuss it. |
| Sendai cat | `sendai-cat` | LA21 | Proposal | A friend’s cat makes a case for a second breakfast. Keep the tabby stripes, white bib and empty bowl. |

### 15 · At the lodge

![snow.deal character studies of Mori, Ono, Kato](lodge.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Mori | `mori` | SB01 · LI04 · LI09 | Cover | The lodge owner wears a navy snowflake knit and thin glasses. The same Mori commissions Aki’s winter access map. |
| Ono | `ono` | SB01 · SB09 | Cover | The partnerships coordinator introduces Kato. The ochre jacket follows the second figure on the lodge cover. |
| Kato | `kato` | SB09 · SI03 · SA04 | Proposal | Use the senior resort manager’s silver hair, deep green knit and leather planner. Preserve his older, low speaking voice. |

### 16 · At reception

![snow.deal character studies of Ishii, Receptionist, New starter](desk.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Ishii | `ishii` | B02-E05 · SI03 · SA07 | Scene | The front desk lead [plays the hostel clerk](../../../web/courses/ja/aobane/lessons/the-hostel-next-door/ishii.webp) in B02’s rehearsal. His snow.deal role is unchanged. Keep the dark waistcoat, rimless glasses and pale temple streak. |
| Receptionist | `lodge-receptionist` | SA07 · SA18 | Proposal | The person who handled the screenshot trains a replacement. Carry the patterned scarf across both encounters. |
| New starter | `lodge-trainee` | SA18 | Proposal | An early incident report reaches the trainee. Match the lodge’s burgundy uniform and keep the notebook visible. |

### 17 · Mountain partners

![snow.deal character studies of Shuttle owner, Rental owner, Ski instructor](slopes.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Shuttle owner | `shuttle-owner` | SI12 · SA20 | Proposal | The hand-drawn pick-up map returns when next winter’s school run changes the timetable. Keep the copper beanie. |
| Rental owner | `rental-owner` | B06-E01–E04 · SI07 · SA12 | Scene | The boot fitting guide matters in later negotiations. At the [counter](../../../web/courses/ja/aobane/lessons/what-comes-with-the-board/counter.webp), keep the cropped hair, beard, checked flannel and dark puffer vest. Swap the ski boot sample from this study for soft snowboard boots. The [black pair](../../../web/courses/ja/aobane/lessons/too-tight/bench.webp) has lime laces. Koji voices this first appearance. |
| Ski instructor | `ski-instructor` | SA16 | Proposal | The instructor can join only part of a family lesson. A white helmet and red shell make the handoff visible. |

### 18 · A winter visit

![snow.deal character studies of Inn owner, Coach operator, Lodge guest](resort.webp)

| Character | Key | Story | Art basis | Continuity |
| --- | --- | --- | --- | --- |
| Inn owner | `inn-owner` | SA14 | Proposal | A promised photograph connects two winters. Keep the ski rack visible and the inn distinct from Mori’s lodge. |
| Coach operator | `coach-operator` | SA17 | Proposal | A lift hold delays departure. The tally counter signals a headcount while the restart time remains unknown. |
| Lodge guest | `lodge-guest` | SA07 | Proposal | The traveller shows an enquiry receipt on the phone. Avoid any illustration that implies a confirmed reservation. |

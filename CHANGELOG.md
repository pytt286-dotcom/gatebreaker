# Changelog

## 1.10.0 — 2026-12-07
Pytt: "some clients aren't fluent in English: give the app English and Thai, switchable any time, with natural, easy Thai that still says exactly the right thing".
- **Every screen in English or Thai (ไทย).** Client and coach screens, sign-in, onboarding, pop-ups and toasts, alerts, error messages, charts (Thai months, Buddhist-era years, 24-hour times), Appearance names, ranks and titles, and the whole Food guide (about 550 lines, with Thai dish names in Thai script). About 1,650 lines translated.
- **Switch any time, one tap.** English | ไทย on the sign-in screen and the first onboarding screen (top right), and a "Language · ภาษา" card near the top of Profile (clients) and Settings (coach). Each option is written in its own language, so anyone can find theirs. The choice is remembered on the phone; a phone set to Thai opens in Thai the first time.
- **Thai food search.** All 181 built-in foods have Thai names. Typing Thai finds them with or without spaces and forgives the usual misspellings and tone marks (กระเพรา → กะเพรา, ก๊วยเตี๋ยว → ก๋วยเตี๋ยว). English search still works in Thai and shows the Thai name. Foods logged before (in English) show their Thai names in Thai; the saved name is unchanged.
- **Notifications in your language.** The language is saved with the person's notification settings, so closed-app notifications (chat, notes, estimates, plan changes, check-in and logging reminders) come in Thai or English to match, and a new phone picks the choice up.
- **Coach messages that reach the client's language.** "Send a reminder" writes the reminder in the client's language. The copied invite message is in Thai and English.
- **Readable Thai.** Thai text uses IBM Plex Sans Thai Looped (looped letters are easier to read for most Thai readers; self-hosted, works offline, about 42 KB), headings keep Chakra Petch. Letter spacing and line heights are adjusted for Thai only, so tone marks never collide.
- Also: the protein quest now says "Builds muscle with your training" for muscle-gain clients and "Keeps the muscle you have" when maintaining (it always said "while you lose fat").
- English is unchanged: every English screen was pixel-compared with 1.9.1 (only the new language switch and card differ). Tests: 39 unit (incl. a translation check: every line has Thai, same placeholders and HTML tags, every food has a Thai name, Thai search), 98 rules, 375 demo UI (new section T: Thai on every screen, no English left, fits 360 px, switching both ways, phone in Thai), 47 real-backend (Thai sign-in errors, language saved in Firestore). No console errors.

## 1.9.1 — 2026-12-02
Pytt reviewed the art preview and chose only the Effects.
- **Sparks:** bright four-pointed star glints (artist drawing, filled in white with a glow in your colour) instead of plain dots.
- **Rune ring:** an ornate filigree ring that spins open and fades in about a second, instead of the dashed circle.
- **Shockwave:** the two rings now throw out lightning bolts.
- Appearance thumbnails for these three match the new effects. The app icon, emblems and backgrounds stay as they were (Pytt's choice).
- Art from openclipart.org (CC0): 277951, 10822, 253852, finished by `tools/looks-render.mjs` (new `glint` filter). Three small files, about 39 KB, stored on the phone for offline use. Effects still skip when the phone has Reduce motion on, and never block taps.

## 1.9.0 — 2026-12-02
Pytt: "make the Good to know buttons inviting without overshadowing the Essentials" and "check everything again, including UX/UI".
- **Good to know is now a row of small cards.** Each one has a coloured icon, a one-line reason to open it ("Which foods keep you full the longest", "Why the scale jumps after salty meals", "Read any food label in 10 seconds"…), and how long it takes to read (1–2 min), or ✓ Read once opened. They stay quieter than the numbered Essentials (no fill, no numbers, smaller text) so the reading order is still clear. The open card is always fully on screen.
- **Food search forgives Thai spellings.** "kao man kai", "pad kaprao", "krapow", "tom yum kung", "phat thai", "larb" now find the dish however it's spelled, and "prawn" finds shrimp dishes. Exact matches still come first.
- **Check-ins no longer contradict themselves.** A check-in that is due today (or overdue) used to also say "next due Tomorrow". Now it only shows the next date once today's is done.
- **Guide sources** row now has an arrow so it's clear it opens.
- **Demo sign-in screen** shows each person's initial instead of a rank badge that didn't match their real rank.
- Full check: every client and coach screen photographed and reviewed (Blue and Rose), 33 unit, 96 rules, 319 demo UI, 43 real-backend tests pass, no console errors; the rest of the app is pixel-identical to 1.8.

## 1.8.0 — 2026-12-01
Pytt: "add a satiety index with as many foods as possible, ranked, and more foods in every list" and "the art looks child-drawn (the dragon ring!): make all the art magnificent".
- **All Appearance art redone with real artwork.** The 1.7 art was simple icon silhouettes and shapes drawn in code. 1.8 uses drawings by artists from openclipart.org (public domain, CC0): a medieval heraldic wyvern and dragon, a scaled ouroboros, baroque corner scrolls, a two-handed sword, an engraved rose, Celtic knotwork, a 3D gold fleur-de-lis, crown, laurel wreath, filigree rings, magic circles, a rose window and castle silhouettes. Each is finished with a metal-relief light effect (gold, silver, rose gold, ivory) and rendered once at phone resolution (`tools/looks-render.mjs`), so phones only show finished images.
- **What changed on screen:** Twin dragons are now two gold heraldic wyverns facing each other on every card; Silverblade has real silver swords; Thorn rose has engraved rose-gold roses; Runic knot has carved ivory knotwork; Gilded crest has 3D gold lilies and a crown inside a laurel wreath; Royal (1.6) gets gold scrolls. The Ouroboros ring is a golden scaled dragon biting its tail, and the calorie bar runs along its body. Rune ring uses real Elder Futhark letters (Noto Sans Runic). Ornate ring is a silver filigree band. Emblems: gold laurel, silver wings, heraldic dragon, crown and ornate seal (1.6's Crown and Monarch seal upgraded too). Backgrounds: magic circle, rose window (1.6 Rune circle upgraded), castle skyline, great heraldic dragon. Effects: a gold dragon flies across, a magic circle opens, petals drift. Name flourish uses a real calligraphic scroll.
- **Still safe:** ornaments stay outside the cards and never cover text (checked on every frame); warning cards stay plain; the ouroboros never covers the numbers. All art is stored on the phone for offline use (about 0.9 MB in total, WebP).
- **Satiety index** (Good to know): the 38 foods measured in the 1995 study, ranked with their scores (boiled potatoes 323 down to croissant 47), plus every solid food in the app's list (about 160) ranked by grams of food per 100 kcal, with high-protein and fibre flags. Goal picks: most filling foods for losing fat, least filling for building muscle.
- **More foods in every list** (about 640 lines in the guide): extra fish and seafood, lean meats, Thai protein dishes, quick protein snacks, carbs, Thai desserts to watch, nuts and seeds, high-fibre vegetables and fruit with grams, more vegetables and fruit, food courts and other cuisines (Japanese, Korean, Vietnamese, burgers, sandwiches), more drink calories, label tricks, GI and salty foods.
- Tests: guide topic list, ranked lists (38 measured + every solid food), art files are real WebP images under 160 KB each and 1.6 MB total, no code-drawn SVG art left, credits present. Totals: 31 unit, 96 rules, 319 demo UI, 43 real-backend. Default look pixel-compared with 1.7: unchanged.

## 1.7.0 — 2026-12-01
Pytt: "lists jump back to the start when I pick a far option", "Guide topics in two rows: main and extra", "recommend more foods", "show which foods suit losing, maintaining or gaining", "more grand, fancy, fantasy looks (see the frame pictures)", "the Guide button isn't inviting".
- **Nothing jumps any more.** Every tap redraws the screen, and any scrolled row or box (Appearance parts, chart periods, Progress jump buttons, guide topics, and any future one) now keeps its place; the page keeps its place too. When you open a screen on an option that is off to the side (e.g. the guide on "Salt"), the row moves just enough to show it, instead of sitting at the start.
- **Food guide, two rows.** *Essentials* (Start here, Protein, Carbs, Fat, Fibre, Food groups) are all visible at once as numbered tiles, in reading order, with a ✓ on the ones you've opened. *Good to know* (Eating out & 7-Eleven, Drinks & alcohol, Reading labels, Bloating, Blood sugar, Salt) is a row you can swipe. Each topic says whether it's essential or good to know; the last essential leads on to "Good to know".
- **For your goal.** Every essential topic, plus Eating out and Drinks, has a Lose fat · Maintain · Build muscle switch with best picks, what to go easy on, and why (e.g. boiled potatoes and konjac for cutting; jasmine rice, granola and milk for bulking). It opens on the client's own goal (marked ★). Goal picks show up in search too.
- **More foods** in every list, plus three new topics: what to order at street stalls and 7-Eleven, drinks and alcohol with rough calories, and how to read Thai nutrition and GDA labels. Two new sources (satiety index; how fast to gain while building muscle).
- **Inviting guide entry.** The Food log now has a Food guide card with one useful thing for right now: "58 g protein to go today → best protein picks for losing fat", or fibre, or "Still hungry? Foods that fill you up" near the limit, otherwise a tip of the day for your goal. The Guide button in the header glows.
- **Fantasy looks: 32 new, 105 in total.** Frames inspired by Pytt's pictures: Silver vine (Lv 11, takes your colour), Thorn rose (Lv 21, rose gold), Runic knot (Lv 27, carved ivory), Silverblade (B-Rank), Twin dragons (Lv 45, gold), Gilded crest (Lv 60, lilies, laurels and a crown). Backgrounds: Dragon scales, Summoning circle (slowly turns), Sky citadel, Sleeping dragon. Rings: Rune ring, Ornate, Ouroboros (a dragon bites the top of the ring). Bars: Runes, Dragon scale, Gilded. Emblems: Winged, Laurel wreath, Dragon wings. Names: Arcane, Flourish, Runeforged. Effects: Rose petals, Summoning, Dragon flight. Colour: Celestial. Titles: Gatewalker, Rune Seeker, Dragon Rider, Mythic Hunter, Ascendant. Rewards now run to Lv 60.
- **Looks still never get in the way:** ornaments sit around the cards (cards get extra room), never over numbers or buttons; warning and over-limit cards keep a plain amber/red frame; the new colour stays out of warning colours; effects and the turning circle respect "Reduce motion". All art is original SVG made by `tools/looks-art.mjs`; some silhouettes come from game-icons.net (CC BY 3.0, credited on the Appearance screen and in `app/img/looks/CREDITS.txt`). Stored on the phone for offline use.
- Fixed while testing: glowing name styles (Glow, Gold from 1.6, and the new Arcane) showed a faint rectangle where the glow was cut off; the name now has room so the glow fades out. A selected chart period that was already fully visible no longer nudges its row.
- Tests: guide unit test (two tiers, goal picks for every essential, daily tip, search, escaping), art checks (every file exists, is stored offline, is small and has no scripts or links), demo UI section S (rows and page keep their place, guide rows and goals, guide card, full fantasy set, warning cards, spacing, no sideways scroll, effects, coach, reduce motion). Totals: 31 unit, 96 rules, 315 demo UI, 43 real-backend. Default look pixel-compared against 1.6 (Status, Progress, Chat, Settings): unchanged.

## 1.6.0 — 2026-11-30
Pytt: "make level and rank do something more: cosmetic rewards, many separate parts, equip or unequip any time, or keep the default. Looks only, never how the app works."
- **Appearance** (Profile → Appearance; coach: Settings → Appearance). 74 looks across 9 parts that mix freely: **Colour** (11 themes), **Background** (8), **Window frame** (7), **Calorie ring** (7), **Progress bars** (5), **Rank emblem** (6), **Name style** (6), **Title** next to your name (18: one per rank plus every achievement title), and **Effect** when you log food or level up (5).
- **How looks unlock:** levels (something new at 25 different levels, the first at Lv 2), every rank from D to N, and achievement titles (e.g. Iron Will → Pulse ring, Chronicler → Runes background). Every part has free starter looks. Earned looks are **never taken away**, even if XP goes down later.
- **Try before you earn:** tap a locked look to try it on across the app; it comes off when you leave Appearance and is never saved. A progress bar shows how close you are.
- **Safe by design:** looks never change numbers, macro colours or warnings. Earned colours stay in the blue/violet/pink family so a healthy ring never looks like a warning, and amber/red warning states always win over ring styles (no pulsing when over). "Back to the default look" restores exactly the original app and keeps everything unlocked. Effects are skipped when the phone has "Reduce motion" on.
- **Telling people:** existing clients get one "Reward" message the first time; after that a short "New look unlocked" note, a number on the Profile tab until they open Appearance, "New" on the tiles, and a Rewards card on the Hunter rank screen with the next 4 looks.
- **Coach** can use every look (saved on the coach's device). Client looks are saved on their profile (`look`), so they follow them to a new phone, and also on the device so they show before the network answers.
- **Security:** rules now accept only a small `look` map ({eq, got}, ≤ 12 parts, ≤ 150 ids). The app also ignores any unknown or locked value it reads.
- Fixed while testing: "100%" showed for a level reward you hadn't reached yet (Lv 11 at 99.7%); now shows 99% until it's earned. A brand-new client's first unlock is a short note instead of a pop-up in the middle of logging their first meal.
- Tests: new looks unit tests (catalogue, unlock rules, saved-data cleaning, every look has its CSS, theme accents never warning-coloured), demo UI section R (34 checks: equip each part, survives restart, try-on and auto-remove, reset, badges, Reward message, effects and Reduce motion, coach, 360 px), 5 new rule tests, real-backend look save. Totals: 28 unit, 96 rules, 285 demo UI, 43 real-backend. Default look pixel-compared against 1.5: unchanged.

## 1.5.0 — 2026-11-30
Pytt: "the app is confusing to navigate, unrefined and unpolished; fibre and carbs look too similar." A full pass over every client and coach screen.
- **Macro colours, re-chosen by measurement:** four different colour names — protein **orange**, carbs **yellow** (grain), fat **purple**, fibre **green** (vegetables). Checked for normal vision and red-green colour blindness (the old orange protein and lime fibre were almost identical for colour-blind people). Every food pill now also has a coloured dot. The daily-limit line on the calorie chart is now white-grey so it can't be mistaken for carbs.
- **Client navigation:** five labelled tabs — Status · Food · Progress · Coach · Profile. Chat and Notes are together under **Coach** with a Chat | Notes switch in the header (always in reach, even at the bottom of a long chat). **Profile** is a real tab (no more hidden person icon) and starts with your rank, level and shortcuts to Hunter rank, the Food guide and Notes. Back buttons return to where you came from.
- **Coach:** all six client tabs (Overview, Food, Progress, Chat, Notes, Plan) fit on screen with icons; Plan is no longer hidden off the edge. The Save plan bar is solid instead of see-through.
- **Status screen:** the calorie ring and Eaten / Daily limit / Daily burn sit side by side (about half the height), the daily quest comes before the alert and "new" cards, quest marks are rings that fill in (they no longer look like checkboxes you can tick), and due check-ins say "Log now ›".
- **Progress:** jump buttons at the top (Check-ins, Calories, Forecast, Weight…), chart periods on one row, and each history list shows the latest 3 with "Show all".
- **Calmer look everywhere:** softer card borders and glow, card titles as clean titles with a coloured bar (not glowing boxes), real on/off switches, the + button never covers the last card, clearer active tab, "Guide" button labelled in the Food log.
- Tests: 251 demo UI (new section Q: navigation, back buttons, rings, + button clearance, jump buttons, one-row periods, history, coach tabs, save bar, switches), new design unit test that fails if macro colours get too close (also for colour blindness), 42 real-backend, 91 rules.

## 1.4.0 — 2026-11-30
Four requests from Pytt.
- **Fibre is tracked like protein, carbs and fat**, in its own leafy green (not the mint green used for "cleared", not the carbs teal). Every built-in food has fibre per 100 g (lower end of the usual range, like protein); picking a food fills it from the amount; it can be typed from a label ("dietary fibre", ใยอาหาร); "My foods" remembers it; the coach can fill it in when estimating. Status, Food log, Profile and the coach overview show fibre; food rows get a fibre pill when there is any.
  - Target: a minimum, like protein. Automatic = 14 g per 1,000 kcal of the daily limit, 25–38 g (WHO/Thai RDI 25 g; most guidelines top out at 38 g). The coach can set 10–80 g, or 0 for no fibre target (Plan → Targets).
  - The Food log says when foods have macros but no fibre ("the real total is probably higher").
  - Macro boxes are 2 × 2 on phones (4 in a row on wider screens) so the numbers stay readable.
- **Food guide** (new): 9 topics — Start here (plate and hand portions, eating out in Thailand), Protein, Carbs, Fat, Fibre, Food groups, Bloating (FODMAP), Blood sugar (GI), Salt & water weight — each with "choose more", "keep small", swaps and tips, Thai dishes included, plus search ("mango", "bloating"…) and sources. Open it from the book icon in the Food log, by tapping Protein/Carbs/Fat/Fibre anywhere, from Profile, or from a one-time "New" card on Status. The coach opens the same guide from Settings. Foods picked when logging are tagged "high in protein", "source of fibre" or "high in fibre" (Thai/Codex label rules).
- **Opens much faster** (Pytt was right, it was slower): the app now opens from the copy stored on the phone instead of waiting for the internet for ~20 files every time.
  - Measured cold open: 1.5 s → 0.27 s on normal mobile data; 4.0 s → 0.3 s on a weak signal; also opens with no signal.
  - Firebase no longer loads Google's sign-in iframe on every phone start (the app only uses email + password). People stay signed in.
  - Fonts are served from our own site (no Google Fonts wait; nothing sent to Google).
  - Updates: a new version downloads in the background and the app reloads itself once (right away if just opened, otherwise next time it's put away, so nobody loses what they're typing).
- **"Whole journey" chart fixed:** it used to stop at the goal date even when the goal weight is reached later, hid weigh-ins after a passed goal date, and the axis labels (month names) didn't show where it started or ended. Now it runs from the start (or the first weigh-in, if the forecast was restarted) until the goal weight is reached or the goal date, whichever is later (and at least to today). The goal date is a green dashed line, the goal weight a green dashed line across, both in the legend; the line under the chips says exactly what is shown. "Until goal weight" merged into "Whole journey"; "Start to goal date" appears only when it's different. The dashed "If 100% on track" line is drawn on top so it no longer hides under "current pace", and the legend shows it dashed.
- Security: CSP tightened (no Google Fonts, no apis.google.com, `frame-src 'none'`). No rules change needed (fibre lives in day/summary/"My foods" docs, which already accept new fields).
- Tests: 229 demo UI (new sections M fibre, N guide, O forecast periods, P offline/updates/service-worker file list), 42 real-backend (fibre through the real rules), 91 rules, 18 unit groups (fibre target, food list fibre ≤ carbs, guide).

## 1.3.4 — 2026-11-30
- Pytt confirmed 1.3.3 fixed the blur on his iPhone 13 (iOS 27.0.1).
- The extra top space now only appears where the blur exists: iPhone/iPad Home Screen apps on iOS 26 or newer. Older iPhones keep the compact header. iOS 26+ reports a frozen "18.x" version, so the app checks for features that arrived with Safari 26 (anchor positioning, scroll-driven animations, contrast-color()) instead of reading the version.
- Gap trimmed from 40px to 34px: the header now starts just below the blur.
- Tests: 2 more (old iPhone keeps the compact header; iOS 26+ gets the 34px gap); the blur band check now uses the measured 33pt.

## 1.3.3 — 2026-11-30
- **iPhone top blur (third fix, works around it instead of fighting it):** Pytt's iOS 27.0.1 screenshots showed the blur reaches about 31pt below the clock, so the 1.3.1 solid strip, which only covered the clock area, couldn't help. Apple's blur can't be switched off from a web page. On the Home Screen app only, every header now starts below that band: the blur lands on plain bar colour, where it is invisible. The normal Safari tab keeps the compact header.
- The strip under the clock can now be "seen" by iOS (it ignored taps before, which may have hidden it from iOS's check).
- Same spacing for toasts, the photo viewer, sign-in and pop-up sheets (sheets can no longer reach under the clock).
- Coach tabs stay pinned exactly under the header when scrolling.
- Tests: new section L, a simulated iPhone Home Screen app that fails if any readable text sits in the blur band on 13 screens (scrolled and not, client and coach, sheets, toasts, photo viewer).

## 1.3.2 — 2026-11-29
- **Closed-app notifications switched on** (Web Push key added). Phones register when alerts are on.
- A notification problem can never block saving: markers are written after the message/note/food is saved, on their own, and failures are ignored (tested against the old v2 rules: everything except cross-person reactions still works).
- Notifier: health check on manual runs (rules version, phones registered) and a "send a test notification to the coach" option.
- Found that GitHub's 5-minute schedule runs only every 6–9 hours for this repo; added the cron-job.org trigger (free) as the reliable way to run it every 5 minutes (notifier/README.md).
- Workflow actions updated to Node 24 versions (checkout v5, setup-node v5).
- Tests: 40 real-backend scenarios (new: markers written for messages, clients can't read them), plus a run against the old rules.

## 1.3.1 — 2026-11-25
- **iPhone top "fog" (second fix, real cause):** iOS 26 draws its own frosted blur over whatever scrolls under the clock, and takes the colour there from the page background. A solid fixed strip now sits under the clock (iOS then uses a solid colour instead of the blur), and the page background matches the top bar.
- **Legends match the charts:** legend swatches are solid and use the exact same colour definitions as the bars and calendar dots; calendar dots are stronger; "Today so far", "Not logged" and the dashed daily-limit line are in the legend; days with nothing logged show a small grey mark instead of an empty gap.
- **Macro colours everywhere:** protein orange, carbs teal, fat purple, the same in every theme: macro bars, coloured pills on every food row ("28 g carbs"), labelled coloured boxes in the add/edit sheet, dots on the targets in Profile and the coach overview.
- **Charts show what the numbers say:**
  - Forecast lines continue past the goal date to the "Reach … by" dates; new "Until 70 kg" chip when the goal weight comes after the goal date. "Last 90 days" became "Next 3 months".
  - Every period is trimmed to dates that can have data (nothing before the plan started, nothing after today for real data, nothing after the goal is reached for forecasts), and a line under the chips says exactly which dates are shown and why.
  - "Pick dates" starts from what is on screen, only accepts dates with data, moves an impossible date to the nearest valid one and says so; line charts always show at least a week.
  - Date labels are calendar-aware (days, weeks, months, years), never overlap and always show the year when a range crosses years; weight axes get finer gridlines.
  - Zoomed-in weight views are no longer squashed flat by a far-away goal line ("goal 70 kg ↓" note instead).
  - Several check-ins on one day count once (the latest); the start weight isn't drawn twice.
  - Calorie chart averages count finished days only (like the forecast) and show "today so far" separately.
- Tests: 150 UI scenarios (new: legend = bar colours, iPhone top strip, chart periods, date labels never overlap, macro colours), chart-maths unit tests, 91 rules, 38 real-backend.

## 1.3.0 — 2026-11-25
Eleven requests from Pytt, plus fixes found while testing.
- **Carbs and fat** are tracked like protein: every food shows protein · carbs · fat, the day shows all three, and the Status screen has a macro bar. The coach can set a fat target (% of the daily limit); carbs are then the calories left after protein and fat. Protein stays the only macro that earns XP (it's the one that protects muscle; the carb/fat split is a preference).
- **Unknown amounts**: the amount is optional. Leave it empty (or type ".") and log just the calories. Such foods are remembered "per serving". Old "My foods" saved with a fake "1 g" (e.g. a 300 kcal shake → 30,000 kcal/100 g) are repaired automatically.
- **Ask coach to estimate**: a client can log a food without calories (ideally with a photo). It counts 0 kcal and shows "waiting" until the coach fills it in. The coach sees "N foods to estimate" on the roster and an Estimate card on the overview. When the estimate lands, the client's phone runs the normal 30/20/10/5% alerts.
- **Upper-bound calories**: every built-in food now uses the top of its usual published calorie range and the low end for protein ("overstate the bad, understate the good"). Thai street dishes went up the most (e.g. pad kra pao with rice & egg 788 → 855 kcal per plate). Remembered foods with a built-in name follow the new values.
- **Themes**: Blue, Rose, Violet, Silver. Clients who choose Female at sign-up get Rose by default (it switches live during onboarding), everyone else Blue; anyone can change it in Profile (saved to their profile, so it follows them to every phone). The coach picks his in Settings.
- **iPhone "black fog" at the top fixed**: the top bar faded from solid black to clear, so it dimmed everything scrolling under it. It's now a solid bar with a clean edge. The bottom bar and chat composer are fully solid too (text no longer shows through).
- **Full-screen photos**: tap a food photo in the list or in the edit sheet to see it full-screen (pinch or double-tap to zoom, swipe down or × to close). "Add/Change photo" and "Remove photo" are separate buttons. Chat and progress photos use the same viewer.
- **Food page**: foods sit on lighter cards under a darker meal heading; "+ Add to breakfast" is a framed button; "Same as yesterday" is a button next to it.
- **Charts**: tap or drag any line chart to read the exact date and value(s); hover on a computer. New daily calories chart (client Progress + coach Overview) with tap-for-details.
- **Chart time ranges**: every chart opens on the System's default period, with chips for other periods (1/3/6 months, 1 year, all; whole journey, so far, last 30/90 days; 7/14/30/90 days) and "Pick dates" for any range.
- **Chat**: reply to a message (tap → Reply, or swipe right), the quote shows above your reply and jumps to the original; reactions (👍 ❤️ 💪 🔥 😂 🙏); edit your own messages ("edited"); copy text; save a message as a shared note; search; clickable links; "New messages" divider; jump-to-latest button.
- **Notifications while the app is closed** (free, no Blaze plan): a GitHub Actions job (notifier/) sends chat messages, notes, food estimates, plan changes, 07:00/19:00 check-in reminders and a "nothing logged today" nudge. Each kind can be switched off. Needs one-time setup (notifier/README.md). Timing is usually 5–15 minutes.
- Security rules v3: messages only accept known fields; the author can edit their own text; each side can only set its own reaction; push markers (pushq) can only be written about your own channel and never read. 29 new rule tests.
- Fixes: editing a food no longer changes "added by"; Esc in the photo viewer closes only the viewer; the small coach gauge text no longer spills outside the ring.

## 1.2.0 — 2026-11-24
Renamed to **Gatebreaker Fitness** (home-screen label "Gatebreaker") and clarified wording across the app.
- Daily quest now shows the real clearing range ("Eat 1,303–1,710 kcal today", from the coach's 80–105% band). Before, it said "Stay within 1,629", which hid the lower bound.
- Forecast: "If 100% on track" / "At your current pace", with explicit goal-date wording; "Destination" is now "Goal date" everywhere.
- Jargon removed for clients: TDEE → "Daily burn (TDEE)", BMR → "Resting burn (BMR)", "Under-fuelled" → "Ate too little", "Record" → "Last 7 days", "Every 2nd Monday" → "Every other Monday", and more (≈40 phrases).
- Coach: clearer plan labels ("What they track", "Fixed daily limit", "Lowest daily limit allowed", protein per kg), "last seen", "Need attention".
- Fix: steps change no longer shows decimals ("−3,409.0 steps").
- Small-screen polish: section labels never wrap, dates don't split across lines.
- Web link moved to https://pytt286-dotcom.github.io/gatebreaker/ (repo renamed to `gatebreaker`).
- Internal storage keys and the cache name keep the old "pt-" prefix on purpose, so no one's data or settings reset.

## 1.1.0 — 2026-11-24
Went live on Firebase (project pytt-pt-system, coach pytt286@gmail.com) + security & privacy hardening.
- Rules v2: allow-listed collections, image-only photos under 1 MB, size caps, own read receipts only, consent required to join. Fixed a missing rule that would have hidden "check-in overdue" flags on the coach roster.
- Content-Security-Policy + referrer policy; removed inline handlers; photos shown only if real image data; ids validated before building paths.
- PDPA: consent at sign-up, "Download my data", coach "Delete all of this client's data".
- Fix: activity/last-seen is written only after the client has joined (no stray permission errors).
- The claude.ai preview always runs in demo mode; the live site uses Firebase (add `?demo` to try the demo there).
- Tests: 62 rule tests, 98 demo UI scenarios, 33 Firebase-emulator scenarios, all failing on any console error.

## 1.0.0 — 2026-11-24
First release.
- Client: onboarding (TDEE), food log (search 180+ foods incl. Thai dishes, grams → kcal, optional photo, protein, meals, edit/delete, past days, repeat yesterday's meal, "My foods"), Status screen with live calorie gauge, daily quest, 7-day record, forecast (100% on track vs current pace), check-ins on the coach's schedule, chat, shared notes, rank/level/titles, profile and goal editing, phone alerts at 30/20/10/5% and over.
- Coach: roster sorted by who needs attention, client overview (today, 14 days, forecast, profile), food/progress/chat/notes per client, tracking-basis editor (metrics + frequency), targets (override, floor, protein g/kg, clear band), archive, inbox, broadcast, quick replies, private notes, invite code.
- Security: Firestore rules with per-client isolation, verified coach email, server-checked invite code.
- Tests: 9 formula groups, 48 rule tests, 92 demo UI scenarios, 31 Firebase-emulator scenarios.

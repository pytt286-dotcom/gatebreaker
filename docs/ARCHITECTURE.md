# Gatebreaker Fitness (formerly "PT System"): architecture, rules and how to update safely

Owner: **Pytt** (gym personal trainer). Always start replies to Pytt with "Pytt".
Name: **Gatebreaker Fitness**; home-screen short name **Gatebreaker**. Live link: **https://pytt286-dotcom.github.io/gatebreaker/** (GitHub repo `pytt286-dotcom/gatebreaker`, renamed from `pt-system` on 2026-11-24; the old link no longer works). Internal ids (localStorage `pt-*`, SW cache `pt-system-*`) and the Firebase project id `pytt-pt-system` keep the old prefix on purpose. Never rename them, or users lose saved state.
Purpose: clients log food (name, optional grams, calories, protein/carbs/fat/fibre, optional photo; or ask the coach to estimate the calories) and can read a built-in Food guide. The System calculates TDEE and the daily limit, warns at 30/20/10/5% left, forecasts results, ranks clients up, and gives each client a private chat + notes channel with the coach.

## 1. Stack (and why)
| Part | Choice | Why |
|---|---|---|
| App | Mobile-first PWA: plain HTML/CSS + ES modules, no build step | Opens from a link, "Add to Home Screen", no app store; any file can be edited directly |
| Hosting | GitHub Pages (`.github/workflows/pages.yml` runs tests, then deploys `app/`) | Free, HTTPS, auto-deploy on every push |
| Backend | Firebase Auth (email/password) + Cloud Firestore (free Spark tier) | Real logins; privacy enforced **server-side** by `firestore.rules` |
| Demo | `app/js/store/demo.js`: same interface, browser-only sample data | Runs when `config.js` has `firebase: null`, or with `?demo` in the URL |

A Claude artifact was rejected as the platform: clients would need Claude accounts and Editor rights to write, and Editors can change the page, so client privacy could not be guaranteed.

## 2. Files
```
app/index.html          shell; loads styles.css + js/app.js
app/styles.css          "System" look (Solo Leveling inspired): night bg, glowing windows; ALL colours via CSS variables, themes = [data-theme=rose|violet|silver] overrides
app/sw.js               stores the whole app on the phone (cache-first, versioned per deploy: opens instantly and offline) + Firebase SDK + notifications; see 6b
app/fonts/              self-hosted Barlow + Chakra Petch + IBM Plex Sans Thai Looped (Thai letters only, 1.10) (OFL licence files included); @font-face rules are at the top of styles.css
app/manifest.webmanifest, app/icons/
app/js/config.js        ONLY per-install file: firebase config + coachEmail + version + build (build is stamped with the commit id on deploy)
app/js/calc.js          ALL formulas (pure, unit-tested): TDEE, limits, alerts, schedules, forecast, XP/rank
app/js/foods.js         built-in food list (Thai + common foods): kcal/protein/carbs/fat per 100 g, serving, fibre per 100 g. kcal = UPPER end of the usual range, protein and fibre = lower end (Pytt's rule)
app/js/guide.js         Food guide content: 6 essentials (tier 'main': basics, protein, carbs, fat, fibre, food groups) + 8 good-to-know (tier 'extra': insulin (1.15), eating out, satiety index, drinks, labels, FODMAP, GI, salt); 'rank' blocks (SATIETY 38 measured scores; FILL = app foods ranked by grams per 100 kcal, drinks excluded); per-topic goal picks (goals.lose/maintain/gain: good, easy, why); search, daily tip, food tags. Imports only foods.js (pure), so it is unit-tested in Node
app/js/i18n.js          1.10 English/Thai: t('English text', {vars}), tn() plurals, N_() marks catalogue strings, loadLang() (imports lang/th.js once), Thai months/weekdays/Buddhist-era year. Pure (no DOM at load)
app/js/lang/th.js       Thai for every UI line, keyed by the English text (+ lang/th-guide.js for the Food guide). Loaded only when Thai is picked
app/js/foods-th.js      Thai name for every built-in food (TH_FOOD, keyed by the English name); foods.js uses it for Thai display + Thai search (thKey: no spaces/tone marks, กระเพรา→กะเพรา)
app/js/theme.js         colour themes (Blue default, Rose default for female clients, Violet, Silver + 8 earned ones, incl. Celestial 1.7); applyTheme(id,{save:false}) for try-ons; theme-boot.js applies the saved theme AND saved look before first paint
app/js/looks.js         Appearance rewards (1.6/1.7): catalogue of 105 looks in 9 parts, unlock rules, cleaning saved data, applyLook (data-bg/frame/bar/fx on <html>), effects. No imports (unit-tested in Node)
app/img/looks/          RENDERED WebP art (1.8): frame pieces f-<frame>-<corner>, ring-*, em-*, bg-*, fx-*, nm-, bar-; CREDITS.txt (openclipart.org, CC0)
tools/looks-render.mjs  renders that art from public-domain openclipart drawings + metal-relief filter (npm i --no-save playwright@1 @fontsource/noto-sans-runic && node tools/looks-render.mjs [name-regex]); sources download to tools/.art-src (git-ignored)
app/js/exercises.js     1.11 exercise library: 14 muscle GROUPS (with weights for the overall rank), gym EXERCISES {id,name,eq,p (primary),s (secondary),how[3],std or bw,iso,big,lower,ph}. 1.14: 109 exercises, EQUIP + smith/kettlebell/trapbar, `hold` (timed, seconds in r, no rank), `assist` (machine help typed positive), AKA nicknames + word search (any order, plurals, DB/BB/KB), own exercises: registerCustom/exDef/customsOf/cleanCustom/isCustomId ('c'+8 chars)
app/js/strength.js      1.11 strength maths (pure, unit-tested): e1RM, standards per sex/body weight, scores 0–7 → Mythic tiers, per-muscle best, overall, XP, streaks, suggestions, typo check, kg↔lb
app/js/programs.js      1.11 plans: types (fb, ul, ppl, hyb), day templates, options(days, level), buildPlan, nextDay, cleanPlan, beginner swaps. 1.12: LENGTHS 20/30/45/60/75/90 (≤ 30 = quick: 2–3 sets, shorter rests, dayMinutes ≤ len), FOCUS bal/lower (glutes & legs)/upper (upper body & arms) adds focus lifts on full-body and focus days. Arnold split deliberately not offered (same twice-a-week frequency as PPL, one more day). 1.15: one of each day by default, `variety` = A/B versions (CYCLES_VAR), simplifyPlan() for old plans, DAY_TEMPLATES/templateDay/newDayId/nextName for added days, DAYS_MAX 8
app/js/cardio.js        1.15 cardio (pure, unit-tested): CARDIO activities with MET per effort, cleanCardio, cardioKcal, activeMin, oddSpeed, pace
app/js/myths.js         1.15 Myth buster: 26 MYTHS {id,cat,v:'myth'|'true'|'part',claim,short,why,tip,src}, MYTH_CATS, dailyMyth (pure, unit-tested)
app/js/train.js         1.15: four tabs (S.ui.trainTab: workout|ranks|history|plan), day buttons, cardio sheet, day-by-day plan editor. 1.11 Train tab, workout logger, plan picker/editor, exercise/muscle sheets, body map, art helpers, coach roster/overview training bits. 1.13: ONE Train page (body map, Today card with mini body + glow, dock start bar `#wk-dock` shown by `syncDock()` while `#nextwk` is below the screen, clients only); plan wizard (5 questions) for new clients and from the plan picker; logger opens as the table, "Show one exercise at a time" (big-button layout: steppers, Done, Too easy/Just right/Too hard, first-time weight range, video search link) remembered per phone in localStorage `pt-wk-one`; tierBadge()
app/js/bodymap.js       GENERATED body outlines + muscle paths (male/female, front/back) by tools/bodymap-build.mjs from react-native-body-highlighter 3.2.0 (MIT)
app/js/avatar.js        1.11 optional profile pictures: avatar() (photo or initials), avatarSheet() (crop to 320×320 JPEG)
app/js/foods-micro.js   1.11 sugar g, sodium mg, potassium mg, saturated fat g, cholesterol mg per 100 g for every built-in food (MICRO) + MICROS display list
(1.13: app/img/art removed — no plan/rank pictures any more. 1.12 had: Pixabay anime-style pictures (Pixabay Content License: free, no attribution needed; never redistributed as a pack), 480×640 WebP: plan-*, rank-* (-m/-f); untinted, framed in the rank colour, A/S/N glow; CREDITS.txt lists each Pixabay id; rebuilt by tools/px-art.py, also removed)
app/img/badges/         1.12 strength-tier badges tier-<id>.webp (wood → bronze → silver → gold → platinum → diamond → champion, Liftoff-style ladder, our own drawings): openclipart CC0 wings/crown/laurel + metal relief, rendered by tools/badges-render.mjs
app/js/state.js         shared state S, rerender(), derive(channel) → every number a screen needs
app/js/data.js          Firestore paths, live subscriptions, every write (batched)
app/js/views.js         client screens + shared screens (food, progress, chat, notes, rank, profile, onboarding); Train lives in train.js
app/js/coach.js         coach screens (roster, inbox, broadcast, settings, client overview, plan editor)
app/js/app.js           boot, auth, hash router, render loop, alerts, event delegation
app/js/ui.js            escaping, icons, sheets, dialogs, toasts, charts (drawing + tap readouts), image compression
app/js/chartmath.js     pure chart maths (date ticks, axis steps, line interpolation), unit-tested
app/js/store/firebase.js, store/demo.js   the two interchangeable backends
firestore.rules         security rules (coach email placeholder COACH_EMAIL_HERE)
notifier/               free push-notification job (GitHub Actions every 5 min, firebase-admin + FCM); plan.mjs = what to send (tested), notify.mjs = I/O. See notifier/README.md
tests/                  unit tests (calc, notifier, design, looks, i18n, train), rules tests, demo e2e, training e2e (1.11), Firebase-emulator e2e
```

## 3. Data model (Firestore)
```
coach/profile                     {name, gym}                     read: any signed-in · write: coach
coachPrivate/settings             {inviteCode, quickReplies[]}    coach only
coachNotes/{uid}                  {body}                          coach only (private notes per client)
plans/{uid}                       tracking basis + targets         read: coach + that client · write: coach
  {metrics:[{id,label,unit,kind:'number'|'photo',freq:'off|daily|weekly|biweekly|everyN|monthly',weekday,n,dom}],
   naMax? (1.11 sodium mg 500–5000), sgMax? (sugar g 10–200), anchor, targetOverride, floor, proteinPerKg, fatPct (0.15–0.45), fibreG (missing = automatic, 0 = no fibre target, 10–80 g), clearLow, clearHigh, cardioEat? (1.15: 0.5 | 1; missing = no), archived, updatedAt}
clients/{uid}                     profile {name,sex,dob,heightCm,startWeight,startDate,bodyFat,activity,mode,
                                  deficit(+deficit/−surplus),goalWeight,goalDate,invite,createdAt,theme?,
                                  look?{eq:{bg,frame,ring,bar,emblem,name,title,fx}, got:[item ids earned]}}  (colour stays in theme)
clients/{uid}/days/{YYYY-MM-DD}   {entries:{id:{name,g?(absent = amount unknown),kcal,p?,c?,f?,fb?(fibre g),sg?,na?,po?,sf?,cl?(1.11, + …100/…Serv),meal,k100?,p100?,c100?,f100?,fb100?,
                                  est?(true = waiting for coach estimate, counts 0 kcal),estBy?('coach'),ph?,at,by(who added it)}}}
clients/{uid}/summary/{YYYY}      {days:{date:{k,p,c,f,fb,n,w(waiting for estimate),t(limit that day),e(TDEE that day)}}}  self-healing from day docs (fb missing on old days = 0)
clients/{uid}/progress/{YYYY}     {items:{id:{m(metric id),d,v,ph,at}}}
clients/{uid}/photos/{id}         {data(JPEG data URL ≤~150 KB),kind,date,at}
clients/{uid}/messages/{id}       {from:'coach'|'client',text,ph?,at,broadcast?,re?{id,from,text≤200,ph?}(reply quote),rx?{coach,client}(reactions),edited?}
clients/{uid}/notes/{id}          {title,body,pinned,by,createdAt,updatedAt}   shared coach + client
clients/{uid}/meta/foods          {items:{hash:{name,kcal100,p100,c100,f100,fb100,g | kcalServ,pServ,cServ,fServ,fbServ (per serving),at,count}}}  "My foods", max 150
clients/{uid}/meta/train          1.11 {plan:{type,days,level,len,focus?(1.12: bal|lower|upper),wd[],cycle:[{id,name,slots:[{x,sets,lo,hi}],c?:[{k,min}] (1.15 cardio)}],next,by,at,edited?,v?:2 (1.15 simple names),variety?}, unit:'kg'|'lb', view?(1.12 only, ignored since 1.13), years:{YYYY:true},
                                  custom?(1.14: {cxxxxxxxx:{n(≤40, as typed),k:'w'|'r'|'t',eq,p[≤3 groups],at,del?:1}} own exercises; never deleted, only del:1)}
clients/{uid}/meta/wk{YYYY}       1.11 {items:{id:{d,at,end,day,name,goal,bw,ex:[{x,s:[{w(kg),r,wu?}],lb?}],c?:[{k,min,km?,ef:'easy'|'mod'|'hard'}] (1.15),by}}}  one doc per year
clients/{uid}/photos/avatar       1.11 optional profile picture (same photo rules); profile.av = time set.  coach/avatar = the coach's (readable by members, write: coach); coach/profile.av
clients/{uid}/meta/push           {tokens:{id:{t,at,ua}},prefs:{chat,notes,checkins,food,logRemind,plan},lang?('en'|'th', 1.10)}  push devices + choices + language
coachPrivate/push                 same, for the coach (prefs: chat, notes, food)
pushq/{id}                        {uid,kind:'msg'|'note'|'est-req'|'est-done'|'plan',from,at,ref?,date?}  create-only markers for the notifier
pushState/run                     {last:{morning,evening}}  notifier bookkeeping (server only)
clients/{uid}/status/{client|coach|chat}   read receipts, lastActive, last message preview; status/client.wk (1.11) = {xp,n,prs,best,top,ov,last} training summary for the coach's roster (written only by the client's own signed-in app)
```
Year-chunked docs keep reads cheap (free tier: 50k reads/day). Coach roster uses collection-group reads on `status`, `summary`, `progress`.

## 4. Security rules v3 (tested: 121 rule tests + 13 real-SDK privacy probes; 1.11 needed no rule change)
- Coach = the one email in the rules **and** `email_verified == true` (prevents someone registering the coach email first).
- Client can only read and write `clients/{their uid}/…` and read `plans/{their uid}`. No client can list clients, run collection-group queries, read another channel, read the invite code or change their plan.
- Joining needs the invite code (checked by the server, case-insensitive). Writing below `clients/{uid}` needs an existing profile.
- Chat: each side can only post as itself and delete only its own messages; text ≤ 4000 chars; only known fields; the author can edit their own text; each side can only set its own reaction.
- Profile `look` (1.6): only `{eq, got}`, eq ≤ 12 parts, got ≤ 150 ids (`lookOk()`); the app shows the default for anything it doesn't recognise.
- Push markers (`pushq`): anyone in the system may create one about their OWN channel (coach: any); nobody can read, change or delete them except the notifier's server key. The notifier builds notification text from the real documents, never from the marker.

## 4b. Security & privacy layers (v1.1)
- **Server rules** (`firestore.rules` v2): per-client isolation, verified coach email, invite code, privacy consent required to join, allow-list of collections, photos must be real JPEG/PNG/WebP data under 1 MB, note/message size caps, each side can only write its own read receipt.
- **Browser**: Content-Security-Policy in `index.html` (scripts only from this site and gstatic (Firebase SDK); fonts only from this site; `frame-src 'none'`; no inline scripts or handlers; `object-src 'none'`), strict referrer policy. All user text is escaped (`esc()`/`textContent`); photos are only shown if they are real image data; ids are checked before building paths.
- **Privacy (Thailand PDPA)**: onboarding consent (stored as `consentAt`, `consentVersion`), "Download my data" (JSON) for clients, "Delete all of this client's data" for the coach (typed-name confirmation).
- **No secrets in the repo**: the Firebase web config is a public identifier by design; access is controlled by the rules. GitHub may flag the API key as a "secret". That is expected; restrict the key to the app's domains in Google Cloud.
- **Account hygiene (Pytt)**: 2-step verification on the Google account (Firebase console) and GitHub; API key restricted to `pytt286-dotcom.github.io` + `pytt-pt-system.firebaseapp.com`.

## 5. Formulas (calc.js)
- BMR: Mifflin-St Jeor; Katch-McArdle when body-fat % is given. TDEE = BMR × activity (1.2 / 1.375 / 1.55 / 1.725 / 1.9).
- Weight used = latest weigh-in (else start weight), so the limit adapts as they lose weight.
- Daily limit = TDEE − deficit, never below the floor (1200 F / 1500 M, or coach floor). Coach `targetOverride` wins.
- Macros: protein = proteinPerKg × current weight; fat = fatPct × limit ÷ 9; carbs = (limit − protein×4 − fat×9) ÷ 4, only when protein and fat targets both exist, never negative. Only protein earns XP.
- Fibre (1.4): target is a minimum like protein. Automatic = 14 g per 1,000 kcal of the daily limit, at least 25 g (WHO/Thai RDI), at most 38 g; coach can set 10–80 g or 0 (off). Fibre is part of total carbs (Thai/US labels). Days without fibre data count 0; the Food log says when foods are missing fibre. No XP for fibre (same decision as carbs/fat).
- Alerts: fire when an entry crosses 30/20/10/5% left (most severe one if several are crossed at once) or goes over. Shown in the app and as a phone notification if allowed. They fire on the logging device, which is the only moment intake changes.
- Day status: cleared if intake is within [clearLow, clearHigh] of the limit (default 80–105%); under / over / none otherwise.
- Forecast (7700 kcal ≈ 1 kg, fat ≈ 80% of loss): **100% on track** = planned deficit × journey days; **Current pace** = Σ(TDEE − intake) on logged days (unlogged = maintenance) + average × remaining days; plus "100% from today".
- XP: logged day +20, cleared +100 + streak×10 (max +100), protein hit +20, check-in +50, goal 25/50/75/100% = +250/500/750/1500. Level L→L+1 needs 100+50L XP.
- 1.11 smaller nutrients (`microTargets`): sugar max 13 % of the limit ÷ 4 (or plan.sgMax), sodium max 2,000 mg (or plan.naMax), saturated fat max 10 % ÷ 9, cholesterol max 300 mg, potassium min 3,510 mg. Shown only, no XP.
- Ranks (never drop): E → D (7 cleared) → C (21 + 25% goal) → B (45 + 50% + 7 streak) → A (75 + 75% + 14) → S (100 + goal + 21) → National Level (150 + goal + 30). Plus 11 titles.

- 1.15 cardio: kcal = (MET − 1) × kg × hours, rounded to 5 (on top of resting, so nothing is counted twice with the TDEE). MET values: 2024 Compendium, the lower one where there is no exact entry; walking, running and cycling use the speed when a distance is given. Active minutes: 6 MET or more count double, weekly target 150 (WHO).
- 1.15 cardio and the limit: `plan.cardioEat` (coach) → `derive().ep` = today incl. cardio (`C.withCardio`: target and TDEE rise together, so the deficit stays; protein and fat fixed, carbs rise), `derive().epBase` = a normal day (forecast, profile, journey). `dayLimit(ch,d,date)` gives the t/e stored with a day; `limitOps()` (data.js) corrects a day's stored t/e when cardio is added, edited or deleted.

## 5b. Strength ranks (strength.js, 1.11)
- e1RM = weight × (1 + reps ÷ 30) (Epley, reps capped at 20; warm-ups ignored). Standard for a lift = BASE ratio × reference body weight (80 kg men / 60 kg women) × (body weight ÷ reference)^(2/3) × the exercise's ratio to its base lift (bench, squat, deadlift, overhead press). Body-weight moves: load = body weight × share + extra (assistance negative).
- `scoreFrom` turns a value into 0–7 between the 5 standard points: Mortal < 1, Warrior 1–2, Knight 2–3, Hero 3–4, Legend 4–5, Demigod 5–6, Immortal 6+; each tier has III/II/I thirds. Secondary muscles get 85 %. A muscle keeps its best ever score. Overall = weighted average of the 14 groups (untrained = 0).
- XP: workout ≥ 3 sets +80 (else +20), new record +20 (max 5), muscle step up +20 (max 5), weekly goal met +100. Same journey as food XP (`journey(..., tr)`). 1.15 cardio XP per day: ≥ 10 min +20, ≥ 20 min +40. Cardio never gives strength ranks; a cardio-only session counts for the weekly goal only when it is a plan day (`w.day`) of ≥ 10 min.
- Calibration is a guide for gym-goers, not a competition standard; change BASE/ratios only with `tests/train.test.mjs`.
- 1.14: `rankable(ex)` = not a hold and not an own exercise. Holds: value = seconds (+ extra weight as tie-break), record = longest hold, `cleanWorkout` allows r ≤ 3600 for holds/own ids, plans allow targets ≤ 600 s. Assisted machines: load = body weight × f − help; `suggest` lowers the help. Own exercises: value = e1RM (weight kind), reps (reps kind) or seconds (time kind), compared only with themselves; they never touch `mus`. A workout can load before meta/train: own ids keep a stand-in definition (`pending`) until `registerCustom` runs (data.js watch + `saveCustom`).

## 6. How to update without breaking anything
1. Read this file and `CHANGELOG.md` first. Keep the data model backward compatible: add fields, never rename or remove them. Old documents must still render, so default missing fields.
2. Formulas change only in `calc.js`, with a test in `tests/calc.test.mjs`.
3. Rules change only in `firestore.rules`, with a test in `tests/rules.test.mjs`. Pytt pastes the new rules into Firebase → Firestore → Rules.
4. Run the full regression set (section 7). Nothing ships with a failing test.
5. Colours: never hard-code the accent colour. Use the CSS variables (`--acc`, `--acc-rgb`, `--alt` …) so all four themes keep working; charts read them with `cssVar()`. Status colours (`--st-cleared/over/under/limit`) and macro colours (1.5: `--m-p` protein orange #ff7a3d, `--m-c` carbs yellow #ffd84a, `--m-f` fat purple #c48cff, `--m-fb` fibre green #5ccb5f; `--m-*-ink` = light text tints for pills) are fixed across themes; legends must use the same variables as the chart they explain.
   Charts: every period goes through `chartWindow()` (views.js), which trims it to dates that can have data and writes the note shown under the chips. Never draw days before the plan started or real data after today.
   Forecast "Whole journey" (1.4) = from the start (or the first weigh-in, if the forecast was restarted) to the latest of: goal date, the two "reach goal weight" dates, today, last weigh-in. The goal date is a green dashed vertical line, the goal weight a green dashed horizontal line (`--goal`), both in the legend. "Start to goal date" chip only shows when it differs from the whole journey. Lines in legends are drawn as lines (dashed for "If 100% on track").
   Macro colours must keep four different colour names and pass `tests/design.test.mjs` (ΔE > 40 between macros, > 15 under deuteranopia/protanopia simulation, fibre vs "cleared" green > 20). The calorie chart's daily-limit line (`--st-limit`) is neutral white-grey.
   iPhone top: iOS 26/27 blur a band about 31pt below the clock in the Home Screen app, and no web code turns it off. Keep the fixed `.statusbar` strip (hit-testable, no `pointer-events:none`) and `html`/`body` background = `--bar-bg`, and start every top element with `var(--top-pad) + var(--safe-t)` (`--top-pad` is 34px when `theme-boot.js` sets `html.ios-app` = Home Screen app on iOS 26+, detected by Safari 26 features because the user agent's iOS version is frozen at 18.x; 12px otherwise). e2e section L fails if readable text enters that band.
6. Bump `version` in `config.js`, add a CHANGELOG entry, push to `main` (auto-deploys; the workflow stamps the commit id into the service-worker cache name and `CONFIG.build`, so phones update on next open).

## 6a. Navigation and UI rules (1.5)
- Client tabs: Status (`#home`) · Food (`#food`; Food guide `#guide` lives under it) · Progress (`#progress`) · Coach (`#chat` and `#notes`, switched by the `.subnav` in the header) · Profile (`#me`; Hunter rank `#rank` and Appearance `#look` live under it). `clientNav()` maps sub-screens to their tab. No icon-only navigation in headers.
- Back buttons on sub-screens (`#rank`, `#guide`) return to where the screen was opened from (`S.ui.rankFrom`, `S.ui.guideFrom`, `S.ui.lookFrom`).
- Coach client tabs: 7 equal columns with icons (`.tabs`: Overview, Food, Train, Progress, Chat, Notes, Plan), all visible at 360px (Thai uses a smaller font).
- 1.11: client tabs Status · Food · Train (`#train`, logger `#workout`) · Progress · Coach · Profile. The workout in progress lives in localStorage `pt-wk-live-<signed-in uid>-<client uid>` (never shown to another account). `body.has-rest` reserves room for the rest timer.
- 1.13: **no plan or rank pictures** (Pytt: any picture there looks worse than none). Hunter ranks show the rank emblem (`rankBadge`), strength tiers their badges (`tierBadge`). Don't add pictures back without asking him. Never use internet fan art; never draw art in code.
- 1.13 bottom bar: `nav(items, active, prime, primeLive)`; every icon sits in `.ic` (32px box) so labels line up; the prime tab (clients: Train) is a capsule, filled when on it, breathing (`.live`) while a workout is open elsewhere.
- 1.12 rank colours (one ladder for Hunter ranks and strength tiers): E/Mortal wood #a87552, D/Warrior bronze #e08a3c, C/Knight silver #cdd6e3, B/Hero gold #f2c335, A/Legend platinum #3fd1c0, S/Demigod diamond #4d8dff, N/Immortal champion red #ff3b4f.
- 1.12: workout set boxes (`data-in="wk-set"`) are NOT restored from the old screen on re-render (the live workout is the truth), so button changes (Too easy, carry-over, warm-ups) always show. Chat header: when the top bar has a Chat|Notes switch it wraps to its own row so the coach's name is never cut. Female body map hair is its own dark `.hair` layer.
- Card titles: `.win-h .tag` is a plain title with a coloured bar (no boxed glow). Status marks are rings (`.quest .ck`), never checkbox-looking. On/off settings use `.toggle` switches. Chart period chips stay on one row (`.ranges`). Long history lists show 3 with "Show all".
- The `+` button adds `body.has-fab`, which reserves space so it never covers the last card. Sticky bars (`.savebar`) are solid.
- **Scroll positions (1.7):** `render()` replaces the whole screen, so `saveScroll()`/`restoreScroll()` (app.js) remember every element the user scrolled (captured `scroll` events) and the page position, and put them back when the route is the same. The selected option (`.on`, `aria-selected`) is then nudged into view if it's off-screen. Works for any scroll row without extra code; don't add per-row fixes.
- Food guide (1.7): Essentials = numbered 3×2 tile grid (`.gmain .gtile`), Good to know = swipe row of small cards (`.gextra .gx`, 1.9: icon, one-line reason to open from `HOOK`, reading time from `readMins()`, ✓ Read), quieter than the numbered Essentials. Goal card (`.ggoal`) opens on `goalOf(profile)`; `S.ui.guideGoal` holds a switch. Topics opened are remembered on the device (`pt-guide-read`). The Food log card (`guideNudge`, views.js) picks: protein gap ≥ 20 g → fibre gap ≥ 8 g → near/over the limit (not when gaining) → tip of the day.

- **1.15 Train tabs:** Workout (rank + body map, Today card with day buttons, this week) · Ranks · History (records, cardio bests, totals, workouts) · Plan (plan, training days, A/B switch, units, library). Keep Workout to today only; new things go in the other tabs. Pytt found the old single page overwhelming.
- **1.15 plans are simple by default.** Never bring A/B or 1/2 day names back as a default. `tidyPlan()` (data.js) simplifies old unedited plans on load and writes it once.
- **1.15 sheets:** `.hd` (title + X) never scrolls; put the main button in `<div class="sfoot">` beside (not inside) `.stack` and it stays at the bottom. `sheet({guard})` = async check before closing (unsaved changes).
- **1.15 colours:** `--mute`/`--dim` ≥ 4.5:1 on page, panel and sheet, text on `--btn`/`--me` gradients ≥ 4.5:1, in every theme (`tests/design.test.mjs`). Red badges mean someone is waiting; new looks use `.badge.dot` / `.badge.new`. Body map = tinted fill + outline (Pytt found solid rank colours too bright).
- **1.15 touch areas:** at least 36–40 px; small text buttons get an invisible `::after` area. Icons inside text buttons are sized by `.link svg` (an unsized SVG fills its parent: the "giant plus").
- **1.15 Guide** (was Food guide; route still `#guide`): Myth buster at `#guide/myths`, guesses on the device (`pt-myths`). Every claim needs a source or a plain fact behind it; some claims must be true.

## 6d. Languages: English / Thai (1.10)
- **English text in the code is the key.** Write every user-facing string as `t('English', { vars })` (placeholders `{n}`; values that come from users must already be `esc()`aped when the string goes into HTML). Plurals: `tn(n, '{n} day', '{n} days')`. Strings defined in a list and shown later: wrap with `N_('…')` so the test finds them, and show with `t(x)`. Catalogue values stored in data/modules (rank names, titles, activity, look names, guide lines, weekdays…) are shown with `t(value)`.
- **Add the Thai** to `app/js/lang/th.js` (guide lines: `lang/th-guide.js`). `tests/i18n.test.mjs` fails if any line is missing or stale, if `{placeholders}`/HTML tags differ, if a "Thai" line has no Thai letters, or if a built-in food lacks a Thai name in `foods-th.js`. Missing lines fall back to English at run time, never to blank.
- **Never shadow `t`.** Don't name a local variable `t` in a file that imports it (1.10 renamed them: a shadowed `t` broke chart readouts during testing).
- **Data stays as typed.** Plans keep English preset labels (`Weight`…); `mLabel()`/`mUnit()` translate presets only, custom names show as the coach typed them. Logged food names are stored as picked; `localName()` shows a built-in English name in Thai when Thai is on. Demo data is English.
- **Where the choice lives:** `localStorage pt-lang` on the device (read by `theme-boot.js` to set `<html lang>` before first paint; default = phone language), and `lang` on the person's push doc (`syncLang()` in views.js writes it; a device with no choice yet adopts it). The notifier sends `n.th` (title/body) when `lang === 'th'` (notifier/plan.mjs builds both).
- **Thai typography:** body Thai glyphs come from IBM Plex Sans Thai Looped (unicode-range Thai only, so English never loads it); headings keep Chakra Petch (has Thai). CSS rules under `html:lang(th)` remove wide letter-spacing and add line height; English screens are untouched (pixel-compare English after any change).
- **Wording (Thai):** everyday words a beginner understands; game words as Thai gamers say them (เควสต์, แรงก์, เลเวล, ฉายา, ลุค); client = ลูกเทรน; units kcal/g/kg as on Thai labels; no ครับ/ค่ะ in UI text (messages written as Pytt, e.g. the reminder and invite, use ครับ). Thai has no spaces between words: keep a space around Latin names placed next to Thai.

## 6c. Appearance rewards (1.6)
- Item id = `part:value` (e.g. `ring:segments`). Requirements: `{lv}`, `{rank}` or `{title}`; none = free. `isUnlocked` = coach, or already in `got`, or requirement met now. **Never remove an id** from the catalogue (it would vanish from people's collections); retire looks by leaving them in.
- `afterClientRender` adds newly earned ids to `got` (saved with `D.saveLook`). First time with ≥3 ids → one "Reward" message; otherwise a toast. Unseen ids → Profile tab badge (`pt-look-seen-<uid>` on the device).
- `equipped()` falls back to the default for unknown or locked values, so bad saved data can only ever show the default look. `cleanLook()` always writes every part.
- Rules for new looks: (1) never change numbers, macro colours or warning colours; amber/red gauge states must win over ring styles; (2) theme accents stay blue/violet/pink (unit test); (3) every look needs its CSS and a thumbnail (unit test checks); (4) effects respect Reduce motion; (5) add new theme ids to theme.js, theme-boot.js and styles.css.
- Try-on: `S.ui.tryOn` (look screen only; cleared on leaving), theme try-on uses `applyTheme(id,{save:false})`.
- Coach look lives on the coach's device (`pt-look-coach`, theme via `setCoachTheme`).
- Ornate frames (dragon, blade, vine, thorn, knot, crest, royal): ornaments are `::before` backgrounds on `.view .win`, placed OUTSIDE the card (inset −Ypx −Xpx, see the generated CSS block) with extra `.view` gap; `.warn`/`.danger` cards get none. Rule: an ornament may reach at most ~6 px inside a card (content starts 16 px in). Vine is relief × theme colour (`background-blend-mode: multiply` + mask). Art backgrounds (circle, citadel, wyrm, runes) are a fixed `body::before` mask tinted with the theme (body becomes `position:relative; z-index:0`).
- Art (1.8) is NEVER drawn in code: it comes from artist drawings (openclipart CC0) finished by `tools/looks-render.mjs` (metal relief filters; mirrored copies are mirrored BEFORE lighting so all are lit from top-left). Pieces of one frame share a box size and the card-corner anchor; CSS uses the same numbers. Rings: `.rdeco` image overlay (`RDECO` in views.js); the ouroboros (`ring-wyrm`) sits BEHIND the bar at inset −10% so its body (radius 73–103 of 120) is the track. Emblems: `<image href="img/looks/em-<shape>.webp">` behind a dark medallion (`EMBLEM_ART` in ui.js). Effects (1.9.1): Sparks = `fx-spark.webp` glint sprite (filled outline + glow, `glint` filter) as each `<i>`'s background; Rune ring = `fx-ring.webp` mask on `::before`; Shockwave = rings + `fx-bolt.webp` masks on the `<i>`s. Any new file → add to SHELL (unit test checks), keep each under 160 KB and all under 1.6 MB.

## 6b. Speed and updates (1.4)
- The app opens from the copy stored by `sw.js` (no network wait). Measured: signed-out cold open with 150 ms latency per request 1.5 s → 0.27 s; with 600 ms (weak gym signal) 4.0 s → 0.3 s. Also works with no internet.
- **Every new file in `app/` must be added to `SHELL` in `sw.js`.** e2e section P fails if a file is missing from SHELL or SHELL lists a file that doesn't exist (a wrong entry would block every update, because install is all-or-nothing on purpose).
- Update flow: deploy → new `sw.js` (new cache name) → phone downloads the full new version in the background → `controllerchange` → app compares `CONFIG.build` with the new `js/config.js`; if different it reloads right away when opened <15 s ago and nothing is being typed, otherwise when the app next goes to the background. Home Screen apps resumed from the background also check for updates (at most every 10 min).
- Firebase Auth is created with `initializeAuth` (same persistence as `getAuth`, so nobody is signed out) without the popup/redirect resolver: `getAuth` loaded Google's sign-in iframe (apis.google.com + firebaseapp.com) on every phone start. CSP: `frame-src 'none'`, no Google Fonts or apis.google.com.
- Fonts are self-hosted (Google Fonts was render-blocking and sent visitors' IPs to Google).

## 7. Regression checklist (all automated)
```
node --test tests/calc.test.mjs tests/notifier.test.mjs tests/design.test.mjs tests/looks.test.mjs tests/i18n.test.mjs tests/train.test.mjs   # formulas, notifier (+Thai), food list, Food guide (+goals, satiety), macro-colour distances, Appearance catalogue + art files, every line translated + Thai food search
npx firebase emulators:start --only firestore,auth   # then:
node tests/rules.test.mjs                            # 121 security rules
cd app && python3 -m http.server 5173                # then:
node tests/e2e-demo.mjs                              # 375 phone-size UI scenarios + 360px overflow + iPhone-app top-blur (L), fibre (M), Food guide (N), forecast periods (O), offline/updates/SHELL completeness (P), navigation/polish (Q), Appearance rewards (R), 1.7 scroll keeping / guide rows + goals / fantasy looks (S), English/Thai on every screen (T)
node tests/e2e-train.mjs                             # 237 training scenarios (section L = 1.15 tabs, day buttons, cardio, coach cardio choice, plan editor, old A/B plans, Myth buster; 1.13 Train page + 1.14 section K: search, new lifts, holds + Time it, assisted machines, own exercises incl. coach, HTML in names, Thai) incl. Thai at 360px; takes ~10 min, use a long timeout
node tests/e2e-firebase.mjs                          # 73 real-backend scenarios incl. privacy probes, deletion, chat edits/reactions, estimates, fibre, saved looks, Thai, training + pictures
```

### Wording rules (keep the app clear for beginners)
- Plain words first, jargon in brackets: "Daily burn (TDEE)", "Resting burn (BMR)".
- Forecasts say the condition: "If 100% on track", "At your current pace". Use "Goal date", never "destination".
- Every number has a unit (kcal, kg, g). Every status says what it means ("Overdue by 2 days", "Ate too little (under 80% of limit)").
- A quest or rule must show its real condition (e.g. the clearing range, not just the limit).

### Security checklist (every update, alongside the tests)
1. `tests/rules.test.mjs` passes, including every "CANNOT" privacy case. Add a case for any new collection.
2. New collections are added to the rules allow-list with size or type limits. Nothing is open by default.
3. Every user-provided value is rendered via `esc()`/`textContent`. Audit with
   `grep -nE '\$\{[^}]*(name|text|title|body|label|unit|email)' app/js/*.js | grep -v esc(`.
4. No inline `<script>`/`onclick=`. The CSP is not loosened without a written reason here.
5. e2e suites fail on ANY console error (incl. permission-denied and CSP violations). Keep it that way.
6. External code stays pinned (Firebase SDK 12.19.0 from gstatic). Upgrade deliberately and re-test.
7. No credentials, tokens or private data in the repo or in project docs.

## 8. Known limits and ideas for later
- Push while the app is fully closed comes from the free GitHub Actions notifier (every ~5–15 min). Pytt declined Blaze (Cloud Functions), so instant server push is not available. Calorie alerts are instant (they fire on the logging phone).
- iPhone notifications need iOS 16.4+ and the app added to the Home Screen.
- Food search (foods.js `searchFoods`) matches exact words first, then a spelling-tolerant skeleton (`skel`: kh→k, g→k, oo→u, pad/phat, kaprao/kra pao…) and a few synonyms (`SAME`: prawn→shrimp…), so Thai dishes are found however they are spelled. Typed in Thai script (1.10), it matches the Thai names in `foods-th.js` via `thKey` (spaces and tone marks ignored, กระเพรา→กะเพรา).
- Food guide content is static (guide.js), the same for every client. Sources are listed at the bottom of the guide. Not medical advice; it tells people with conditions to follow their doctor.
- Art credits: `app/img/badges/CREDITS.txt` (openclipart CC0) for the tier badges. Body map: react-native-body-highlighter (MIT, © 2022 ELABBASSI Hicham), credited in bodymap.js and the Train tab's "How ranks work".
- Art credits (1.8): openclipart.org artists (public domain, CC0) + Noto Sans Runic (OFL). Keep the credit line on the Appearance screen and `app/img/looks/CREDITS.txt` (not required by CC0, but right).
- Ideas: barcode scan (Open Food Facts), weekly coach report, leaderboard with client opt-in, typing indicator in chat, coach-editable guide notes, macro/fibre history chart.

// ============================================================================
// exercises.js — the gym exercise library (1.11). Pure data, no imports, so it
// is unit-tested in Node (tests/train.test.mjs).
//
// Every exercise lists the muscles it trains (p = primary, s = secondary) and how
// strong is strong for it, as a share of one of four base lifts (strength.js):
//   std: ['bench' | 'squat' | 'deadlift' | 'ohp', ratio]   ratio may be {m, f} when men and women differ
//   bw:  bodyweight move: f = share of body weight lifted, reps = reps at body weight
//        for the five standards (Warrior … Demigod start), {m:[…], f:[…]}
//   ph:  true = the weight is ONE dumbbell (or one cable handle), not the total
// Ratios were set from the base lifts' typical strength relationships (see
// docs/ARCHITECTURE.md 5b) and are deliberately simple; machines vary between gyms.
// English text here is the translation key (Thai in lang/th.js).
// ============================================================================

/** Muscle groups that get a rank. w = weight in the overall strength rank (big muscles count more). */
export const GROUPS = [
  { id: 'chest', name: 'Chest', desc: 'Pecs', w: 1 },
  { id: 'shoulders', name: 'Shoulders', desc: 'Delts (front, side, rear)', w: 1 },
  { id: 'back', name: 'Back', desc: 'Lats and mid-back', w: 1 },
  { id: 'traps', name: 'Traps', desc: 'Upper back and neck', w: 0.5 },
  { id: 'lowback', name: 'Lower back', desc: 'Spinal erectors', w: 0.6 },
  { id: 'biceps', name: 'Biceps', desc: 'Front of the upper arm', w: 0.6 },
  { id: 'triceps', name: 'Triceps', desc: 'Back of the upper arm', w: 0.6 },
  { id: 'forearms', name: 'Forearms', desc: 'Grip', w: 0.4 },
  { id: 'abs', name: 'Abs', desc: 'Abs and obliques', w: 0.6 },
  { id: 'glutes', name: 'Glutes', desc: 'Buttocks', w: 1 },
  { id: 'quads', name: 'Quads', desc: 'Front of the thighs', w: 1 },
  { id: 'hams', name: 'Hamstrings', desc: 'Back of the thighs', w: 1 },
  { id: 'calves', name: 'Calves', desc: 'Lower legs', w: 0.5 },
  { id: 'adductors', name: 'Inner thighs', desc: 'Adductors', w: 0.4 },
];

export const EQUIP = [
  { id: 'barbell', name: 'Barbell' }, { id: 'dumbbell', name: 'Dumbbell' }, { id: 'machine', name: 'Machine' },
  { id: 'cable', name: 'Cable' }, { id: 'bodyweight', name: 'Body weight' },
];

const E = (id, name, eq, p, s, how, o = {}) => ({ id, name, eq, p, s, how, ...o });
export const EXERCISES = [
  // ---- chest ----
  E('bench', 'Bench press (barbell)', 'barbell', ['chest'], ['triceps', 'shoulders'], ['Feet flat, shoulder blades squeezed together and down.', 'Lower the bar to mid-chest, elbows about 45° from your body.', 'Press up and slightly back. Use a spotter or safety bars when it gets heavy.'], { std: ['bench', 1], big: true }),
  E('incbench', 'Incline bench press (barbell)', 'barbell', ['chest'], ['shoulders', 'triceps'], ['Bench at 30–45°.', 'Lower the bar to the upper chest.', 'Press straight up over your shoulders.'], { std: ['bench', 0.82], big: true }),
  E('dbbench', 'Dumbbell bench press', 'dumbbell', ['chest'], ['triceps', 'shoulders'], ['Kick the dumbbells up from your knees as you lie back.', 'Lower until you feel a stretch in the chest.', 'Press up, bringing the dumbbells slightly together.'], { std: ['bench', 0.38], ph: true }),
  E('incdb', 'Incline dumbbell press', 'dumbbell', ['chest'], ['shoulders', 'triceps'], ['Bench at 30–45°.', 'Lower the dumbbells beside the upper chest.', 'Press up without banging them together.'], { std: ['bench', 0.33], ph: true }),
  E('chestpress', 'Chest press machine', 'machine', ['chest'], ['triceps', 'shoulders'], ['Handles at mid-chest height.', 'Push out without locking your elbows hard.', 'Come back slowly until you feel the chest stretch.'], { std: ['bench', 0.85] }),
  E('pecdeck', 'Pec deck (machine fly)', 'machine', ['chest'], [], ['Elbows slightly bent and fixed.', 'Squeeze the handles together in front of you.', 'Open slowly until the chest stretches.'], { std: ['bench', 0.7] }),
  E('cablefly', 'Cable fly', 'cable', ['chest'], ['shoulders'], ['Step forward from the cables, slight bend in the elbows.', 'Hug the handles together in front of your chest.', 'Weight shown is one side.'], { std: ['bench', 0.25], ph: true }),
  E('dips', 'Dips', 'bodyweight', ['triceps', 'chest'], ['shoulders'], ['Lean slightly forward for more chest, stay upright for more triceps.', 'Lower until your upper arms are about level with the bars.', 'Use the assisted machine if you can\'t do 5: enter the help as a minus weight.'], { bw: { f: 0.95, reps: { m: [2, 8, 15, 24, 33], f: [1, 3, 7, 13, 20] } } }),
  E('pushup', 'Push-up', 'bodyweight', ['chest'], ['triceps', 'shoulders'], ['Hands a little wider than shoulders, body in one straight line.', 'Lower your chest to a fist above the floor.', 'Too hard? Put your hands on a bench.'], { bw: { f: 0.64, reps: { m: [5, 15, 28, 42, 60], f: [1, 6, 14, 25, 38] } } }),
  // ---- shoulders ----
  E('ohp', 'Overhead press (barbell)', 'barbell', ['shoulders'], ['triceps', 'traps'], ['Stand tall, squeeze glutes and abs.', 'Press the bar straight up past your face, then move your head forward under it.', 'Lower to your upper chest.'], { std: ['ohp', 1], big: true }),
  E('dbpress', 'Seated dumbbell shoulder press', 'dumbbell', ['shoulders'], ['triceps'], ['Back against an upright bench.', 'Start with the dumbbells at ear height.', 'Press up until your arms are almost straight.'], { std: ['ohp', 0.45], ph: true }),
  E('shpress', 'Shoulder press machine', 'machine', ['shoulders'], ['triceps'], ['Seat so the handles start at shoulder height.', 'Press up without arching your back.', 'Lower under control.'], { std: ['ohp', 0.9] }),
  E('latraise', 'Lateral raise (dumbbell)', 'dumbbell', ['shoulders'], [], ['Slight bend in the elbows, lean a little forward.', 'Raise out to the sides until your arms are level with your shoulders.', 'Lower slowly; light weight and clean reps win here.'], { std: ['ohp', 0.27], ph: true, iso: true }),
  E('cablelat', 'Cable lateral raise', 'cable', ['shoulders'], [], ['Cable at the lowest setting, handle in the far hand.', 'Raise out to the side to shoulder height.', 'Weight shown is one side.'], { std: ['ohp', 0.2], ph: true, iso: true }),
  E('reardelt', 'Rear delt fly (machine)', 'machine', ['shoulders'], ['traps'], ['Face the pad of the pec deck, handles at shoulder height.', 'Push the handles back and out with straight-ish arms.', 'Squeeze the backs of your shoulders.'], { std: ['ohp', 0.85], iso: true }),
  E('facepull', 'Face pull (cable)', 'cable', ['shoulders'], ['traps', 'back'], ['Rope at face height.', 'Pull towards your forehead, elbows high and out.', 'Finish with your hands beside your ears.'], { std: ['ohp', 0.65], iso: true }),
  // ---- back ----
  E('pullup', 'Pull-up', 'bodyweight', ['back'], ['biceps', 'forearms'], ['Hands a little wider than shoulders, palms away.', 'Pull your chest towards the bar, then lower all the way.', 'Assisted machine: enter the help as a minus weight (e.g. −20 kg).'], { bw: { f: 1, reps: { m: [2, 6, 11, 17, 24], f: [1, 3, 6, 11, 16] } }, big: true }),
  E('chinup', 'Chin-up', 'bodyweight', ['back', 'biceps'], ['forearms'], ['Hands shoulder-width, palms towards you.', 'Pull until your chin is over the bar.', 'Lower all the way each rep.'], { bw: { f: 1, reps: { m: [3, 7, 12, 18, 25], f: [1, 3, 7, 12, 17] } } }),
  E('pulldown', 'Lat pulldown', 'cable', ['back'], ['biceps'], ['Thighs under the pads, hands a little wider than shoulders.', 'Pull the bar to your upper chest, chest up.', 'Let it rise until your arms are straight.'], { std: ['bench', 0.85] }),
  E('bbrow', 'Barbell row', 'barbell', ['back'], ['biceps', 'lowback', 'traps'], ['Hinge forward to about 45°, back flat.', 'Pull the bar to your lower ribs.', 'Lower with control; don\'t swing.'], { std: ['bench', 0.8], big: true }),
  E('dbrow', 'One-arm dumbbell row', 'dumbbell', ['back'], ['biceps'], ['One knee and hand on a bench.', 'Pull the dumbbell to your hip.', 'Lower until your arm is straight.'], { std: ['bench', 0.42], ph: true }),
  E('cablerow', 'Seated cable row', 'cable', ['back'], ['biceps', 'traps'], ['Sit tall, slight bend in the knees.', 'Pull the handle to your belly, shoulders back.', 'Let your shoulders reach forward on the way back.'], { std: ['bench', 0.85] }),
  E('mrow', 'Machine row', 'machine', ['back'], ['biceps', 'traps'], ['Chest against the pad.', 'Pull the handles back, squeezing your shoulder blades.', 'Return slowly.'], { std: ['bench', 0.85] }),
  // ---- traps ----
  E('shrug', 'Barbell shrug', 'barbell', ['traps'], ['forearms'], ['Hold the bar at your thighs.', 'Lift your shoulders straight up towards your ears.', 'Pause, then lower. Don\'t roll them.'], { std: ['deadlift', 0.8], iso: true }),
  E('dbshrug', 'Dumbbell shrug', 'dumbbell', ['traps'], ['forearms'], ['Dumbbells at your sides.', 'Shoulders straight up, pause.', 'Lower slowly.'], { std: ['deadlift', 0.25], ph: true, iso: true }),
  // ---- lower back / hinge ----
  E('deadlift', 'Deadlift (barbell)', 'barbell', ['glutes', 'hams', 'lowback'], ['back', 'traps', 'forearms', 'quads'], ['Bar over mid-foot, shins close to the bar.', 'Flat back, chest up, push the floor away.', 'Stand tall, then lower the bar along your legs.'], { std: ['deadlift', 1], big: true, lower: true }),
  E('sumo', 'Sumo deadlift', 'barbell', ['glutes', 'adductors', 'quads'], ['hams', 'lowback', 'traps', 'forearms'], ['Feet wide, toes turned out, hands inside your knees.', 'Push your knees out over your toes and keep your chest up.', 'Push the floor apart to stand; hips and chest rise together.'], { std: ['deadlift', 1], big: true, lower: true }),
  E('rdl', 'Romanian deadlift', 'barbell', ['hams', 'glutes'], ['lowback', 'forearms'], ['Knees slightly bent and fixed.', 'Push your hips back, bar close to your legs, until the hamstrings stretch.', 'Drive the hips forward to stand.'], { std: ['deadlift', 0.72], lower: true }),
  E('backext', 'Back extension', 'bodyweight', ['lowback'], ['glutes', 'hams'], ['Pad just below your hip bones.', 'Lower with a flat back, then rise until your body is straight.', 'Hold a plate to add weight.'], { bw: { f: 0.5, reps: { m: [5, 12, 20, 30, 40], f: [4, 10, 18, 26, 36] } } }),
  // ---- legs ----
  E('squat', 'Back squat (barbell)', 'barbell', ['quads', 'glutes'], ['adductors', 'lowback'], ['Bar on your upper back, feet shoulder-width.', 'Sit down between your heels, knees follow your toes.', 'Go as deep as you can keep a flat back, then stand. Use safety bars.'], { std: ['squat', 1], big: true, lower: true }),
  E('fsquat', 'Front squat', 'barbell', ['quads'], ['glutes', 'abs'], ['Bar on the front of your shoulders, elbows high.', 'Squat straight down, chest up.', 'Stand up through your mid-foot.'], { std: ['squat', 0.82], lower: true }),
  E('goblet', 'Goblet squat', 'dumbbell', ['quads', 'glutes'], ['abs'], ['Hold one dumbbell against your chest.', 'Squat down between your knees.', 'Great for learning the squat.'], { std: ['squat', 0.32], lower: true }),
  E('legpress', 'Leg press', 'machine', ['quads', 'glutes'], ['adductors'], ['Feet shoulder-width in the middle of the platform.', 'Lower until your knees are about 90°, lower back stays on the pad.', 'Press without locking your knees hard. Enter the plates you add (machines differ).'], { std: ['squat', 1.75], lower: true }),
  E('hack', 'Hack squat (machine)', 'machine', ['quads'], ['glutes'], ['Shoulders under the pads, feet mid-platform.', 'Lower deep and controlled.', 'Drive up through the whole foot.'], { std: ['squat', 0.9], lower: true }),
  E('bss', 'Bulgarian split squat', 'dumbbell', ['quads', 'glutes'], ['adductors'], ['Back foot on a bench, front foot far enough forward.', 'Lower straight down until the back knee nearly touches the floor.', 'Weight shown is one dumbbell. Do every set on both legs.'], { std: ['squat', 0.21], ph: true, lower: true }),
  E('lunge', 'Walking lunge', 'dumbbell', ['quads', 'glutes'], ['hams', 'adductors'], ['Long step forward, back knee towards the floor.', 'Push through the front heel into the next step.', 'Reps = steps on each leg. Weight shown is one dumbbell.'], { std: ['squat', 0.22], ph: true, lower: true }),
  E('legext', 'Leg extension', 'machine', ['quads'], [], ['Pad just above your ankles, knees in line with the pivot.', 'Straighten your legs and squeeze.', 'Lower slowly.'], { std: ['squat', 0.75], iso: true }),
  E('lycurl', 'Lying leg curl', 'machine', ['hams'], ['calves'], ['Pad just above your heels, hips pressed down.', 'Curl your heels towards your glutes.', 'Lower slowly.'], { std: ['squat', 0.45], iso: true }),
  E('securl', 'Seated leg curl', 'machine', ['hams'], [], ['Thigh pad snug, knees in line with the pivot.', 'Pull your heels down and back.', 'Return slowly.'], { std: ['squat', 0.5], iso: true }),
  E('hipthrust', 'Hip thrust (barbell)', 'barbell', ['glutes'], ['hams'], ['Upper back on a bench, bar padded over your hips.', 'Drive the hips up until your body is flat from knees to shoulders.', 'Chin tucked; squeeze your glutes at the top.'], { std: ['deadlift', { m: 0.9, f: 1.1 }], lower: true }),
  E('abduct', 'Hip abduction machine', 'machine', ['glutes'], [], ['Sit tall, pads on the outside of your knees.', 'Push your knees out wide.', 'Return slowly.'], { std: ['squat', { m: 0.65, f: 0.95 }], iso: true }),
  E('adduct', 'Hip adduction machine', 'machine', ['adductors'], [], ['Pads on the inside of your knees.', 'Squeeze your knees together.', 'Open slowly; don\'t force the stretch.'], { std: ['squat', { m: 0.65, f: 0.9 }], iso: true }),
  E('calf', 'Standing calf raise', 'machine', ['calves'], [], ['Balls of your feet on the edge.', 'Lower your heels for a full stretch, pause.', 'Rise as high as you can.'], { std: ['squat', 1], iso: true }),
  E('scalf', 'Seated calf raise', 'machine', ['calves'], [], ['Pad on your lower thighs.', 'Full stretch at the bottom, pause.', 'Rise high.'], { std: ['squat', 0.6], iso: true }),
  // ---- arms ----
  E('bbcurl', 'Barbell curl', 'barbell', ['biceps'], ['forearms'], ['Elbows stay at your sides.', 'Curl the bar up without swinging.', 'Lower all the way.'], { std: ['bench', 0.5], iso: true }),
  E('ezcurl', 'EZ-bar curl', 'barbell', ['biceps'], ['forearms'], ['Hold the angled part of the bar.', 'Elbows still, curl up.', 'Lower slowly.'], { std: ['bench', 0.47], iso: true }),
  E('dbcurl', 'Dumbbell curl', 'dumbbell', ['biceps'], ['forearms'], ['Palms forward, elbows still.', 'Curl both up or one at a time.', 'Weight shown is one dumbbell.'], { std: ['bench', 0.21], ph: true, iso: true }),
  E('hammer', 'Hammer curl', 'dumbbell', ['biceps', 'forearms'], [], ['Palms facing each other.', 'Curl up, elbows still.', 'Weight shown is one dumbbell.'], { std: ['bench', 0.23], ph: true, iso: true }),
  E('preacher', 'Preacher curl', 'machine', ['biceps'], [], ['Armpits snug on the pad.', 'Curl up, then lower until your arms are nearly straight.', 'Go light at the bottom: that is where elbows get hurt.'], { std: ['bench', 0.42], iso: true }),
  E('cablecurl', 'Cable curl', 'cable', ['biceps'], ['forearms'], ['Cable at the lowest setting.', 'Elbows still, curl up.', 'Lower slowly.'], { std: ['bench', 0.45], iso: true }),
  E('pushdown', 'Triceps pushdown (cable)', 'cable', ['triceps'], [], ['Elbows pinned to your sides.', 'Push down until your arms are straight.', 'Let it come back to about 90°.'], { std: ['bench', 0.5], iso: true }),
  E('ohext', 'Overhead triceps extension (cable)', 'cable', ['triceps'], [], ['Face away from the cable, rope behind your head.', 'Straighten your arms overhead.', 'Lower until you feel the stretch.'], { std: ['bench', 0.4], iso: true }),
  E('skull', 'Skull crusher (EZ-bar)', 'barbell', ['triceps'], [], ['Lying on a bench, arms up.', 'Bend only at the elbows to lower the bar behind your forehead.', 'Straighten your arms.'], { std: ['bench', 0.38], iso: true }),
  E('cgbench', 'Close-grip bench press', 'barbell', ['triceps', 'chest'], ['shoulders'], ['Hands about shoulder-width.', 'Elbows close to your body.', 'Lower to the lower chest and press.'], { std: ['bench', 0.85] }),
  E('wristcurl', 'Wrist curl', 'barbell', ['forearms'], [], ['Forearms on your thighs, palms up.', 'Curl the bar with your wrists only.', 'Small, slow movement.'], { std: ['bench', 0.45], iso: true }),
  // ---- abs ----
  E('cablecrunch', 'Cable crunch', 'cable', ['abs'], [], ['Kneel, rope beside your head.', 'Curl your ribs down towards your hips.', 'Your hips stay still.'], { std: ['bench', 0.7], iso: true }),
  E('crunchm', 'Ab crunch machine', 'machine', ['abs'], [], ['Feet hooked, hands on the handles.', 'Crunch down, ribs to hips.', 'Return slowly.'], { std: ['bench', 0.7], iso: true }),
  E('legraise', 'Hanging leg raise', 'bodyweight', ['abs'], ['forearms'], ['Hang from the bar, no swinging.', 'Raise your legs (or knees, to start) to hip height or higher.', 'Lower slowly.'], { bw: { f: 0.35, reps: { m: [2, 6, 12, 18, 25], f: [1, 4, 9, 14, 20] } } }),
  E('abwheel', 'Ab wheel rollout', 'bodyweight', ['abs'], ['shoulders'], ['Start on your knees.', 'Roll out with a flat back as far as you can control.', 'Pull back with your abs, not your hips.'], { bw: { f: 0.3, reps: { m: [3, 8, 14, 20, 30], f: [2, 5, 10, 16, 24] } } }),
];

// null prototype: a stored id like "constructor" or "__proto__" is simply unknown, never a built-in object
export const EX = Object.assign(Object.create(null), Object.fromEntries(EXERCISES.map((e) => [e.id, e])));
export const exById = (id) => EX[id] || null;
export const groupById = (id) => GROUPS.find((g) => g.id === id) || null;

/** Weight steps for "add weight next time" (kg). Lower body barbell moves take bigger jumps. */
export function stepKg(ex) {
  if (!ex) return 2.5;
  if (ex.bw) return 2.5;
  if (ex.eq === 'dumbbell') return 2;
  if (ex.eq === 'machine' || ex.eq === 'cable') return ex.lower ? 10 : 5;
  return ex.lower ? 5 : 2.5;
}
/** Rest between sets (seconds). quick = a 20–30 minute plan: shorter rests. */
export const restFor = (ex, level, quick = false) => (quick ? (!ex ? 60 : ex.iso ? 45 : ex.big ? 90 : 60) : !ex ? 90 : ex.iso ? 75 : ex.big ? (level === 'exp' ? 180 : 150) : 120);
/** 1.12 guided logger: the + / − step for the weight (kg, or lb). Smaller than the progression step. */
export const nudgeStep = (ex, unit = 'kg') => (unit === 'lb' ? (ex && ex.eq === 'dumbbell' ? 2.5 : 5) : !ex || ex.bw ? 2.5 : ex.eq === 'dumbbell' ? 1 : 2.5);

/** Search by name (English and Thai), optionally only one muscle group or equipment. */
export function searchExercises(q, { group = '', eq = '', th = null } = {}) {
  const s = String(q || '').trim().toLowerCase();
  return EXERCISES.filter((e) => (!group || e.p.includes(group) || e.s.includes(group)) && (!eq || e.eq === eq)
    && (!s || e.name.toLowerCase().includes(s) || e.id.includes(s) || (th && th(e.name).toLowerCase().includes(s))))
    .sort((a, b) => (group ? (b.p.includes(group) ? 1 : 0) - (a.p.includes(group) ? 1 : 0) : 0));
}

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
  { id: 'back', name: 'Back', desc: 'Lats, upper and mid back', w: 1 },
  { id: 'traps', name: 'Traps', desc: 'From the neck to the shoulders', w: 0.5 },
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

/**
 * 1.17: the parts of each group that can be trained separately (body map + Ranks). A group's rank is the best of
 * its parts, exactly as before 1.17, so nobody's group or overall rank changed when the parts were added.
 */
export const PARTS = [
  { id: 'uchest', g: 'chest', name: 'Upper chest', desc: 'Below the collarbone' },
  { id: 'mchest', g: 'chest', name: 'Mid chest', desc: 'The middle of the chest' },
  { id: 'lchest', g: 'chest', name: 'Lower chest', desc: 'The bottom line of the chest' },
  { id: 'fdelt', g: 'shoulders', name: 'Front delts', desc: 'Front of the shoulder' },
  { id: 'sdelt', g: 'shoulders', name: 'Side delts', desc: 'Side of the shoulder: makes you look wider' },
  { id: 'rdelt', g: 'shoulders', name: 'Rear delts', desc: 'Back of the shoulder: good for posture' },
  { id: 'lats', g: 'back', name: 'Lats', desc: 'The wide muscle down the sides of your back' },
  { id: 'upback', g: 'back', name: 'Upper back', desc: 'Around and between the shoulder blades' },
  { id: 'midback', g: 'back', name: 'Mid back', desc: 'Below the shoulder blades, next to the spine' },
  { id: 'utrap', g: 'traps', name: 'Upper traps', desc: 'From the neck to the shoulders' },
  { id: 'lowback', g: 'lowback', name: 'Lower back', desc: 'Spinal erectors' },
  { id: 'bilong', g: 'biceps', name: 'Outer biceps', desc: 'Long head: gives the peak' },
  { id: 'bishort', g: 'biceps', name: 'Inner biceps', desc: 'Short head: gives the width' },
  { id: 'trilong', g: 'triceps', name: 'Triceps long head', desc: 'The biggest part, on the inside of the arm' },
  { id: 'trilat', g: 'triceps', name: 'Triceps outer head', desc: 'The horseshoe shape on the outside' },
  { id: 'fflex', g: 'forearms', name: 'Inner forearms', desc: 'Closes your hand: grip' },
  { id: 'fext', g: 'forearms', name: 'Outer forearms', desc: 'Lifts the back of your hand' },
  { id: 'uabs', g: 'abs', name: 'Upper abs', desc: 'Between the ribs and the belly button' },
  { id: 'labs', g: 'abs', name: 'Lower abs', desc: 'Below the belly button' },
  { id: 'obl', g: 'abs', name: 'Obliques', desc: 'The sides of the waist' },
  { id: 'gmax', g: 'glutes', name: 'Main glutes', desc: 'The big muscle of the buttocks' },
  { id: 'gmed', g: 'glutes', name: 'Side glutes', desc: 'The upper outside of the hips' },
  { id: 'rectus', g: 'quads', name: 'Middle quads', desc: 'The long muscle down the front of the thigh' },
  { id: 'vasti', g: 'quads', name: 'Outer and inner quads', desc: 'The outer sweep and the teardrop above the knee' },
  { id: 'uham', g: 'hams', name: 'Upper hamstrings', desc: 'Near the hips: trained by hinging' },
  { id: 'lham', g: 'hams', name: 'Lower hamstrings', desc: 'Near the knees: trained by leg curls' },
  { id: 'gastroc', g: 'calves', name: 'Upper calves', desc: 'The round part: trained with straight legs' },
  { id: 'soleus', g: 'calves', name: 'Lower calves', desc: 'The deep part: trained with bent knees' },
  { id: 'adductors', g: 'adductors', name: 'Inner thighs', desc: 'Adductors' },
];
export const partById = (id) => PARTS.find((p) => p.id === id) || null;
export const partsOf = (g) => PARTS.filter((p) => p.g === g);

export const EQUIP = [
  { id: 'barbell', name: 'Barbell' }, { id: 'dumbbell', name: 'Dumbbell' }, { id: 'machine', name: 'Machine' },
  { id: 'cable', name: 'Cable' }, { id: 'bodyweight', name: 'Body weight' },
  // 1.14
  { id: 'smith', name: 'Smith machine' }, { id: 'kettlebell', name: 'Kettlebell' }, { id: 'trapbar', name: 'Trap bar' },
];
/** 1.14: equipment a client can pick for their own exercise (the library's list + "Other"). */
export const CUSTOM_EQUIP = [...EQUIP.map((e) => e.id), 'other'];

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
  // ---- 1.14: chest ----
  E('smbench', 'Smith machine bench press', 'smith', ['chest'], ['triceps', 'shoulders'], ['Lie with the bar over your mid-chest and unhook it with a twist of your wrists.', 'Lower it to your chest, elbows about 45° from your body.', 'Press up, then twist the bar back onto the hooks.'], { std: ['bench', 0.95] }),
  E('sminc', 'Smith machine incline press', 'smith', ['chest'], ['shoulders', 'triceps'], ['Set the bench to 30–45° so the bar lands on your upper chest.', 'Lower under control, elbows slightly tucked.', 'Press up without shrugging your shoulders.'], { std: ['bench', 0.8] }),
  E('decbench', 'Decline bench press (barbell)', 'barbell', ['chest'], ['triceps', 'shoulders'], ['Hook your legs in and lie back with the bar over your lower chest.', 'Lower the bar to your lower chest under control.', 'Press back up. Ask for a spotter when it gets heavy.'], { std: ['bench', 1] }),
  E('dbfly', 'Dumbbell fly', 'dumbbell', ['chest'], ['shoulders'], ['Lie on a flat bench, dumbbells above your chest, elbows slightly bent.', 'Open your arms wide in an arc until you feel a stretch in your chest.', 'Bring them back together as if hugging a tree.'], { std: ['bench', 0.17], ph: true, iso: true }),
  E('incmach', 'Incline chest press machine', 'machine', ['chest'], ['shoulders', 'triceps'], ['Set the seat so the handles start at upper-chest height.', 'Press forward and up without shrugging.', 'Return slowly until you feel a stretch.'], { std: ['bench', 0.75] }),
  // ---- 1.14: shoulders ----
  E('smohp', 'Smith machine shoulder press', 'smith', ['shoulders'], ['triceps'], ['Sit on a bench with back support, the bar just in front of your face.', 'Press up until your arms are straight.', 'Lower to chin height under control.'], { std: ['ohp', 1] }),
  E('arnold', 'Arnold press', 'dumbbell', ['shoulders'], ['triceps'], ['Start with the dumbbells at chin height, palms facing you.', 'Turn your palms forward as you press up.', 'Reverse the turn on the way down.'], { std: ['ohp', 0.38], ph: true }),
  E('frontraise', 'Front raise (dumbbell)', 'dumbbell', ['shoulders'], [], ['Stand tall, dumbbells in front of your thighs.', 'Raise them in front of you to shoulder height, arms almost straight.', 'Lower slowly. Don\'t swing.'], { std: ['ohp', 0.26], ph: true, iso: true }),
  E('uprow', 'Upright row (cable)', 'cable', ['shoulders', 'traps'], [], ['Hold the bar with your hands about shoulder-width apart.', 'Pull it up along your body, elbows leading, to chest height.', 'Stop if your shoulders pinch. Lower slowly.'], { std: ['ohp', 0.7] }),
  E('mlatraise', 'Lateral raise machine', 'machine', ['shoulders'], [], ['Sit with the pads against the outside of your upper arms.', 'Raise your arms out to shoulder height.', 'Lower slowly.'], { std: ['ohp', 0.55], iso: true }),
  E('dbreardelt', 'Bent-over reverse fly (dumbbell)', 'dumbbell', ['shoulders'], ['traps'], ['Hinge forward with a flat back, dumbbells hanging below your chest.', 'Raise them out to the sides, leading with your elbows.', 'Squeeze your upper back, then lower slowly.'], { std: ['ohp', 0.15], ph: true, iso: true }),
  E('kbpress', 'Kettlebell press (one arm)', 'kettlebell', ['shoulders'], ['triceps', 'abs'], ['Hold the kettlebell at your shoulder, resting on your forearm.', 'Press it straight up, keeping your body still.', 'Lower it to your shoulder. Do every set on both arms.'], { std: ['ohp', 0.42] }),
  E('tgu', 'Turkish get-up', 'kettlebell', ['shoulders', 'abs'], ['glutes'], ['Lie down with the kettlebell pressed up in one hand.', 'Keeping it overhead, roll to your elbow, then your hand, then stand up step by step.', 'Reverse the steps to lie back down. Start light and learn each step.'], { std: ['ohp', 0.35] }),
  // ---- 1.14: back ----
  E('tbar', 'T-bar row', 'barbell', ['back'], ['biceps', 'traps', 'lowback'], ['Straddle the bar and hinge forward with a flat back.', 'Row the handle to your lower chest.', 'Lower until your arms are straight.'], { std: ['bench', 0.8] }),
  E('csrow', 'Chest-supported dumbbell row', 'dumbbell', ['back'], ['biceps', 'traps'], ['Lie face down on an incline bench, dumbbells hanging.', 'Row them up, squeezing your shoulder blades together.', 'Lower until your arms are straight.'], { std: ['bench', 0.36], ph: true }),
  E('sapd', 'Straight-arm pulldown (cable)', 'cable', ['back'], [], ['Face the cable, arms straight out in front holding the bar or rope.', 'Pull down in an arc to your thighs, arms almost straight.', 'Let it rise slowly until you feel your lats stretch.'], { std: ['bench', 0.45], iso: true }),
  E('apullup', 'Assisted pull-up (machine)', 'machine', ['back'], ['biceps', 'forearms'], ['Set the help weight: more help makes it easier.', 'Pull your chest up towards the bar until your chin is over it.', 'Lower all the way down. Needing less help over time is your progress.'], { bw: { f: 1, reps: { m: [2, 6, 11, 17, 24], f: [1, 3, 6, 11, 16] } }, assist: true }),
  E('invrow', 'Inverted row', 'bodyweight', ['back'], ['biceps', 'traps'], ['Lie under a bar set at hip height, heels on the floor, body straight.', 'Pull your chest up to the bar.', 'Lower with control. A lower bar makes it harder.'], { bw: { f: 0.6, reps: { m: [3, 10, 18, 26, 35], f: [2, 6, 12, 20, 28] } } }),
  // ---- 1.14: trap bar, hinge ----
  E('tbdl', 'Trap-bar deadlift', 'trapbar', ['glutes', 'quads', 'hams'], ['lowback', 'traps', 'forearms', 'back'], ['Stand inside the bar with the handles beside your feet.', 'Grip, chest up, and push the floor away to stand tall.', 'Lower the same way, hips and knees bending together.'], { std: ['deadlift', 1.05], big: true, lower: true }),
  E('tbshrug', 'Trap-bar shrug', 'trapbar', ['traps'], ['forearms'], ['Stand inside the bar holding the handles, arms straight.', 'Shrug your shoulders straight up towards your ears.', 'Pause, then lower slowly.'], { std: ['deadlift', 0.85], iso: true }),
  E('goodam', 'Good morning (barbell)', 'barbell', ['hams', 'lowback'], ['glutes'], ['Bar on your upper back, knees soft.', 'Push your hips back with a flat back until you feel your hamstrings stretch.', 'Drive your hips forward to stand up. Start light.'], { std: ['deadlift', 0.4], lower: true }),
  E('dbrdl', 'Dumbbell Romanian deadlift', 'dumbbell', ['hams', 'glutes'], ['lowback', 'forearms'], ['Hold the dumbbells in front of your thighs.', 'Push your hips back and slide them down your legs with a flat back.', 'Stand up by squeezing your glutes.'], { std: ['deadlift', 0.3], ph: true, lower: true }),
  E('kbswing', 'Kettlebell swing', 'kettlebell', ['glutes', 'hams'], ['lowback', 'shoulders', 'forearms'], ['Hike the kettlebell back between your legs with a flat back.', 'Snap your hips forward so it floats up to chest height; your arms only guide it.', 'Let it swing back and repeat. The power comes from your hips.'], { std: ['deadlift', 0.3], lower: true }),
  E('kbdl', 'Kettlebell deadlift', 'kettlebell', ['glutes', 'hams'], ['lowback', 'quads'], ['Stand with the kettlebell between your feet.', 'Push your hips back with a flat back and grip the handle.', 'Stand tall by pushing the floor away.'], { std: ['deadlift', 0.4], lower: true }),
  // ---- 1.14: legs ----
  E('smsquat', 'Smith machine squat', 'smith', ['quads', 'glutes'], ['adductors'], ['Bar across your upper back, feet slightly in front of your body.', 'Sit down until your thighs are about level with the floor.', 'Push up through your whole foot.'], { std: ['squat', 0.95], lower: true }),
  E('smsplit', 'Smith machine split squat', 'smith', ['quads', 'glutes'], ['adductors'], ['Bar on your upper back, one foot forward and one back.', 'Lower straight down until your back knee nearly touches the floor.', 'Push up through your front foot. Do every set on both legs.'], { std: ['squat', 0.45], lower: true }),
  E('smhipthrust', 'Smith machine hip thrust', 'smith', ['glutes'], ['hams'], ['Upper back on a bench, the bar across your hips on a pad.', 'Drive your hips up until your body is straight from shoulders to knees.', 'Squeeze your glutes at the top, then lower.'], { std: ['deadlift', { m: 0.9, f: 1.1 }], lower: true }),
  E('kbgoblet', 'Kettlebell goblet squat', 'kettlebell', ['quads', 'glutes'], ['abs'], ['Hold the kettlebell by the horns against your chest.', 'Squat down between your knees, chest up.', 'Push up through your whole foot.'], { std: ['squat', 0.32], lower: true }),
  E('stepup', 'Step-up (dumbbell)', 'dumbbell', ['quads', 'glutes'], ['hams'], ['Stand facing a box or bench about knee height.', 'Step up and stand tall, pushing through the top foot.', 'Step down slowly. Do every set on both legs.'], { std: ['squat', 0.2], ph: true, lower: true }),
  E('rlunge', 'Reverse lunge (dumbbell)', 'dumbbell', ['quads', 'glutes'], ['hams', 'adductors'], ['Stand tall with the dumbbells at your sides.', 'Step back and lower until both knees are bent about 90°.', 'Push through your front foot to stand up. Alternate legs.'], { std: ['squat', 0.22], ph: true, lower: true }),
  E('pendulum', 'Pendulum squat (machine)', 'machine', ['quads'], ['glutes'], ['Shoulders under the pads, feet in the middle of the platform.', 'Sink as deep as you can control.', 'Push up through your whole foot without slamming your knees straight.'], { std: ['squat', 0.9], lower: true }),
  E('gbridge', 'Glute bridge', 'bodyweight', ['glutes'], ['hams'], ['Lie on your back, knees bent, feet flat near your hips.', 'Push through your heels to lift your hips until your body is straight.', 'Squeeze your glutes, then lower. Hold a weight on your hips to make it harder.'], { bw: { f: 0.6, reps: { m: [10, 20, 30, 40, 55], f: [10, 20, 30, 40, 55] } } }),
  E('kickback', 'Cable glute kickback', 'cable', ['glutes'], ['hams'], ['Strap the cuff to one ankle and hold the machine for balance.', 'Kick that leg straight back without arching your lower back.', 'Return slowly. Do every set on both legs.'], { std: ['squat', 0.12], iso: true }),
  E('lpcalf', 'Calf raise on the leg press', 'machine', ['calves'], [], ['Sit in the leg press with the balls of your feet on the edge of the platform.', 'Push the platform away by pointing your toes.', 'Lower until you feel a stretch in your calves.'], { std: ['squat', 1.2], iso: true }),
  // ---- 1.14: arms ----
  E('incdbcurl', 'Incline dumbbell curl', 'dumbbell', ['biceps'], [], ['Sit back on a bench set to about 45°, arms hanging straight down.', 'Curl up without moving your elbows forward.', 'Lower all the way for a full stretch.'], { std: ['bench', 0.17], ph: true, iso: true }),
  E('conccurl', 'Concentration curl', 'dumbbell', ['biceps'], [], ['Sit with your elbow resting on the inside of your thigh.', 'Curl the dumbbell up to your shoulder.', 'Lower slowly all the way down.'], { std: ['bench', 0.18], ph: true, iso: true }),
  E('revcurl', 'Reverse curl (EZ-bar)', 'barbell', ['forearms', 'biceps'], [], ['Hold the bar with your palms facing down.', 'Curl it up, keeping your wrists straight.', 'Lower slowly.'], { std: ['bench', 0.35], iso: true }),
  E('dbohext', 'Overhead triceps extension (dumbbell)', 'dumbbell', ['triceps'], [], ['Hold one dumbbell with both hands above your head.', 'Lower it behind your head, elbows pointing up.', 'Straighten your arms to lift it back up.'], { std: ['bench', 0.3], iso: true }),
  E('tkick', 'Triceps kickback (dumbbell)', 'dumbbell', ['triceps'], [], ['Hinge forward, upper arm tight to your side and level with your back.', 'Straighten your elbow to push the dumbbell back.', 'Return slowly. Only your forearm moves.'], { std: ['bench', 0.1], ph: true, iso: true }),
  E('benchdip', 'Bench dip', 'bodyweight', ['triceps'], ['chest', 'shoulders'], ['Hands on the edge of a bench behind you, legs out in front.', 'Bend your elbows to lower your body until your upper arms are level.', 'Push back up. Bend your knees to make it easier.'], { bw: { f: 0.6, reps: { m: [5, 15, 25, 40, 55], f: [3, 10, 20, 30, 45] } } }),
  E('adip', 'Assisted dip (machine)', 'machine', ['triceps', 'chest'], ['shoulders'], ['Set the help weight: more help makes it easier.', 'Lower until your upper arms are about level with the floor.', 'Push back up. Needing less help over time is your progress.'], { bw: { f: 0.95, reps: { m: [2, 8, 15, 24, 33], f: [1, 3, 7, 13, 20] } }, assist: true }),
  // ---- 1.14: core ----
  E('kneeraise', 'Captain\'s chair knee raise', 'bodyweight', ['abs'], [], ['Back against the pad, forearms on the arm rests.', 'Raise your knees towards your chest without swinging.', 'Lower slowly.'], { bw: { f: 0.25, reps: { m: [5, 12, 20, 30, 40], f: [3, 10, 16, 24, 32] } } }),
  E('situp', 'Decline sit-up', 'bodyweight', ['abs'], [], ['Hook your feet in on a decline bench.', 'Curl up until your chest is near your thighs.', 'Lower slowly. Hold a plate on your chest to make it harder.'], { bw: { f: 0.4, reps: { m: [5, 15, 25, 35, 50], f: [3, 10, 20, 30, 40] } } }),
  E('woodchop', 'Cable woodchop', 'cable', ['abs'], ['shoulders'], ['Stand side-on to the cable, arms straight, holding the handle high.', 'Turn and pull it diagonally down across your body.', 'Return slowly. Do every set on both sides.'], { std: ['bench', 0.25], iso: true }),
  E('pallof', 'Pallof press (cable)', 'cable', ['abs'], [], ['Stand side-on to the cable with the handle at your chest.', 'Press it straight out and hold it there without letting it turn you.', 'Bring it back. Do every set on both sides.'], { std: ['bench', 0.2], iso: true }),
  // ---- 1.14: timed holds (seconds; no strength rank) ----
  E('plank', 'Plank', 'bodyweight', ['abs'], ['shoulders'], ['Forearms on the floor, elbows under your shoulders.', 'Make a straight line from head to heels; squeeze your glutes and abs.', 'Hold, breathing steadily. Stop when your hips sag.'], { hold: true }),
  E('splank', 'Side plank', 'bodyweight', ['abs'], ['glutes'], ['Lie on your side with your forearm under your shoulder.', 'Lift your hips so your body is straight.', 'Hold, then do the other side.'], { hold: true }),
  E('deadhang', 'Dead hang', 'bodyweight', ['forearms'], ['back', 'shoulders'], ['Hang from a pull-up bar with straight arms.', 'Keep your shoulders active, not shrugged up to your ears.', 'Hold for as long as your grip lasts.'], { hold: true }),
  E('wallsit', 'Wall sit', 'bodyweight', ['quads'], ['glutes'], ['Back flat against a wall, slide down until your knees are bent about 90°.', 'Knees over your ankles, weight in your heels.', 'Hold, breathing steadily.'], { hold: true }),
  E('farmer', 'Farmer\'s carry', 'dumbbell', ['forearms', 'traps'], ['abs'], ['Pick up a heavy dumbbell or kettlebell in each hand.', 'Walk tall with small steps, shoulders down.', 'Walk for the time you log, then put them down with a flat back.'], { hold: true, ph: true }),
  // ---- 1.17: one more choice for parts that had few ----
  E('lohifly', 'Low-to-high cable fly', 'cable', ['chest'], ['shoulders'], ['Cables at the lowest setting, one handle in each hand.', 'Sweep your hands up and together to eye height, elbows slightly bent.', 'Lower slowly. Weight shown is one side.'], { std: ['bench', 0.2], ph: true, iso: true }),
  E('hilofly', 'High-to-low cable fly', 'cable', ['chest'], [], ['Cables at the highest setting, one handle in each hand.', 'Sweep your hands down and together in front of your hips, elbows slightly bent.', 'Return slowly until your chest stretches. Weight shown is one side.'], { std: ['bench', 0.28], ph: true, iso: true }),
  E('wristext', 'Reverse wrist curl (dumbbell)', 'dumbbell', ['forearms'], [], ['Forearm on your thigh, palm facing down.', 'Lift the back of your hand towards you, moving only the wrist.', 'Lower slowly. Start light. Do every set on both arms.'], { std: ['bench', 0.09], ph: true, iso: true }),
];

/**
 * 1.17: the parts each exercise trains: "main|also". Same rule as the groups: main parts get the full score,
 * the others 85 %. A test keeps this in step with p and s, so parts and groups can never disagree.
 */
const EX_PARTS = {
  bench: 'mchest|uchest lchest trilat fdelt',
  incbench: 'uchest|mchest fdelt trilat',
  dbbench: 'mchest|uchest lchest trilat fdelt',
  incdb: 'uchest|mchest fdelt trilat',
  chestpress: 'mchest|lchest trilat fdelt',
  pecdeck: 'mchest|lchest',
  cablefly: 'mchest|lchest fdelt',
  dips: 'lchest trilat|mchest trilong fdelt',
  pushup: 'mchest|lchest trilat fdelt',
  ohp: 'fdelt|sdelt trilat trilong utrap',
  dbpress: 'fdelt|sdelt trilat',
  shpress: 'fdelt|sdelt trilat',
  latraise: 'sdelt|',
  cablelat: 'sdelt|',
  reardelt: 'rdelt|utrap',
  facepull: 'rdelt|sdelt utrap upback',
  pullup: 'lats|upback midback bishort bilong fflex',
  chinup: 'lats bishort bilong|midback fflex',
  pulldown: 'lats|upback midback bilong bishort',
  bbrow: 'upback lats|midback bilong bishort lowback utrap',
  dbrow: 'lats|upback midback bilong bishort',
  cablerow: 'midback upback|lats bilong bishort utrap',
  mrow: 'upback midback|lats bilong bishort utrap',
  shrug: 'utrap|fflex',
  dbshrug: 'utrap|fflex',
  deadlift: 'gmax uham lowback|midback upback lats utrap fflex vasti',
  sumo: 'gmax adductors vasti|uham lowback utrap fflex',
  rdl: 'uham gmax|lham lowback fflex',
  backext: 'lowback|gmax uham',
  squat: 'vasti gmax|rectus adductors lowback',
  fsquat: 'vasti|rectus gmax uabs',
  goblet: 'vasti gmax|rectus uabs',
  legpress: 'vasti gmax|rectus adductors',
  hack: 'vasti|rectus gmax',
  bss: 'vasti gmax|rectus gmed adductors',
  lunge: 'vasti gmax|rectus gmed uham adductors',
  legext: 'rectus|vasti',
  lycurl: 'lham|uham gastroc',
  securl: 'lham|uham',
  hipthrust: 'gmax|gmed uham',
  abduct: 'gmed|',
  adduct: 'adductors|',
  calf: 'gastroc|soleus',
  scalf: 'soleus|',
  bbcurl: 'bishort bilong|fflex',
  ezcurl: 'bishort bilong|fflex',
  dbcurl: 'bilong bishort|fflex',
  hammer: 'bilong fext|',
  preacher: 'bishort|bilong',
  cablecurl: 'bishort bilong|fflex',
  pushdown: 'trilat|trilong',
  ohext: 'trilong|trilat',
  skull: 'trilong|trilat',
  cgbench: 'trilat mchest|trilong lchest fdelt',
  wristcurl: 'fflex|',
  cablecrunch: 'uabs|labs',
  crunchm: 'uabs|labs',
  legraise: 'labs|uabs obl fflex',
  abwheel: 'uabs labs|obl fdelt',
  smbench: 'mchest|uchest lchest trilat fdelt',
  sminc: 'uchest|mchest fdelt trilat',
  decbench: 'lchest|mchest trilat fdelt',
  dbfly: 'mchest|lchest fdelt',
  incmach: 'uchest|mchest fdelt trilat',
  smohp: 'fdelt|sdelt trilat',
  arnold: 'fdelt|sdelt trilat',
  frontraise: 'fdelt|',
  uprow: 'sdelt utrap|fdelt',
  mlatraise: 'sdelt|',
  dbreardelt: 'rdelt|utrap',
  kbpress: 'fdelt|sdelt trilat obl',
  tgu: 'fdelt obl|sdelt gmax',
  tbar: 'upback midback|lats bilong bishort utrap lowback',
  csrow: 'upback midback|lats bilong bishort utrap',
  sapd: 'lats|',
  apullup: 'lats|upback midback bishort bilong fflex',
  invrow: 'upback midback|lats bilong bishort utrap',
  tbdl: 'gmax vasti uham|lowback utrap fflex upback',
  tbshrug: 'utrap|fflex',
  goodam: 'uham lowback|gmax',
  dbrdl: 'uham gmax|lham lowback fflex',
  kbswing: 'gmax uham|lowback fdelt fflex',
  kbdl: 'gmax uham|lowback vasti',
  smsquat: 'vasti gmax|rectus adductors',
  smsplit: 'vasti gmax|rectus gmed adductors',
  smhipthrust: 'gmax|gmed uham',
  kbgoblet: 'vasti gmax|rectus uabs',
  stepup: 'vasti gmax|rectus gmed uham',
  rlunge: 'vasti gmax|rectus gmed uham adductors',
  pendulum: 'vasti|rectus gmax',
  gbridge: 'gmax|uham',
  kickback: 'gmax|gmed uham',
  lpcalf: 'gastroc|soleus',
  incdbcurl: 'bilong|bishort',
  conccurl: 'bishort|bilong',
  revcurl: 'fext bilong|',
  dbohext: 'trilong|trilat',
  tkick: 'trilat|trilong',
  benchdip: 'trilat|trilong lchest fdelt',
  adip: 'lchest trilat|mchest trilong fdelt',
  kneeraise: 'labs|uabs',
  situp: 'uabs|labs',
  woodchop: 'obl|fdelt',
  pallof: 'obl|uabs',
  plank: 'uabs labs|obl fdelt',
  splank: 'obl|gmed',
  deadhang: 'fflex|lats rdelt',
  wallsit: 'vasti|rectus gmax',
  farmer: 'fflex utrap|fext obl',
  lohifly: 'uchest|mchest fdelt',
  hilofly: 'lchest|mchest',
  wristext: 'fext|',
};
for (const e of EXERCISES) { const [a, b] = (EX_PARTS[e.id] || '|').split('|'); e.pp = a.split(' ').filter(Boolean); e.sp = b.split(' ').filter(Boolean); }

// null prototype: a stored id like "constructor" or "__proto__" is simply unknown, never a built-in object
export const EX = Object.assign(Object.create(null), Object.fromEntries(EXERCISES.map((e) => [e.id, e])));
export const groupById = (id) => GROUPS.find((g) => g.id === id) || null;

// ---------------------------------------------------------------------------
// 1.14 own exercises: a client (or the coach for them) can add an exercise that isn't in the
// library. Stored in the client's meta/train.custom {id: {n, eq, p[], k}}; k = 'w' weight × reps,
// 'r' body-weight reps, 't' timed hold. They are logged and get records, never a strength rank.
// Ids are random ('c' + 8 letters/digits), so every loaded client's exercises can share one registry.
// ---------------------------------------------------------------------------
export const CUSTOM_MAX = 60;
const CUSTOM = Object.create(null);
export const isCustomId = (x) => typeof x === 'string' && /^c[a-z0-9]{8}$/.test(x);
const KINDS = ['w', 'r', 't'];
/** Validate one stored own exercise; null when it is damaged. */
export function cleanCustom(id, c) {
  if (!isCustomId(id) || !c || typeof c !== 'object') return null;
  const n = typeof c.n === 'string' ? c.n.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  if (!n) return null;
  const p = Array.isArray(c.p) ? [...new Set(c.p.filter((g) => typeof g === 'string' && groupById(g)))].slice(0, 3) : [];
  return { n, eq: CUSTOM_EQUIP.includes(c.eq) ? c.eq : 'other', p, k: KINDS.includes(c.k) ? c.k : 'w', ...(c.del ? { del: 1 } : {}), ...(Number.isFinite(Number(c.at)) ? { at: Number(c.at) } : {}) };
}
const customDef = (id, c) => ({ id, name: c.n, eq: c.eq, p: c.p, s: [], pp: c.p.flatMap((g) => partsOf(g).map((q) => q.id)), sp: [], how: [], custom: true, kind: c.k, hold: c.k === 't', del: !!c.del, ...(c.k === 'r' ? { bwr: true } : {}) });
/** Register a client's own exercises (called whenever their meta/train arrives or changes). */
export function registerCustom(map) {
  for (const [id, c] of Object.entries(map || {})) { const v = cleanCustom(id, c); if (v) CUSTOM[id] = customDef(id, v); }
}
/** The definition for any exercise id: library, own exercise, or a stand-in for an own exercise not loaded yet. */
export function exDef(x) {
  if (typeof x !== 'string') return null;
  return EX[x] || CUSTOM[x] || (isCustomId(x) ? { id: x, name: 'Own exercise', eq: 'other', p: [], s: [], pp: [], sp: [], how: [], custom: true, kind: 'w', pending: true } : null);
}
export const exById = exDef;
/** Ids a stored workout or plan may use. */
export const knownEx = (x) => !!EX[x] || isCustomId(x);
/** A client's own exercises as definitions (deleted ones only when asked: their history still needs a name). */
export function customsOf(map, { all = false } = {}) {
  const out = [];
  for (const [id, c] of Object.entries(map || {})) { const v = cleanCustom(id, c); if (v && (all || !v.del)) out.push(customDef(id, v)); }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
export const newCustomId = () => 'c' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');

/** Weight steps for "add weight next time" (kg). Lower body barbell moves take bigger jumps. */
export function stepKg(ex) {
  if (!ex) return 2.5;
  if (ex.bw) return 2.5;
  if (ex.eq === 'dumbbell') return 2;
  if (ex.eq === 'kettlebell') return 4;
  if (ex.eq === 'machine' || ex.eq === 'cable') return ex.lower ? 10 : 5;
  return ex.lower ? 5 : 2.5;
}
/** Rest between sets (seconds). quick = a 20–30 minute plan: shorter rests. */
export const restFor = (ex, level, quick = false) => (quick ? (!ex ? 60 : ex.iso ? 45 : ex.big ? 90 : 60) : !ex ? 90 : ex.iso ? 75 : ex.big ? (level === 'exp' ? 180 : 150) : 120);
/** 1.12 guided logger: the + / − step for the weight (kg, or lb). Smaller than the progression step. */
export const nudgeStep = (ex, unit = 'kg') => (unit === 'lb' ? (ex && ex.eq === 'dumbbell' ? 2.5 : 5) : !ex || ex.bw ? 2.5 : ex.eq === 'dumbbell' ? 1 : ex.eq === 'kettlebell' ? 4 : 2.5);

// ---------------------------------------------------------------------------
// Search (1.14): every word must match, in any order; hyphens, brackets and plurals
// don't matter ("barbell bench press" finds "Bench press (barbell)", "pullups" finds
// "Pull-up"); gym nicknames and short forms work (military press, RDL, DB, KB…).
// ---------------------------------------------------------------------------
export const AKA = {
  bench: 'flat bench, bb bench, barbell bench press', incbench: 'incline barbell press, incline bench', dbbench: 'flat dumbbell press',
  pecdeck: 'fly machine, chest fly machine, butterfly', cablefly: 'cable crossover, crossover, chest fly', dips: 'parallel bar dip, chest dip', pushup: 'press up',
  ohp: 'military press, standing press, shoulder press', dbpress: 'shoulder press', shpress: 'military press machine', latraise: 'side raise, side lateral',
  reardelt: 'reverse pec deck, reverse fly', facepull: 'rope face pull', pullup: 'pullups, wide grip', chinup: 'chinups', pulldown: 'lat pull down, pulldown',
  bbrow: 'bent over row, pendlay row', dbrow: 'single arm row, one arm row', cablerow: 'low row, seated row', mrow: 'seated row machine',
  deadlift: 'conventional deadlift, dl', sumo: 'sumo dl', rdl: 'rdl, stiff leg deadlift, sldl', backext: 'hyperextension, back raise',
  squat: 'back squat, high bar, low bar', fsquat: 'front squat', goblet: 'dumbbell squat', bss: 'bss, split squat, rear foot elevated', lunge: 'lunges, walking lunges',
  legext: 'quad extension', lycurl: 'hamstring curl, leg curl', securl: 'hamstring curl, leg curl', hipthrust: 'hip thrusts, glute thrust',
  abduct: 'abductor, outer thigh', adduct: 'adductor, inner thigh', calf: 'calf raise', scalf: 'soleus, calf raise', bbcurl: 'bicep curl, biceps curl, straight bar curl',
  dbcurl: 'bicep curl, biceps curl', hammer: 'hammer curls', pushdown: 'tricep pushdown, rope pushdown, triceps rope', ohext: 'overhead extension, tricep extension',
  skull: 'lying triceps extension, skullcrusher, skull crushers', cgbench: 'cgbp, close grip', cablecrunch: 'kneeling crunch', legraise: 'leg raises',
  apullup: 'pull up machine, assisted pullup, gravitron', adip: 'dip machine, assisted dips, gravitron', tbdl: 'hex bar deadlift, trap bar', tbshrug: 'hex bar shrug',
  smbench: 'smith bench', sminc: 'smith incline', smohp: 'smith shoulder press', smsquat: 'smith squat', smsplit: 'smith lunge', smhipthrust: 'smith hip thrust',
  kbswing: 'kb swing, russian swing', tgu: 'getup, get up', kbgoblet: 'kb goblet', kbpress: 'kb press', farmer: 'farmers walk, farmer walk, carry',
  plank: 'front plank, planks', splank: 'side planks', dbfly: 'flyes, chest fly', frontraise: 'front raises', uprow: 'upright row', csrow: 'incline row, seal row',
  sapd: 'lat prayer, pullover', stepup: 'step ups', rlunge: 'reverse lunges', kneeraise: 'knee raise, vertical knee raise', situp: 'sit up, situps',
  gbridge: 'hip bridge, bridge', kickback: 'glute kickback, donkey kick', lpcalf: 'calf press', woodchop: 'wood chop', pallof: 'anti rotation',
  lohifly: 'low to high crossover, incline cable fly', hilofly: 'high to low crossover, decline cable fly', wristext: 'wrist extension, wrist curl',
  dbrdl: 'dumbbell rdl', goodam: 'good mornings', tkick: 'kickbacks', dbohext: 'french press', revcurl: 'reverse grip curl', invrow: 'australian pull up, body row',
};
const SHORT = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', bw: 'bodyweight', ez: 'ez' };
/** Lower case, no punctuation, simple singulars ("presses" stays "press", "lunges" → "lunge"). */
const words = (str) => String(str || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9ก-๙]+/g, ' ').trim().split(' ').filter(Boolean)
  .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
function hay(e, th) {
  const ws = [...words(e.name), ...words(AKA[e.id] || ''), ...words(e.eq), ...e.p.flatMap((g) => words((groupById(g) || {}).name)), ...(e.pp || []).flatMap((p) => words((partById(p) || {}).name)), e.id];
  const joined = ws.slice(0, -1).map((w, i) => w + ws[i + 1]); // "pull up" also matches "pullup"
  return { ws: [...ws, ...joined], th: th ? String(th(e.name)).replace(/\s+/g, '').toLowerCase() : '' };
}
/** Search by name (English, Thai, nicknames), optionally one muscle group or equipment. extra = own exercises. */
export function searchExercises(q, { group = '', part = '', eq = '', th = null, extra = [] } = {}) {
  const raw = String(q || '').trim().toLowerCase();
  const qs = words(raw).map((w) => SHORT[w] || w);
  const thq = raw.replace(/\s+/g, '');
  const pool = [...extra, ...EXERCISES];
  const scored = [];
  for (const e of pool) {
    if (group && !e.p.includes(group) && !(e.s || []).includes(group)) continue;
    if (part && !(e.pp || []).includes(part) && !(e.sp || []).includes(part)) continue;
    if (eq && e.eq !== eq) continue;
    let score = 0;
    if (raw) {
      const h = hay(e, th);
      const thHit = /[ก-๙]/.test(raw) && h.th.includes(thq);
      const ok = thHit || (qs.length && qs.every((w) => h.ws.some((x) => x.startsWith(w))));
      if (!ok) continue;
      const nm = words(e.name);
      score = thHit ? 2 : qs.every((w) => nm.some((x) => x.startsWith(w))) ? (nm[0] && nm[0].startsWith(qs[0]) ? 3 : 2) : 1;
    }
    if (group && e.p.includes(group)) score += 0.5;
    if (part && (e.pp || []).includes(part)) score += 0.7;
    scored.push([score, e]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

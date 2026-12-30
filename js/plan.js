// The 12-week plan and your equipment. Change exercises, starting weights or plates here.

export const WEEKS = 12;
export const EASY_WEEK = 8;
export const TEST_WEEK = 12;
export const TEST_KG = 80;

/* ---------- equipment ---------- */

// Every plate you own, both sides counted together: 170 kg. Plates go on in pairs, so the bar moves in 10 kg steps.
export const STOCK = { 20: 2, 15: 6, 10: 2, 5: 4 };

// The weights on the dumbbell's dial. Editable in Settings.
export const DIALS = {
  ten: [4.5, 6.8, 9.1, 11.3, 13.6, 15.9, 18.1, 20.4, 22.7, 24.9],
  thirteen: [4.5, 5.5, 6.5, 8, 9, 10, 11.5, 13.5, 16, 18, 20.5, 22.5, 24],
};

/* ---------- exercises ---------- */

// kind: bar (regular bar), curlbar, db (dumbbell), body (body weight), time (seconds)
// lo: the fewest reps that count, and what you should still get after a step up.
// hi: the least it takes to earn a step up. With big steps the rules ask for more, see goalReps in logic.js.
// aim: reps to try the first time. guess: the starting weight is an estimate.
// works: muscles, 1 = main, 0.5 = helps. The names match the muscle map in body.js.
export const LIFTS = {
  squat: { name: 'Back squat', short: 'Squat', kind: 'bar', sets: 3, lo: 5, hi: 8, start: 60, aim: 8, main: true, guess: true,
    works: { quadriceps: 1, gluteal: 1, adductors: 0.5, 'lower-back': 0.5 },
    how: ['Set the safety bars just under your deepest point.', 'Bar across your upper back, feet about shoulder width.', 'Sit down until your thighs are level with the floor. Hips and chest come up together.'] },
  benchH: { name: 'Bench press, heavy', short: 'Heavy bench', art: 'bench', kind: 'bar', sets: 3, lo: 4, hi: 6, start: 70, aim: 5, main: true,
    works: { chest: 1, triceps: 0.5, deltoids: 0.5 },
    how: ['Set the safety bars just below chest height, so a failed rep can\'t pin you.', 'Squeeze your shoulder blades together and keep your feet flat.', 'Touch your lower chest, then press up and slightly back.'] },
  row: { name: 'Barbell row', short: 'Row', kind: 'bar', sets: 3, lo: 6, hi: 10, start: 50, aim: 8, guess: true,
    works: { 'upper-back': 1, biceps: 0.5, trapezius: 0.5, forearm: 0.5 },
    how: ['Hinge until your back is close to level, knees soft.', 'Pull the bar to your lower ribs, then lower it slowly.', 'When your back starts to round or swing, the set is over.'] },
  curl: { name: 'Curl-bar curl', short: 'Curl', kind: 'curlbar', sets: 2, lo: 6, hi: 12, start: 30, aim: 10, guess: true,
    works: { biceps: 1, forearm: 0.5 },
    how: ['Elbows stay at your sides.', 'Curl up without swinging, then lower for two seconds.'] },
  plank: { name: 'Plank', short: 'Plank', kind: 'time', sets: 2, lo: 30, hi: 60, start: 0, aim: 30,
    works: { abs: 1, obliques: 0.5 },
    how: ['Elbows under your shoulders, body in one straight line.', 'Squeeze your glutes and breathe. Stop when your hips sag.', 'Do it between the curl sets to save time.'] },

  press: { name: 'Overhead press', short: 'Press', kind: 'bar', sets: 3, lo: 5, hi: 8, start: 40, aim: 6, main: true, guess: true,
    works: { deltoids: 1, triceps: 0.5, trapezius: 0.5 },
    how: ['Bar on your front shoulders, hands just outside them.', 'Squeeze your glutes and press straight up, close to your face.', 'Move your head through once the bar has passed it.'] },
  rdl: { name: 'Romanian deadlift', short: 'Romanian deadlift', kind: 'bar', sets: 3, lo: 6, hi: 10, start: 60, aim: 10, main: true, guess: true,
    works: { hamstring: 1, gluteal: 1, 'lower-back': 0.5 },
    how: ['Start standing with the bar, knees soft.', 'Push your hips back and slide the bar down your thighs.', 'Stop when your hamstrings are tight, usually just below the knee.'] },
  chin: { name: 'Chin-up', short: 'Chin-up', kind: 'body', sets: 3, lo: 4, hi: 10, start: 0, aim: 5,
    works: { 'upper-back': 1, biceps: 0.5, forearm: 0.5 },
    how: ['Palms facing you, hands shoulder width.', 'Start with straight arms and pull until your chin is over the bar.', 'Under 4 reps, or no pull-up bar? Rack the bar at hip height, lie under it and pull your chest to it.'],
    harder: 'hold the dumbbell between your feet' },
  push: { name: 'Push-up on the board', short: 'Push-up', kind: 'body', sets: 3, lo: 8, hi: 20, start: 0, aim: 12,
    works: { chest: 1, triceps: 0.5, deltoids: 0.5 },
    how: ['Pick a different hand position on the board for each set.', 'Body in one line, chest almost to the board.'],
    harder: 'put your feet on the bench' },
  lateral: { name: 'One-arm lateral raise', short: 'Lateral raise', kind: 'db', sets: 2, lo: 6, hi: 15, start: 6.8, aim: 12, each: 'side', guess: true,
    works: { deltoids: 1 },
    how: ['One arm at a time. Hold the rack with the other hand.', 'Lift to shoulder height with a slight bend in the elbow.', 'Lower slowly, no swinging.'] },

  dead: { name: 'Deadlift', short: 'Deadlift', kind: 'bar', sets: 3, lo: 4, hi: 6, start: 80, aim: 6, main: true, guess: true,
    works: { gluteal: 1, hamstring: 1, 'lower-back': 1, quadriceps: 0.5, trapezius: 0.5, forearm: 0.5 },
    how: ['Bar over the middle of your feet, shins close to it.', 'Back flat, chest up, then push the floor away.', 'Set the bar down and reset before every rep.'] },
  benchL: { name: 'Bench press, lighter', short: 'Light bench', art: 'bench', kind: 'bar', sets: 3, lo: 8, hi: 10, start: 60, aim: 10, main: true,
    works: { chest: 1, triceps: 0.5, deltoids: 0.5 },
    how: ['Set the safety bars just below chest height.', 'Pause for one second on your chest.', 'Same setup as the heavy day, just more reps.'] },
  split: { name: 'Bulgarian split squat', short: 'Split squat', kind: 'db', sets: 3, lo: 8, hi: 12, start: 0, aim: 10, each: 'leg', ownWeight: true,
    works: { quadriceps: 1, gluteal: 1, adductors: 0.5 },
    how: ['Rear foot on the bench, front foot far enough forward to keep the heel down.', 'Lower until your back knee is just above the floor.', 'Start with body weight, then hold the dumbbell.'] },
  dbrow: { name: 'One-arm dumbbell row', short: 'One-arm row', kind: 'db', sets: 3, lo: 10, hi: 15, start: 20.4, aim: 12, each: 'side', guess: true,
    works: { 'upper-back': 1, biceps: 0.5, forearm: 0.5 },
    how: ['One knee and one hand on the bench, back flat.', 'Pull the dumbbell to your hip, pause, lower slowly.'] },
  over: { name: 'Overhead triceps extension', short: 'Triceps', art: 'tri', kind: 'db', sets: 2, lo: 8, hi: 12, start: 13.6, aim: 12, guess: true,
    works: { triceps: 1 },
    how: ['Check the dumbbell is locked before it goes over your head.', 'Sit down and hold one end with both hands.', 'Lower it behind your head until you feel a stretch, then press up. Upper arms stay still.'] },

  // No longer in the plan. Kept so older workouts still show up.
  tri: { name: 'Lying triceps extension', short: 'Triceps', kind: 'curlbar', sets: 2, lo: 10, hi: 12, start: 20, aim: 10, old: true, works: { triceps: 1 }, how: [] },
};

export const MUSCLES = {
  chest: 'Chest', 'upper-back': 'Back', deltoids: 'Shoulders', quadriceps: 'Quads', hamstring: 'Hamstrings', gluteal: 'Glutes', biceps: 'Biceps', triceps: 'Triceps', abs: 'Abs',
  trapezius: 'Traps', 'lower-back': 'Lower back', forearm: 'Forearms', obliques: 'Obliques', adductors: 'Inner thighs', calves: 'Calves',
};
// The nine that get a line on the Progress screen.
export const KEY_MUSCLES = ['chest', 'upper-back', 'deltoids', 'quadriceps', 'hamstring', 'gluteal', 'biceps', 'triceps', 'abs'];

/* ---------- the week ---------- */

// Monday first.
export const DAYS = [
  { type: 'lift', title: 'Squat and heavy bench', mins: 50, lifts: ['squat', 'benchH', 'row', 'curl', 'plank'] },
  { type: 'walk', title: 'Brisk walk' },
  { type: 'lift', title: 'Press, hinge and chin-ups', mins: 50, lifts: ['press', 'rdl', 'chin', 'push', 'lateral'] },
  { type: 'rest', title: 'Rest day' },
  { type: 'lift', title: 'Deadlift and lighter bench', mins: 55, lifts: ['dead', 'benchL', 'split', 'dbrow', 'over'] },
  { type: 'walk', title: 'Brisk walk or a ride' },
  { type: 'rest', title: 'Rest and check-in' },
];

// A workout without a day is one you put together yourself.
export const titleOf = day => DAYS[day]?.title ?? 'Your own workout';

export const walkMinutes = week => (week <= 2 ? 30 : week <= 4 ? 40 : 45);

export const TARGETS = { kcal: 2350, p: 180, f: 75, c: 240, steps: 7000 };
export const EASY_EXTRA = { kcal: 500, c: 125 };      // two more carb portions in the easy week
export const PORTION = { kcal: 240, c: 60 };          // one carb portion, used by the Sunday check-in
export const MIN_KCAL = 2000;

export const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'];
export const MEAL_NAMES = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' };

// [food id, grams]
export const PLAN_MEALS = {
  breakfast: [
    { name: 'Oats, kohupiim and berries', items: [['oats', 70], ['kohupiim', 200], ['berries', 150], ['almonds', 15]] },
    { name: 'Eggs, rye bread and cottage cheese', items: [['egg', 156], ['rye-bread', 80], ['cottage', 150], ['tomato', 75], ['cucumber', 75]] },
  ],
  lunch: [
    { name: 'Chicken, buckwheat and salad', items: [['chicken', 180], ['buckwheat', 70], ['cabbage', 100], ['tomato', 75], ['cucumber', 75], ['oil', 14]] },
    { name: 'Chicken, rice and vegetables', items: [['chicken', 180], ['rice', 70], ['mixed-veg', 200], ['oil', 14]] },
  ],
  snack: [
    { name: 'Whey shake and banana', items: [['whey', 35], ['milk25', 300], ['banana', 120]] },
    { name: 'Kohupiim, berries and banana', items: [['kohupiim', 250], ['berries', 150], ['banana', 120]] },
  ],
  dinner: [
    { name: 'Mince, potatoes and salad', items: [['mince10', 200], ['potato', 250], ['cabbage', 100], ['carrot', 100], ['sour-cream', 40]] },
    { name: 'Salmon, potatoes and salad', items: [['salmon', 180], ['potato', 250], ['tomato', 125], ['cucumber', 125]] },
  ],
};

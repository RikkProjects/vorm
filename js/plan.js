// The 12-week plan. Change exercises, rep ranges or starting weights here.

export const WEEKS = 12;
export const EASY_WEEK = 8;
export const TEST_WEEK = 12;
export const TEST_KG = 80;

// kind: bar (regular bar), curlbar, db (dumbbell), body (body weight), time (seconds)
// lo-hi: rep range. inc: how much to add once every set reaches hi. guess: starting weight is an estimate.
export const LIFTS = {
  squat: { name: 'Back squat', short: 'Squat', kind: 'bar', sets: 3, lo: 5, hi: 8, start: 60, inc: 5, main: true, guess: true,
    cue: 'Thighs to parallel or just below, back straight. Safety bars just under your deepest point.',
    demo: 'https://exrx.net/WeightExercises/Quadriceps/BBSquat' },
  benchH: { name: 'Bench press, heavy', short: 'Heavy bench', kind: 'bar', sets: 3, lo: 4, hi: 6, start: 70, inc: 2.5, main: true,
    cue: 'Shoulder blades squeezed together, feet planted. Safety bars just below chest height.' },
  row: { name: 'Barbell row', short: 'Row', kind: 'bar', sets: 3, lo: 6, hi: 10, start: 45, inc: 2.5, guess: true,
    cue: 'Back flat, pull to your lower ribs.' },
  curl: { name: 'Biceps curl', short: 'Curl', kind: 'curlbar', sets: 2, lo: 8, hi: 12, start: 20, inc: 2.5, guess: true,
    cue: 'Elbows still, lower slowly.' },
  plank: { name: 'Plank', short: 'Plank', kind: 'time', sets: 2, lo: 30, hi: 60, start: 0,
    cue: 'Do it between the curl sets.' },

  press: { name: 'Overhead press', short: 'Press', kind: 'bar', sets: 3, lo: 6, hi: 8, start: 35, inc: 2.5, main: true, guess: true,
    cue: 'Squeeze your glutes, keep the bar close to your face.' },
  rdl: { name: 'Romanian deadlift', short: 'Romanian deadlift', kind: 'bar', sets: 3, lo: 8, hi: 10, start: 60, inc: 5, main: true, guess: true,
    cue: 'Push your hips back, stop when your hamstrings are tight.',
    demo: 'https://exrx.net/WeightExercises/OlympicLifts/RomanianDeadlift' },
  chin: { name: 'Chin-up', short: 'Chin-up', kind: 'body', sets: 3, lo: 4, hi: 10, start: 0,
    cue: 'Under 4 reps, or no pull-up bar? Rack the bar at hip height, lie under it and pull your chest to it.',
    harder: 'Hold the dumbbell between your feet.' },
  push: { name: 'Push-up on the board', short: 'Push-up', kind: 'body', sets: 3, lo: 8, hi: 20, start: 0,
    cue: 'New hand position each set.', harder: 'Put your feet on the bench.' },
  lateral: { name: 'One-arm lateral raise', short: 'Lateral raise', kind: 'db', sets: 2, lo: 12, hi: 15, start: 5, inc: 1, each: 'side', guess: true,
    cue: 'Up to shoulder height, no swinging.' },

  dead: { name: 'Deadlift', short: 'Deadlift', kind: 'bar', sets: 3, lo: 4, hi: 6, start: 80, inc: 5, main: true, guess: true,
    cue: 'Back flat, bar against your legs, reset every rep.' },
  benchL: { name: 'Bench press, lighter', short: 'Light bench', kind: 'bar', sets: 3, lo: 8, hi: 10, start: 60, inc: 2.5, main: true,
    cue: 'Pause one second on your chest. Safety bars just below chest height.' },
  split: { name: 'Bulgarian split squat', short: 'Split squat', kind: 'db', sets: 3, lo: 8, hi: 12, start: 0, inc: 2.5, each: 'leg',
    cue: 'Rear foot on the bench, weight on the front leg. Start with body weight, then hold the dumbbell.',
    demo: 'https://exrx.net/WeightExercises/Quadriceps/DBSingleLegSplitSquat' },
  dbrow: { name: 'One-arm dumbbell row', short: 'One-arm row', kind: 'db', sets: 3, lo: 10, hi: 15, start: 20, inc: 2, each: 'side', guess: true,
    cue: 'Pause at the top. Once the dumbbell is maxed out, add reps.' },
  tri: { name: 'Lying triceps extension', short: 'Triceps', kind: 'curlbar', sets: 2, lo: 10, hi: 12, start: 20, inc: 2.5, guess: true,
    cue: 'Lower to your forehead, elbows in.' },
};

export const DUMBBELL = { min: 4.5, max: 24 };

// Monday first.
export const DAYS = [
  { type: 'lift', title: 'Squat and heavy bench', mins: 50, lifts: ['squat', 'benchH', 'row', 'curl', 'plank'] },
  { type: 'walk', title: 'Brisk walk' },
  { type: 'lift', title: 'Press, hinge and chin-ups', mins: 50, lifts: ['press', 'rdl', 'chin', 'push', 'lateral'] },
  { type: 'rest', title: 'Rest day' },
  { type: 'lift', title: 'Deadlift and lighter bench', mins: 55, lifts: ['dead', 'benchL', 'split', 'dbrow', 'tri'] },
  { type: 'walk', title: 'Brisk walk or a ride' },
  { type: 'rest', title: 'Rest and check-in' },
];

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

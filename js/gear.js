// Equipment: everything a person can own, and what the rest of the app needs to know about it.

/* ---------- plates ---------- */

export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5];
// [width across, thickness] in cm. Bumper plates are all 45 cm from 5 kg up, iron plates shrink with their weight.
const BUMPER = { 25: [45, 9], 20: [45, 7.5], 15: [45, 6], 10: [45, 4.1], 5: [45, 2.4], 2.5: [21, 2.4], 1.25: [17, 1.9], 1: [16, 1.8], 0.5: [13.5, 1.6] };
const IRON = { 25: [45, 5.2], 20: [45, 4.2], 15: [40, 3.8], 10: [33, 3.4], 5: [26, 2.8], 2.5: [21, 2.4], 1.25: [17, 1.9], 1: [16, 1.8], 0.5: [13.5, 1.6] };
export const plateSize = (kg, gear) => (gear.bumper === false ? IRON : BUMPER)[kg];

export const COLOURS = {
  red: { light: '#f0736a', mid: '#c5281d', dark: '#560d08', ink: '#fff' },
  blue: { light: '#4478da', mid: '#1b479f', dark: '#0d2352', ink: '#fff' },
  yellow: { light: '#ffe27a', mid: '#f1bd13', dark: '#8f6900', ink: '#141200' },
  green: { light: '#56c481', mid: '#1c8a48', dark: '#0a4422', ink: '#fff' },
  grey: { light: '#bcc2ca', mid: '#858c96', dark: '#43484f', ink: '#fff' },
  white: { light: '#ffffff', mid: '#dfe2e6', dark: '#8d939c', ink: '#141200' },
  black: { light: '#6b717b', mid: '#343940', dark: '#14161a', ink: '#fff' },
};
const USUAL = { 25: 'red', 20: 'blue', 15: 'yellow', 10: 'green', 5: 'grey', 2.5: 'black', 1.25: 'grey', 1: 'green', 0.5: 'white' };
export const colourOf = (kg, gear) => gear?.colours?.[kg] ?? (gear?.bumper === false ? 'black' : USUAL[kg]);

/* ---------- the list ---------- */

// Names are English and go through tr() on screen.
export const GEAR = {
  barbell: 'Barbell', ezbar: 'Curl bar', rack: 'Rack or squat stand', smith: 'Smith machine',
  bench: 'Flat bench', incline: 'Adjustable bench', pullup: 'Pull-up bar', dipbars: 'Dip bars', pushboard: 'Push-up board',
  dumbbells: 'Dumbbells', cable: 'Cable machine', bands: 'Bands',
  legpress: 'Leg press', legext: 'Leg extension', legcurl: 'Leg curl', chestm: 'Chest press machine', abductor: 'Hip abduction machine', calfm: 'Calf machine', hyper: 'Back extension bench',
  treadmill: 'Treadmill', bike: 'Exercise bike', rower: 'Rowing machine',
};
export const GEAR_GROUPS = [
  ['Bars and benches', ['barbell', 'ezbar', 'rack', 'bench', 'incline', 'smith']],
  ['Dumbbells and bands', ['dumbbells', 'bands']],
  ['Body weight', ['pullup', 'dipbars', 'pushboard']],
  ['Machines', ['cable', 'legpress', 'legext', 'legcurl', 'abductor', 'chestm', 'calfm', 'hyper']],
  ['Cardio', ['treadmill', 'bike', 'rower']],
];

// The weights on two common adjustable dumbbells.
export const DIALS = {
  ten: [4.5, 6.8, 9.1, 11.3, 13.6, 15.9, 18.1, 20.4, 22.7, 24.9],
  thirteen: [4.5, 5.5, 6.5, 8, 9, 10, 11.5, 13.5, 16, 18, 20.5, 22.5, 24],
};
export const range = (from, to, step) => { const out = []; for (let x = from; x <= to + 1e-9; x += step) out.push(Math.round(x * 100) / 100); return out; };

const plates = p => Object.fromEntries(PLATES.map(kg => [kg, p[kg] ?? 0]));
export const noGear = () => ({ have: [], bar: 20, ezBar: 10, smithBar: 15, plates: plates({}), bumper: true, colours: {}, db: { n: 2, list: range(2, 20, 2) }, stack: { from: 5, to: 100, step: 5 } });

export const PRESETS = {
  gym: { name: 'A full gym', make: () => ({ ...noGear(), have: Object.keys(GEAR).filter(k => k !== 'pushboard'), plates: plates({ 25: 8, 20: 8, 15: 4, 10: 4, 5: 4, 2.5: 4, 1.25: 4 }), db: { n: 2, list: range(2, 40, 2) } }) },
  barbell: { name: 'A barbell at home', make: () => ({ ...noGear(), have: ['barbell', 'rack', 'bench', 'pullup'], plates: plates({ 20: 4, 10: 2, 5: 2, 2.5: 2, 1.25: 2 }) }) },
  dumbbells: { name: 'Dumbbells at home', make: () => ({ ...noGear(), have: ['dumbbells', 'bench'], db: { n: 2, list: range(2, 24, 2) } }) },
  none: { name: 'No equipment', make: noGear },
};

// What a workout can use. An adjustable bench is a flat bench too, and db1, db2 say how many dumbbells there are.
export function owns(gear) {
  const have = new Set(gear.have);
  if (have.has('incline')) have.add('bench');
  if (have.has('dumbbells')) { have.add('db1'); if (gear.db.n > 1) have.add('db2'); }
  return have;
}
export const canDo = (ex, have) => ex.need.some(way => way.every(x => have.has(x)));

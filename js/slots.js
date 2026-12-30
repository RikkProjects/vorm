// The building blocks of a training week: which exercises fit a place in a workout, and the ways to split a week.
import { favour } from './wishes.js';

// For every place, the exercises that fit it, best first. After each | come the ones for when nothing before it is there.
const LISTS = {
  squat: 'squat legpress smsquat fsquat goblet dbsquat boxsquat widesquat pausesquat dbboxsquat sumo | packsquat bandsquat bwsquat chairstand',
  squat2: 'fsquat legpress smsquat pausesquat widesquat boxsquat squat goblet dbsquat dbboxsquat sumo | packsquat bandsquat bwsquat chairstand',
  hinge: 'dead sumodead rdl dbrdl goodm hyper pullthrough slrdl bandrdl | packrdl slide bridge superman',
  hinge2: 'rdl dbrdl goodm hyper pullthrough slrdl bandrdl | packrdl slide bridge superman',
  thrust: 'hipthrust dbthrust pullthrough | onebridge bridge',
  lunge: 'split lunge walklunge stepup bblunge bbsplit',
  glute: 'abductor kickback bandkick sidewalk | sidelift onebridge bridge',
  quads: 'legext lunge stepup split walklunge',
  hams: 'legcurl seatcurl hyper slrdl dbrdl slide bandrdl packrdl | bridge superman',
  hpush: 'bench dbbench smbench chestm onebench pausebench dips floorpress | push highpush bandpress',
  ipush: 'ibench dbibench dbbench chestm onebench pausebench floorpress | pushfeet push highpush bandpress',
  easypush: 'push dips highpush closepush bandpress',
  vpush: 'press seatpress dbpress onepress pushpress | pike pushfeet push highpush',
  hpull: 'row cablerow chestrow dbrow underrow bodyrow bandrow | packrow bandfly | | superman',
  hpull2: 'dbrow chestrow cablerow bodyrow underrow row bandrow | packrow bandfly | | superman',
  vpull: 'chin pulldown pull closepull bandchin negchin pullover bandpull bodyrow | packrow bandfly | | superman',
  vpull2: 'pulldown pull closepull chin bandchin negchin pullover bandpull straightarm bodyrow | packrow bandfly | | superman',
  fly: 'crossover fly ifly | bandpress',
  side: 'latraise cablelat lateral uprow banduprow',
  rear: 'facepull rear cablerear seatrear onerear bandfly',
  traps: 'shrug dbshrug',
  biceps: 'curl hammer icurl bbcurl dbcurl cablecurl ropecurl conc bandcurl | packcurl',
  triceps: 'over pushdown ezover skull ropepush dbskull cgbench kick bandtri | benchdip closepush',
  calves: 'calfm bbcalf calf seatcalf',
  core: 'plank hangknee deadbug cablecrunch hipraise rollout sideplank aircrunch pallof crosscrunch crunch',
  back: 'hyper birddog superman',
  balance: 'balance',
  // For wishes. What you can't do yet comes after an easier version of it.
  pulls: 'pull chin bandchin negchin | pulldown closepull bandpull bodyrow | packrow bandfly | | superman',
  pushes: 'push pushfeet closepush highpush | bandpress',
  jumps: 'jumpsquat hops', smalljump: 'hops',
};
export const PLACES = Object.fromEntries(Object.entries(LISTS).map(([k, l]) => [k, l.split('|').map(x => x.split(' ').filter(Boolean))]));

// What a day can be filled up with once its big lifts are in.
const LEGS = 'lunge thrust hams glute quads calves core', FILL = {
  full: `hpull2 vpull2 easypush fly side rear biceps triceps ${LEGS}`, upper: 'easypush fly side rear biceps triceps traps core', lower: LEGS, legs: LEGS, push: 'easypush fly side triceps core', pull: 'rear biceps traps core',
};
export const fillOf = name => FILL[name.split(':')[0]].split(' ');

/* ---------- the week ---------- */

export const SPLITS = { full: 'Full body', mixed: 'Upper, lower and full body', ul: 'Upper and lower body', ulppl: 'Upper, lower, push, pull, legs', ppl: 'Push, pull, legs' };

// The ways to split a week for this person, the best fit first. A day is its name and its big lifts, most important first.
// :l is the lighter day of a lift that is trained twice.
export function splitsFor({ days, focus = 'even', wishes = [], minutes, sex, goal: aim, level = 1 }) {
  const goal = aim === 'strong' && !level ? 'build' : aim;                          // a second heavy day comes once the lifts are learned
  const n = days.length, hips = focus === 'glutes' || (sex === 'f' && focus === 'even' && goal !== 'strong'), arms = focus === 'upper' || focus === 'arms', hip = hips ? 'thrust' : 'hinge2';
  const topFirst = ([name, ...p]) => (arms ? [name, ...p.filter(x => /push|pull/.test(x)), ...p.filter(x => !/push|pull/.test(x))] : [name, ...p]);
  const A = topFirst(['full:A', 'squat', 'hpush', 'hpull']), B = topFirst(['full:B', hip, 'vpush', 'vpull']);
  const C = topFirst(['full:C', 'hinge', 'hpush:l', 'hpull2', ...(goal === 'strong' ? ['squat2:l'] : [])]), D = topFirst(['full:D', 'lunge', 'ipush', 'vpull2']);
  const up = [['hpush', 'hpull', 'vpush', 'vpull'], ['vpull2', 'hpush:l', 'hpull2', sex === 'f' && focus !== 'upper' ? 'vpush:l' : 'ipush'], ['ipush', 'hpull', 'vpull']], low = hips ? [['squat', 'thrust'], ['hinge', 'lunge'], ['thrust', 'squat2:l']] : [['squat', 'hinge2'], ['hinge', 'squat2:l'], ['lunge', 'hinge2']];
  // Upper and lower days in turn, numbered when there are more of a kind. F is a full body day.
  const turn = letters => { const count = { U: 0, L: 0 }, more = x => [...letters].filter(y => y === x).length > 1; return [...letters].map(x => (x === 'F' ? topFirst(['full', focus === 'glutes' || (hips && letters.length > 3) ? 'thrust' : 'hinge', 'hpush:l', 'hpull2']) : [`${x === 'U' ? 'upper' : 'lower'}${more(x) ? `:${count[x] + 1}` : ''}`, ...(x === 'U' ? up : low)[count[x]++]])); };
  const push = [['push:1', 'hpush', 'vpush'], ['push:2', 'ipush', 'vpush:l']], pull = [['pull:1', 'hpull', 'vpull'], ['pull:2', 'vpull2', 'hpull2']], legs = low.slice(0, 2).map((l, i) => [`legs:${i + 1}`, ...l]), bare = ([name, ...p]) => [name.split(':')[0], ...p];
  const all = {
    2: { full: [['full:A', 'squat', 'hpush', 'hpull', ...(hips ? ['thrust'] : [])], ['full:B', 'hinge', ...(goal === 'strong' ? ['hpush:l', 'vpull', 'vpush'] : ['vpush', 'vpull'])]].map(topFirst) },
    3: { full: [A, B, C], mixed: turn(hips ? 'LUF' : 'ULF') },
    4: { ul: turn(hips ? 'LULU' : 'ULUL'), mixed: turn(hips ? 'LULF' : 'ULUF'), full: [A, B, C, D] },
    5: { ulppl: [...turn('UL'), bare(push[1]), bare(pull[1]), bare(legs[1])], ul: turn(hips ? 'LULUL' : arms ? 'ULULU' : 'ULULF') },
    6: { ppl: [push[0], pull[0], legs[0], push[1], pull[1], legs[1]], ul: turn('ULULUL') },
  }[Math.max(2, Math.min(6, n))];
  const close = days.some((d, i) => days[i + 1] === d + 1), first = n === 3 && close ? 'mixed' : (n === 4 || n === 5) && (focus !== 'even') ? (n === 4 ? 'mixed' : 'ul') : Object.keys(all)[0];
  // The first wish has the last word.
  const wished = week => [...wishes].reverse().reduce((w, x) => favour(w, days, x, minutes), week);
  return [first, ...Object.keys(all).filter(k => k !== first)].map(key => ({ key, days: wished(all[key]) }));
}

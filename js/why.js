// Why a plan looks the way it does: the studies behind it, and which of them matter to this person.
import { EX } from './exercises.js';
import { SPLITS } from './slots.js';
import { setsFor, restFor, splitOf, canJump, canLose } from './coach.js';
import { WISHES, wishesOf, focusOf } from './wishes.js';
import { owns, canDo } from './gear.js';
import { clock } from './logic.js';
import { t, tr, low } from './i18n.js';

// Who wrote it and when, and where to read it.
export const STUDIES = {
  guide: ['American College of Sports Medicine, 2026', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/'],            // 137 reviews, more than 30,000 people
  dose: ['Pelland et al., 2026', 'https://doi.org/10.1007/s40279-025-02344-w'],                                            // 67 studies: sets a week and days a week
  split: ['Ramos-Campo et al., 2024', 'https://pubmed.ncbi.nlm.nih.gov/38595233/'],                                         // 14 studies: full body against splits
  vary: ['Kassiano et al., 2022', 'https://pubmed.ncbi.nlm.nih.gov/35438660/'],                                             // changing exercises
  close: ['Robinson et al., 2024', 'https://doi.org/10.1007/s40279-024-02069-2'],                                           // reps left in the tank
  rest: ['Singer et al., 2024', 'https://doi.org/10.3389/fspor.2024.1429789'],                                              // rest between sets
  keep: ['Roth et al., 2022', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9012799/'],                                         // sets a week while eating less
  deficit: ['Murphy and Koehler, 2022', 'https://pubmed.ncbi.nlm.nih.gov/34623696/'],                                       // strength and muscle while eating less
  sexes: ['Refalo et al., 2025', 'https://peerj.com/articles/19042/'],                                                      // muscle growth in women and men
  between: ['Nuckols et al., 2026', 'https://peerj.com/articles/20542/'],                                                   // recovery between sets in women and men
  cycle: ['Colenso-Semple et al., 2023', 'https://doi.org/10.3389/fspor.2023.1054542'],                                     // training around the menstrual cycle
  bones: ['Watson et al., 2018', 'https://pubmed.ncbi.nlm.nih.gov/28975661/'],                                              // LIFTMOR: heavy lifting after the menopause
  glutes: ['Plotkin et al., 2023', 'https://doi.org/10.3389/fphys.2023.1279170'],                                           // squats against hip thrusts
  arms: ['Brandão et al., 2020', 'https://pubmed.ncbi.nlm.nih.gov/32149887/'],                                              // presses with and without triceps work
  old: ['World Health Organization, 2020', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/'],                            // strength and balance from 65 on
  recomp: ['Barakat et al., 2020', 'https://doi.org/10.1519/SSC.0000000000000584'],                                         // losing fat and building muscle at the same time
  steady: ['Milanović et al., 2015', 'https://doi.org/10.1007/s40279-015-0365-0'],                                          // 28 trials: intervals against steady cardio
  rounds: ['Wen et al., 2019', 'https://pubmed.ncbi.nlm.nih.gov/30733142/'],                                                // 53 studies: how long the hard parts should be
  both: ['Schumann et al., 2022', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/'],                                     // 43 studies: cardio next to strength training
  run: ['Llanos-Lagos et al., 2024', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11052887/'],                                 // strength training and jumps for runners
  jump: ['Markovic, 2007', 'https://pubmed.ncbi.nlm.nih.gov/17347316/'],                                                    // 26 studies: jump training and jump height
  desk: ['Jones et al., 2024', 'https://pubmed.ncbi.nlm.nih.gov/38219373/'],                                                // 8 trials: strength training against neck pain
  spot: ['Ramirez-Campillo et al., 2022', 'https://doi.org/10.5114/hm.2022.110373'],                                        // 13 studies: losing fat in one place
};

// What you picked but can't do yet, because of your equipment or your body, as { title, text }.
const HANG = ['pull', 'chin', 'bandchin', 'negchin'], BENCH = ['bench', 'smbench', 'pausebench', 'dbbench', 'onebench', 'chestm', 'floorpress'];
export function missing({ profile, plan, gear }) {
  const got = new Set(plan.week.flatMap(d => d.items ?? []).map(i => i.id)), none = list => !list.some(id => got.has(id)), picked = wishesOf(profile), out = [];
  if (picked.includes('pullup') && none(HANG)) out.push({ title: tr(WISHES.pullup), text: canDo(EX.negchin, owns(gear)) ? t`Pulling up your whole body is too hard for now. Rows and similar exercises build the muscles for it first.` : t`Pull-ups need a bar to hang from. Until you have one, other exercises train the same muscles.` });
  if (picked.includes('bench') && none(BENCH)) out.push({ title: tr(WISHES.bench), text: t`The bench press needs a bench and weights. Until you have them, push-ups train the same muscles.` });
  if (picked.includes('jump') && !canJump(profile)) out.push({ title: tr(WISHES.jump), text: t`Every landing puts a lot of weight on your knees and ankles. So your plan makes your legs stronger first and leaves the jumps out for now.` });
  return out;
}

// The reasons that fit this person and this plan, as { title, text, from }.
export function reasonsFor(s) {
  const { profile: p, plan, gear } = s, out = [], say = (title, text, ...from) => out.push({ title, text, from });
  const days = plan.week.filter(d => d.items?.length), all = days.flatMap(d => d.items.map(i => EX[i.id])), has = f => all.some(f), f = p.sex === 'f', even = focusOf(p) === 'even', sets = setsFor(p), rest = restFor(p);
  const twice = ['chest', 'upper-back', 'quadriceps', 'hamstring', 'gluteal'].every(m => days.filter(d => d.items.reduce((n, i) => n + (EX[i.id].works[m] ?? 0) * i.sets, 0) >= 1).length > 1);
  const wishes = wishesOf(p), names = list => wishes.filter(w => list.includes(w)).map(w => low(tr(WISHES[w]))).join(', ');

  // Your goal.
  if (p.goal === 'lose') say(t`Enough sets to keep your muscle`, `${t`When you eat less, hard sets keep your muscle. There are only a few studies on how many you need. In those, people who did ten or more a week for each muscle lost little or no muscle.`} ${p.level ? t`Your plan aims for about ${sets}, and you can still get stronger.` : t`You are new to lifting, so about ${sets} are enough at first, and you can still get stronger.`}`, 'keep', 'deficit');
  if (p.goal === 'recomp') say(t`Losing fat and building muscle at once`, `${t`This works, also for people who already lift. It is easiest when you are new to lifting or have more fat to lose. In the studies, people who ate about 500 kcal a day less than they burned stopped building muscle.`} ${canLose(p) ? t`So you eat only a little less.` : t`You are already light, so you eat about what you burn.`}`, 'recomp', 'deficit');
  if (p.goal === 'build') say(t`Enough sets to grow`, t`Muscle grows more with more sets, but each extra set adds less. Your plan aims for about ${sets} a week for each big muscle. A set counts as half for the muscles that only help.`, 'dose', 'guide');
  if (p.goal === 'strong') say(t`Heavy sets first, and more than once a week`, t`You get strong with heavy sets early in the workout. A few for each exercise are enough, and they work better spread over two days. So your main exercises come back later in the week with a little less weight.`, 'guide', 'dose');
  if (p.goal === 'stamina') say(t`Intervals and easy cardio`, t`Both improve your stamina. Intervals do a little more, above all when the hard parts last two minutes or longer. So you start with short ones and work up to four times four minutes.`, 'steady', 'rounds');
  if (p.goal === 'fit') say(t`Enough, and no more`, t`About ${sets} hard sets a week for each big muscle give you most of the strength. More would add a little, but your goal doesn't need it.`, 'dose', 'guide');
  if (p.goal === 'stamina' || wishes.includes('run')) say(t`Cardio and strength go together`, t`In 43 studies, people who did both got about as strong and built about as much muscle as people who only lifted.`, 'both');

  // Your focus.
  if (names(LIFTS)) say(t`Practice for what you want to get better at`, t`You get stronger at an exercise when you do it early in the workout and more than once a week. So this comes first and returns later in the week: ${names(LIFTS)}.`, 'guide', 'dose');
  if (names(PARTS)) say(t`More sets where you want them`, t`Muscle grows more with more sets, but there is only room for so many in a week. The extra ones go to your ${names(PARTS)}. The rest of your body still gets enough.`, 'dose');
  if (wishes.includes('core')) say(t`Your core`, t`Core exercises make your middle stronger, but they don't burn belly fat in particular. In 13 studies, training one arm or leg didn't burn more fat there than on the other side. Fat comes off all over your body when you eat less than you burn.`, 'spot');
  if (wishes.includes('desk')) say(t`For long days at a desk`, t`In eight small studies with office workers, strength training for the neck, shoulders and upper back eased neck pain. So your plan has more of that, and more for your core. If the pain stays, see a doctor or a physiotherapist.`, 'desk');
  if (wishes.includes('run')) say(t`Strength for running`, t`When runners train with heavy weights and jumps, they need less energy at the same speed. So your plan has heavy leg exercises, calf raises and small jumps alongside your runs.`, 'run');
  if (wishes.includes('jump') && canJump(p)) say(t`Jumps while your legs are fresh`, t`In 26 studies, people who trained jumps jumped about 5 to 9% higher. Make every jump as high as you can, and rest before the next set.`, 'jump');
  for (const m of missing(s)) say(m.title, m.text);

  // What everyone's plan is built on, and what differs between people.
  if (twice) say(t`Every big muscle twice a week`, t`Your chest, back, legs and glutes are trained on at least two days a week. That is what the newest guidelines recommend. They are based on 137 reviews with more than 30,000 people.`, 'guide');
  else say(t`The most important exercises first`, t`The guidelines recommend training every big muscle twice a week. ${days.length} workouts of ${p.minutes} minutes are too short for that, so your plan covers what matters most.`, 'guide');
  if (f) say(t`What is different for women`, even ? t`In percentage terms, women and men build muscle equally fast, so the main exercises are the same: squats, deadlifts, presses and rows. Your plan also has more glute and hamstring work, shorter rests, and starting weights worked out for women. If you want something else, change the focus.` : BASE(), 'sexes');
  else if (p.sex === 'm') say(t`What is different for men`, even ? t`In percentage terms, women and men build muscle equally fast, so the main exercises are the same: squats, deadlifts, presses and rows. Your plan has a little more chest and arm work, longer rests, and starting weights worked out for men. If you want something else, change the focus.` : BASE(), 'sexes');

  if (has(L => L.p === 'thrust') && has(L => L.p === 'squat')) say(t`Squats and hip thrusts`, t`Both build your glutes about equally well. Squats also build your thighs, so your plan has both.`, 'glutes');
  if (f && p.age >= 50) say(t`Heavy enough for your bones`, t`After menopause bones get thinner, and heavy lifting works against that. In one study, women around 65 lifted heavy twice a week for eight months with a trainer, and the bones in their spine got denser. That is why your plan keeps squats, deadlifts and overhead presses. If you have osteoporosis, ask your doctor first and learn the exercises with a trainer.`, 'bones');
  if (p.age >= 65) say(t`Balance in every workout`, t`From 65 on, strength and balance exercises are recommended on three days a week, because they prevent falls.`, 'old');
  if (p.age >= 60) say(t`Up fast, down slowly`, t`Getting up fast trains the power you need on stairs or when you trip. So push up as fast as you can with control, and take your time on the way down.`, 'guide');
  if (has(L => L.iso && (L.works.biceps === 1 || L.works.triceps === 1))) say(t`A few exercises just for your arms`, t`In a ten-week study, the bench press alone left part of the triceps behind. So your arms get a few exercises of their own.`, 'arms');

  if (f) say(t`Shorter rests`, t`Women seem to recover faster between sets. In one study with sets of five and 90 seconds of rest, they managed almost twice as many bench press reps as men. You rest ${clock(rest.restMain)} after a heavy set and ${clock(rest.restOther)} after the others.`, 'between');
  else say(t`Enough rest`, t`Resting for more than a minute is a little better for building muscle. Beyond 90 seconds the studies found no extra gain. After heavy sets you rest ${clock(rest.restMain)}, so the next set is just as strong.`, 'rest');
  say(t`Stop with one or two reps left`, t`For strength it hardly matters how close you get to your limit. For muscle, closer is better. With one or two reps left you are close enough, and your form stays good.`, 'close');
  say(t`The main exercises stay, others change`, t`Keep the main exercises for twelve weeks, so you get good at them and see your weights go up. Swapping some of the others now and then helps a little. Changing everything all the time does the opposite.`, 'vary');
  if (p.days.length > 2) say(t`Full body or a split`, t`With the same number of sets, both build the same muscle and strength, so choose what you like. Right now you have: ${low(tr(SPLITS[splitOf(p, gear).key]))}.`, 'split');
  if (f && p.age < 50) say(t`Your cycle`, t`There is no good evidence that planning your training around your cycle builds more strength or muscle. Train as planned, and go lighter on days when you feel bad.`, 'cycle');
  return out;
}
const LIFTS = ['pullup', 'pushup', 'bench', 'squat', 'dead'], PARTS = ['glutes', 'upper', 'arms'];
const BASE = () => t`In percentage terms, women and men build muscle equally fast, so the main exercises are the same: squats, deadlifts, presses and rows. What differs are your focus, your rests and your starting weights.`;

// Why a plan looks the way it does: the studies behind it, and which of them matter to this person.
import { EX } from './exercises.js';
import { SPLITS } from './slots.js';
import { setsFor, restFor, focusOf, splitOf } from './coach.js';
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
};

// The reasons that fit this person and this plan, as { title, text, from }.
export function reasonsFor(s) {
  const { profile: p, plan, gear } = s, out = [], say = (title, text, ...from) => out.push({ title, text, from });
  const days = plan.week.filter(d => d.items?.length), all = days.flatMap(d => d.items.map(i => EX[i.id])), has = f => all.some(f), f = p.sex === 'f', focus = focusOf(p), sets = setsFor(p), rest = restFor(p), lift = f && focus === 'even';
  const twice = ['chest', 'upper-back', 'quadriceps', 'hamstring', 'gluteal'].every(m => days.filter(d => d.items.reduce((n, i) => n + (EX[i.id].works[m] ?? 0) * i.sets, 0) >= 1).length > 1);

  if (twice) say(t`Every big muscle twice a week`, t`Your chest, back, thighs and glutes each work on at least two days. That is what the newest guidelines advise. They sum up 137 reviews with more than 30,000 people.`, 'guide');
  else say(t`The big lifts come first`, t`The guidelines advise two days a week for every big muscle. ${days.length} days of ${p.minutes} minutes don't quite leave room for that, so the plan covers what matters most.`, 'guide');

  if (p.goal === 'lose') say(t`Enough sets to keep your muscle`, `${t`While you eat less, hard sets are what keeps your muscle. There are only a few studies on how many it takes. In them, people who did ten or more a week for each muscle lost little or none of it.`} ${p.level ? t`Your plan aims for about ${sets}. Your strength can still go up.` : t`You are new to lifting, so about ${sets} will do at first. Your strength can still go up.`}`, 'keep', 'deficit');
  if (p.goal === 'build') say(t`Enough sets to grow`, t`Muscle grows more with more sets, but every further set adds less. Your plan aims for about ${sets} a week for each big muscle. A set counts half for the muscles that only help.`, 'dose', 'guide');
  if (p.goal === 'strong') say(t`Heavy lifts first, and more than once a week`, t`Strength comes from heavy sets early in the workout. A few for each lift are enough, and they work better spread over two days. So your main lifts come back later in the week, a little lighter.`, 'guide', 'dose');
  if (p.goal === 'fit') say(t`Enough, and no more`, t`About ${sets} hard sets a week for each big muscle bring most of the strength. More would add a little, and you don't need it for your goal.`, 'dose', 'guide');

  if (f) say(t`What is different for women`, lift ? t`Your muscles grow as fast as a man's, in percent, so the backbone is the same: squats, deadlifts, presses and rows. On top, your plan aims for more glute and hamstring work, your rests are shorter, and your first weights are worked out for women. If that isn't what you want, change what you train most.`
    : t`Your muscles grow as fast as a man's, in percent, so the backbone is the same: squats, deadlifts, presses and rows. What differs is what you want most, how long you rest, and your first weights.`, 'sexes');
  else if (p.sex === 'm') say(t`What is different for men`, focus === 'even' ? t`A woman's muscles grow just as fast, in percent, so both plans share a backbone: squats, deadlifts, presses and rows. Yours aims for a little more chest and arm work, your rests are longer, and your first weights are worked out for men. If that isn't what you want, change what you train most.`
    : t`A woman's muscles grow just as fast, in percent, so both plans share a backbone: squats, deadlifts, presses and rows. What differs is what you want most, how long you rest, and your first weights.`, 'sexes');

  if (has(L => L.p === 'thrust') && has(L => L.p === 'squat')) say(t`Squats and hip thrusts`, t`Both grow your glutes about equally. Squats grow your thighs as well, so the plan has both.`, 'glutes');
  if (f && p.age >= 50) say(t`Heavy enough for your bones`, t`After the menopause bones get thinner, and heavy lifting works against that. In one study, women around 65 lifted heavy twice a week for eight months with a trainer, and their spines got denser. That is why squats, deadlifts and overhead presses stay in your plan. With osteoporosis, ask your doctor first and learn the lifts from a trainer.`, 'bones');
  if (p.age >= 65) say(t`Balance every time`, t`From 65 on, strength and balance work on three days a week is recommended, because it prevents falls.`, 'old');
  if (p.age >= 60) say(t`Up fast, down slowly`, t`Standing up fast trains the power you need on stairs, or to catch yourself when you trip. So push up as fast as you can with control, and take your time on the way down.`, 'guide');
  if (has(L => L.iso && (L.works.biceps === 1 || L.works.triceps === 1))) say(t`A few exercises just for your arms`, t`In a ten-week study the bench press alone left part of the triceps behind. So your arms get a little work of their own.`, 'arms');

  if (f) say(t`Shorter rests`, t`Women seem to recover faster between sets. In one study with sets of five and 90 seconds of rest, they got nearly twice as many bench press reps as men before they had to stop. You rest ${clock(rest.restMain)} after a heavy set and ${clock(rest.restOther)} after the others.`, 'between');
  else say(t`Rest long enough`, t`Resting more than a minute is a little better for muscle. Past 90 seconds the studies found no further gain. Heavy lifts get ${clock(rest.restMain)}, so the next set is as strong as the last.`, 'rest');
  say(t`Stop with one or two reps left`, t`For strength it hardly matters how close to your limit you go. For muscle, closer is better. One or two reps left is close, and your form stays clean.`, 'close');
  say(t`The big lifts stay, the small ones change`, t`Keep the big lifts for twelve weeks, so you get good at them and see them go up. New small exercises now and then help a little. Changing everything all the time does the opposite.`, 'vary');
  if (p.days.length > 2) say(t`Full body or a split`, t`With the same number of sets, both build the same muscle and strength, so choose the one you like. Yours is now: ${low(tr(SPLITS[splitOf(p, gear).key]))}.`, 'split');
  if (f && p.age < 50) say(t`Your cycle`, t`There is no good evidence that planning around your cycle builds more strength or muscle. Train as planned, and go lighter on a day you feel bad.`, 'cycle');
  return out;
}

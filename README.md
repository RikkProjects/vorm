# Vorm

A workout and food tracker that builds the plan around you: your body, your goal, your days and the equipment you own. It is a web app that installs on an iPhone Home Screen and works offline. There are no accounts and no server: everything you log stays on the phone. In English, Estonian and Russian.

**Open it:** https://rikkprojects.github.io/vorm/

**See it with sample data:** https://rikkprojects.github.io/vorm/?demo

## Put it on your iPhone

1. Open https://rikkprojects.github.io/vorm/ in **Safari**.
2. Tap the **three lines** next to the address, then **Share**. On iOS 26 it is the three dots on the right. Older iPhones show Share right away.
3. Tap **View More**, then **Add to Home Screen**.
4. Leave **Open as Web App** on and tap **Add**.
5. Open Vorm from its icon and answer the questions there. From now on use the icon, not Safari: the two keep separate data.

There is a [short video](video/install-en.mp4) of these steps. In the app it is behind the **?** at the top of the first screen, in English, Estonian and Russian.

**On Android:** open the link in Chrome, then the browser menu, **Install and create shortcut** and **Install**. Everything works there too, except the import from Apple Health.

Is there an empty strip under the menu? That is an iPhone bug with apps from the Home Screen. Vorm works around it, but an icon added before version 4 may need to be added again. **Save a backup first** (your profile, then Save a backup), delete the icon, add it again and restore the backup.

## What it does

- **Profile and plan.** A few short questions, then a training week with exercises, sets, reps and weights that fit your answers. Change an answer later and it offers a new plan. Several people can share one phone, each with their own profile.
- **Training days.** Take a day out, add one, move or swap days, or change how long a workout takes. Your workouts stay. The other days make up for what would be missing, and before anything is saved Vorm shows what changes, whether every big muscle still gets enough, and which muscles get less.
- **Your goal.** Six main goals: lose fat and keep muscle, lose fat and build muscle, build muscle, get stronger, improve stamina, or stay healthy. On top of that you can pick up to two things to focus on: glutes and legs, the upper body, shoulders and arms, your core, pull-ups, push-ups, the bench press, squat or deadlift, long days at a desk, running or jumping higher.
- **Exercises.** Vorm knows 138, each with a drawing and how to do it. Swap any of them, choose how to split the week, or ask for other exercises.
- **Cardio.** Brisk walks, easy runs, rides or rows on your free days, and intervals with their own timer.
- **Why this plan.** Every plan shows how many sets each muscle gets in a week next to what your goal asks for, and the studies behind it, with links.
- **Your weights.** Count your own plates from 0.5 to 25 kg, with your bars and dumbbells. Vorm only asks for weights you can load, and shows which plates go on each side. The page of an exercise lists all the plates to get ready before you start. If yours have other colours, give every plate its own.
- **Workouts.** Every set climbs on its own. When a set has earned the next weight, it moves up. The last five seconds of a rest are counted down with short notes, and a longer one says go. There are three sounds to choose from.
- **How it went.** After a workout you see whether you stayed within the time, how long your rests really were, where you went over and before which set, and which sets went better or worse than planned.
- **Food.** Write what you ate, like "4 pancakes with strawberry jam", and Vorm works out the calories and what is left for the day. Open meals show ideas in an outline, and they only count once you add them. Didn't eat lunch? Clear it or mark it as not eaten, and it stays empty at 0 kcal. There are about 680 foods with real portion sizes, a barcode scanner, and packaged foods from Open Food Facts.
- **Feedback on food.** It only looks at what you really ate: how the day is going, how it went, and your average over the last seven days. After a meal you didn't have, the ideas for the next ones get bigger portions.
- **Progress.** Weight trend, food, strength, weekly muscle volume, records, and a weekly check-in that tells you whether to eat more, less or the same. Once 7 of the last 14 days are complete, the check-in compares your weight with what you really ate, not just with your target.
- **Music.** A slim row on top of the workout. Spotify can be controlled right there. Other apps open with one tap.
- **Apple Health.** Steps and weight come in through a Shortcut and one tap on Paste. A web app can't read Health by itself.

## How a plan is built

The big lifts come first and stay for twelve weeks, so you can see them go up. The rest of the time goes to the exercises that bring each muscle closest to its weekly number of sets.

| Rule | Source |
| --- | --- |
| Every big muscle on at least two days, heavy lifts early in the workout | [American College of Sports Medicine, 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/) |
| 10 to 17 hard sets a week for each big muscle to build, 9 to 15 to build while losing fat, 8 to 13 to keep it while losing fat, 8 to 12 for strength, 6 to 10 for stamina or to stay healthy. More experience, more sets. A set counts half for the muscles that only help | [Pelland et al., 2026](https://doi.org/10.1007/s40279-025-02344-w), [Roth et al., 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9012799/), [Murphy and Koehler, 2022](https://pubmed.ncbi.nlm.nih.gov/34623696/) |
| Full body or a split: your choice, the result is the same | [Ramos-Campo et al., 2024](https://pubmed.ncbi.nlm.nih.gov/38595233/) |
| Stop with one or two reps left | [Robinson et al., 2024](https://doi.org/10.1007/s40279-024-02069-2) |
| Rest at least 60 to 75 seconds, longer after heavy sets | [Singer et al., 2024](https://doi.org/10.3389/fspor.2024.1429789) |
| New small exercises now and then, not all the time | [Kassiano et al., 2022](https://pubmed.ncbi.nlm.nih.gov/35438660/) |
| Some work just for the arms | [Brandão et al., 2020](https://pubmed.ncbi.nlm.nih.gov/32149887/) |
| Lose fat and build muscle at once: eat no more than 10% less than you burn | [Barakat et al., 2020](https://doi.org/10.1519/SSC.0000000000000584), [Murphy and Koehler, 2022](https://pubmed.ncbi.nlm.nih.gov/34623696/) |
| Stamina: intervals on one or two days, growing from 6 times one minute to 4 times four, and one easy day | [Milanović et al., 2015](https://doi.org/10.1007/s40279-015-0365-0), [Wen et al., 2019](https://pubmed.ncbi.nlm.nih.gov/30733142/) |
| Cardio next to lifting, because it costs no muscle and no maximal strength | [Schumann et al., 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/) |

**A focus** moves things around inside that week. An exercise you want to get better at comes first and returns on a second day. A part of the body you want to train more gets more of the sets. Running adds heavy leg work, calf raises, small jumps and easy runs ([Llanos-Lagos et al., 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11052887/)). Jumping higher adds jumps while the legs are fresh ([Markovic, 2007](https://pubmed.ncbi.nlm.nih.gov/17347316/)), but not from 65 on or for people who are heavy for their height, because every landing loads the knees. Long days at a desk add work for the upper back, the shoulders and the core ([Jones et al., 2024](https://pubmed.ncbi.nlm.nih.gov/38219373/)). Core work makes the core stronger, and Vorm says plainly that it doesn't burn belly fat in particular ([Ramirez-Campillo et al., 2022](https://doi.org/10.5114/hm.2022.110373)).

**Women and men** get the same backbone of squats, deadlifts, presses and rows, because in percentage terms muscle grows equally fast ([Refalo et al., 2025](https://peerj.com/articles/19042/)). A woman's plan aims for more glute and hamstring work, with both squats and hip thrusts ([Plotkin et al., 2023](https://doi.org/10.3389/fphys.2023.1279170)), and has shorter rests ([Nuckols et al., 2026](https://peerj.com/articles/20542/)). A man's plan aims for a little more chest and arm work. First weights are worked out for each. That is only where it starts: anyone can choose another focus. Plans don't follow the menstrual cycle, because there is no good evidence that it helps ([Colenso-Semple et al., 2023](https://doi.org/10.3389/fspor.2023.1054542)).

**Age:** women from 50 on who have lifted before keep heavy squats, deadlifts and overhead presses, for their bones ([Watson et al., 2018](https://pubmed.ncbi.nlm.nih.gov/28975661/)). From 65 on every workout ends with balance ([World Health Organization, 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/)).

## Good to know

- **Sharing it:** just send the link. Every phone keeps its own data, so nobody sees what anybody else logs. Updates reach everyone. On an iPhone it has to be added to the Home Screen before answering the questions. The first screen says so, and the **?** there plays a short video of how.
- **Backups:** your profile, then **Save a backup**. Do it every week or two. Deleting the app from the Home Screen deletes its data.
- **Rest timer:** its sounds play next to your music, as long as Vorm is open on the screen. Tap one in the profile to hear it. An iPhone pauses web apps in the background and when the screen is locked, so it can't alert you then. The screen stays on during a workout.
- **No sound on an iPhone?** Silent mode mutes web apps, although your music plays on. Turn silent mode off, or turn on **Play in silent mode too** in the profile. iPhones don't let a web app have both, so with that on, music from other apps stops.
- **Time feedback** comes from when you tick off each set, so tick them off as you go. Workouts from before version 7 have none.
- **Spotify:** needs Premium and a free Client ID from https://developer.spotify.com/dashboard. The steps are in the app. The ID and the sign-in stay on the phone where you entered them, so they are not part of the app that others open. An ID like that works for its owner and up to five more people, so a public release needs Spotify's approval.
- **What leaves the phone:** a search for packaged foods or a scanned barcode goes to Open Food Facts, and Spotify's own controls go to Spotify. Nothing else.

## Changing it

There is no build step: the files here are the app.

| Want to change | File |
| --- | --- |
| Exercises and how to do them | `js/exercises.js` |
| How a plan is put together and adapted to other days, food targets | `js/coach.js` |
| The pages for changing the training days | `js/days.js` |
| Splits, and which exercises suit which place in the week | `js/slots.js` |
| What people can focus on, and what that changes | `js/wishes.js` |
| The reasons and studies shown in the app | `js/why.js` |
| Next-weight rule, check-in rule | `js/logic.js` |
| Which weights and plates are possible | `js/loads.js`, `js/gear.js` |
| Plate colours | `js/colours.js`, and the usual ones in `js/gear.js` |
| Feedback on time and reps | `js/pace.js`, `js/summary.js` |
| Sounds of the rest timer | `js/sound.js` |
| Feedback on food, and which ideas fit | `js/diet.js` |
| Foods and portions | `js/foods.js` |
| How a sentence becomes a meal | `js/eat.js` |
| Estonian and Russian texts | `js/lang/et.js`, `js/lang/ru.js` |
| How to add Vorm to the Home Screen, with the videos | `js/install.js`, `video/` |
| Colours and layout | `app.css` |
| Pictures of the bar and the equipment | `tools/pictures` |

After any change, raise `VERSION` by one in `sw.js` and push to `main`. GitHub updates the site in a minute or two, and the phone shows it the second time you open the app. A new file also goes into the list in `sw.js`, except the videos: they are only loaded when someone opens them.

Run it locally with `npm start`. `npm test` checks the training rules, thousands of generated plans and changed weeks, the food list, the feedback on food, sentences in three languages, both translations and old saved data.

## Credits

- **Food values:** USDA FNDDS 2019–2020 and National Nutrient Database SR28 (public domain), typical labels of Estonian products, and home recipes worked out from their ingredients.
- **Packaged foods:** [Open Food Facts](https://world.openfoodfacts.org), Open Database License. The data comes from volunteers.
- **Exercise drawings:** Everkinetic, CC BY-SA 4.0, restyled, and about twenty new ones put together from their parts. **Muscle map:** Hicham El Abbassi, MIT. **Icons:** Lucide, ISC, and Phosphor, MIT. **Bar, plates and equipment:** made for Vorm in Blender.
- **Fonts:** Archivo and Golos Text, SIL Open Font License (`fonts/`). **UI library:** Preact and htm (`vendor/LICENSES.txt`).

Vorm is a training and food log, not medical advice.

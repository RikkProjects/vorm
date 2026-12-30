# Vorm

A workout and food tracker that builds the plan around you: your body, your goal, your days and the equipment you own. It is a web app that installs on an iPhone Home Screen and works offline. There are no accounts and no server: everything you log stays on the phone. In English, Estonian and Russian.

**Open it:** https://rikkprojects.github.io/vorm/

**See it with sample data:** https://rikkprojects.github.io/vorm/?demo

## Put it on your iPhone

1. Open https://rikkprojects.github.io/vorm/ in **Safari**.
2. Tap **Share**. If you don't see it, tap the page menu button in the address bar first, then **Share**.
3. Scroll down, tap **Add to Home Screen**, make sure **Open as Web App** is on, and tap **Add**.
4. Open Vorm from its icon. From now on use the icon, not Safari: the two keep separate data.

Is there an empty strip under the menu? That is an iPhone bug with apps from the Home Screen. Vorm works around it, but an icon added before version 4 may need to be added again. **Save a backup first** (your profile, then Save a backup), delete the icon, add it again and restore the backup.

## What it does

- **Profile and plan.** Six short questions, then a training week with exercises, sets, reps and weights that fit your answers. Choose how to split the week and what you want to train most, or ask for other exercises. Vorm knows 138, each with a drawing and how to do it. Change an answer later and it offers a new plan. Several people can share one phone, each with their own profile.
- **Why this plan.** Every plan shows how many sets each muscle gets in a week next to what your goal asks for, and the studies behind it, with links.
- **Your weights.** Count your own plates from 0.5 to 25 kg, with your bars and dumbbells. Vorm only asks for weights you can load, and shows which plates go on each side.
- **Workouts.** Every set climbs on its own. When a set has earned the next weight, it moves up.
- **Food.** Write what you ate, like "4 pancakes with strawberry jam", and Vorm works out the calories and what is left for the day. There are about 680 foods with real portion sizes, a barcode scanner, and packaged foods from Open Food Facts.
- **Progress.** Weight trend, strength, weekly muscle volume, records, and a weekly check-in that tells you whether to eat more, less or the same.
- **Music.** A slim row on top of the workout. Spotify can be controlled right there. Other apps open with one tap.
- **Apple Health.** Steps and weight come in through a Shortcut and one tap on Paste. A web app can't read Health by itself.

## How a plan is built

The big lifts come first and stay for twelve weeks, so you can see them go up. The rest of the time goes to the exercises that bring each muscle closest to its weekly number of sets.

| Rule | Source |
| --- | --- |
| Every big muscle on at least two days, heavy lifts early in the workout | [American College of Sports Medicine, 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/) |
| 10 to 17 hard sets a week for each big muscle to build, 8 to 13 to keep it while losing fat, 8 to 12 for strength, 6 to 10 to stay fit. More experience, more sets. A set counts half for the muscles that only help | [Pelland et al., 2026](https://doi.org/10.1007/s40279-025-02344-w), [Roth et al., 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9012799/), [Murphy and Koehler, 2022](https://pubmed.ncbi.nlm.nih.gov/34623696/) |
| Full body or a split: your choice, the result is the same | [Ramos-Campo et al., 2024](https://pubmed.ncbi.nlm.nih.gov/38595233/) |
| Stop with one or two reps left | [Robinson et al., 2024](https://doi.org/10.1007/s40279-024-02069-2) |
| Rest at least 60 to 75 seconds, longer after heavy sets | [Singer et al., 2024](https://doi.org/10.3389/fspor.2024.1429789) |
| New small exercises now and then, not all the time | [Kassiano et al., 2022](https://pubmed.ncbi.nlm.nih.gov/35438660/) |
| Some work just for the arms | [Brandão et al., 2020](https://pubmed.ncbi.nlm.nih.gov/32149887/) |

**Women and men** get the same backbone of squats, deadlifts, presses and rows, because muscle grows equally fast in percent ([Refalo et al., 2025](https://peerj.com/articles/19042/)). A woman's plan aims for more glute and hamstring work, with both squats and hip thrusts ([Plotkin et al., 2023](https://doi.org/10.3389/fphys.2023.1279170)), and has shorter rests ([Nuckols et al., 2026](https://peerj.com/articles/20542/)). A man's plan aims for a little more chest and arm work. First weights are worked out for each. That is only where it starts: anyone can choose to train glutes and legs, the upper body or the arms most. Plans don't follow the menstrual cycle, because there is no good evidence that it helps ([Colenso-Semple et al., 2023](https://doi.org/10.3389/fspor.2023.1054542)).

**Age:** women from 50 on who have lifted before keep heavy squats, deadlifts and overhead presses, for their bones ([Watson et al., 2018](https://pubmed.ncbi.nlm.nih.gov/28975661/)). From 65 on every workout ends with balance ([World Health Organization, 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/)).

## Good to know

- **Backups:** your profile, then **Save a backup**. Do it every week or two. Deleting the app from the Home Screen deletes its data.
- **Rest timer:** it beeps while the app is open and the phone is unmuted. An iPhone pauses web apps when the screen is locked, so it can't alert you then. The screen stays on during a workout.
- **Spotify:** needs Premium and a free Client ID from https://developer.spotify.com/dashboard. The steps are in the app. An ID like that works for its owner and up to five more people, so a public release needs Spotify's approval.
- **What leaves the phone:** a search for packaged foods or a scanned barcode goes to Open Food Facts, and Spotify's own controls go to Spotify. Nothing else.

## Changing it

There is no build step: the files here are the app.

| Want to change | File |
| --- | --- |
| Exercises and how to do them | `js/exercises.js` |
| How a plan is put together, food targets | `js/coach.js` |
| Splits, and which exercises suit which place in the week | `js/slots.js` |
| The reasons and studies shown in the app | `js/why.js` |
| Next-weight rule, check-in rule | `js/logic.js` |
| Which weights and plates are possible | `js/loads.js`, `js/gear.js` |
| Foods and portions | `js/foods.js` |
| How a sentence becomes a meal | `js/eat.js` |
| Estonian and Russian texts | `js/lang/et.js`, `js/lang/ru.js` |
| Colours and layout | `app.css` |
| Pictures of the bar and the equipment | `tools/pictures` |

After any change, raise `VERSION` by one in `sw.js` and push to `main`. GitHub updates the site in a minute or two, and the phone shows it the second time you open the app. A new file also goes into the list in `sw.js`.

Run it locally with `npm start`. `npm test` checks the training rules, 19,200 generated plans, the food list, sentences in three languages, both translations and old saved data.

## Credits

- **Food values:** USDA FNDDS 2019–2020 and National Nutrient Database SR28 (public domain), typical labels of Estonian products, and home recipes worked out from their ingredients.
- **Packaged foods:** [Open Food Facts](https://world.openfoodfacts.org), Open Database License. The data comes from volunteers.
- **Exercise drawings:** Everkinetic, CC BY-SA 4.0, restyled, and about twenty new ones put together from their parts. **Muscle map:** Hicham El Abbassi, MIT. **Icons:** Lucide, ISC, and Phosphor, MIT. **Bar, plates and equipment:** made for Vorm in Blender.
- **Fonts:** Archivo and Golos Text, SIL Open Font License (`fonts/`). **UI library:** Preact and htm (`vendor/LICENSES.txt`).

Vorm is a training and food log, not medical advice.

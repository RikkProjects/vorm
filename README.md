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

- **Profile and plan.** Six short questions, then a training week with exercises, sets, reps and weights that fit your answers. Change an answer later and Vorm offers a new plan. Several people can share one phone, each with their own profile.
- **Your weights.** Count your own plates from 0.5 to 25 kg, with your bars and dumbbells. Vorm only asks for weights you can load, and shows which plates go on each side.
- **Workouts.** Every set climbs on its own. When a set has earned the next weight, it moves up.
- **Food.** Write what you ate, like "4 pancakes with strawberry jam", and Vorm works out the calories and what is left for the day. There are about 680 foods with real portion sizes, a barcode scanner, and packaged foods from Open Food Facts.
- **Progress.** Weight trend, strength, weekly muscle volume, records, and a weekly check-in that tells you whether to eat more, less or the same.
- **Music.** A slim row on top of the workout. Spotify can be controlled right there. Other apps open with one tap.
- **Apple Health.** Steps and weight come in through a Shortcut and one tap on Paste. A web app can't read Health by itself.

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
| Next-weight rule, check-in rule | `js/logic.js` |
| Which weights and plates are possible | `js/loads.js`, `js/gear.js` |
| Foods and portions | `js/foods.js` |
| How a sentence becomes a meal | `js/eat.js` |
| Estonian and Russian texts | `js/lang/et.js`, `js/lang/ru.js` |
| Colours and layout | `app.css` |
| Pictures of the bar and the equipment | `tools/pictures` |

After any change, raise `VERSION` by one in `sw.js` and push to `main`. GitHub updates the site in a minute or two, and the phone shows it the second time you open the app. A new file also goes into the list in `sw.js`.

Run it locally with `npm start`. `npm test` checks the training rules, 6,000 generated plans, the food list, sentences in three languages, both translations and old saved data.

## Credits

- **Food values:** USDA FNDDS 2019–2020 and National Nutrient Database SR28 (public domain), typical labels of Estonian products, and home recipes worked out from their ingredients.
- **Packaged foods:** [Open Food Facts](https://world.openfoodfacts.org), Open Database License. The data comes from volunteers.
- **Exercise drawings:** Everkinetic, CC BY-SA 4.0, restyled. **Muscle map:** Hicham El Abbassi, MIT. **Icons:** Lucide, ISC, and Phosphor, MIT. **Bar, plates and equipment:** made for Vorm in Blender.
- **Fonts:** Archivo and Golos Text, SIL Open Font License (`fonts/`). **UI library:** Preact and htm (`vendor/LICENSES.txt`).

Vorm is a training and food log, not medical advice.

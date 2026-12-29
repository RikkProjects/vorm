# Vorm

Workout and food tracker for one person, built around a 12-week plan. It is a web app that installs on an iPhone Home Screen, works offline, and keeps every log on the phone. No accounts, no server, no build step.

**Open it:** https://rikkprojects.github.io/vorm/

**See it with sample data:** https://rikkprojects.github.io/vorm/?demo

## Put it on your iPhone

1. Open https://rikkprojects.github.io/vorm/ in **Safari**.
2. Tap **Share**. If you don't see it, tap the page menu button in the address bar first, then **Share**.
3. Scroll down, tap **Add to Home Screen**, make sure **Open as Web App** is on, and tap **Add**.
4. Open Vorm from its icon. From now on use the icon, not Safari: the two keep separate data.

## First time you open it

- The Today screen asks for your height and goal weight. They stay on the phone.
- Tap the settings icon at the top right and enter what your **regular bar** and **curl bar** weigh.
- Under **Plates you own**, turn off the sizes you don't have, so the drawing shows plates you can load.

## Good to know

- **Backups:** Settings, then **Save a backup**. Do it every week or two. Deleting the app from the Home Screen deletes its data.
- **Rest timer:** it beeps while the app is open and the phone is unmuted. An iPhone pauses web apps when the screen is locked, so it can't alert you then. The screen stays on during a workout.
- **Steps:** typed in by hand. Web apps can't read Apple Health.

## Changing it

| Want to change | File |
| --- | --- |
| Exercises, rep ranges, starting weights, plan meals | `js/plan.js` |
| Next-weight rule, check-in rule, all calculations | `js/logic.js` |
| Built-in foods | `js/foods.js` |
| Colours and layout | `app.css` |

After any change, raise `VERSION` by one in `sw.js` and push to `main`. GitHub updates the site in a minute or two, and the phone shows it the second time you open the app.

Run it locally with `npm start`. Test the rules with `npm test`. Add `?demo` to the address to see it with sample data, or `?demo=2027-02-22` for a given day.

## Credits

Food values: USDA National Nutrient Database SR28, plus typical Estonian labels. Font: Archivo, SIL Open Font License (`fonts/LICENSE-archivo.txt`). UI library: Preact and htm, MIT and Apache 2.0 (`vendor/LICENSES.txt`).

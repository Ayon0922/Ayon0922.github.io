# Ayon0922.github.io

Source for [ayon0922.github.io](https://ayon0922.github.io), my data engineering and analytics portfolio.

Plain HTML, CSS and JavaScript, with no build step or outside requests. To run it locally: `python3 -m http.server`, then open http://localhost:8000.

| File | Purpose |
|---|---|
| `index.html`, `style.css` | The page |
| `script.js` | The 3D card and its scroll scenes, cell sorter, dialogs |
| `demos.js` | Hands-on demos: book a parking spot, plan the next lift, spend in MoneyMate |
| `assets/classify.js` | Cell classifier from [temp-card-tracker](https://github.com/Ayon0922/temp-card-tracker), with made-up staff and cards |
| `assets/rules.js` | Rules behind those demos, taken from [umbc-parking-system](https://github.com/Ayon0922/umbc-parking-system), [workout-analytics-engine](https://github.com/Ayon0922/workout-analytics-engine) and [moneymate](https://github.com/Ayon0922/moneymate) |
| `assets/workouts.js` | Best set per session, from [workout-analytics-engine](https://github.com/Ayon0922/workout-analytics-engine) |
| `workout-dashboard.html` | Plotly dashboard copied from workout-analytics-engine |
| `Ayon-Rahman-Resume.pdf` | Current resume |

One card turns into a different card for each project, driven by scroll progress (`SCENES` in `script.js`). Visitors who prefer reduced motion get the finished scenes with no scrolling effects.

The typeface is Geist, under the SIL Open Font License (`assets/fonts/geist-LICENSE.txt`).

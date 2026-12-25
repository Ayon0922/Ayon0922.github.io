# Ayon0922.github.io

Source for [ayon0922.github.io](https://ayon0922.github.io), my data engineering and analytics portfolio.

Plain HTML, CSS and JavaScript, with no build step or outside requests. To run it locally: `python3 -m http.server`, then open http://localhost:8000.

| File | Purpose |
|---|---|
| `index.html`, `style.css` | The page |
| `script.js` | Scroll scenes, cell sorter, workout chart, dialogs |
| `assets/classify.js` | Cell classifier from [temp-card-tracker](https://github.com/Ayon0922/temp-card-tracker), with made-up staff and cards |
| `assets/workouts.js` | Best set per session, from [workout-analytics-engine](https://github.com/Ayon0922/workout-analytics-engine) |
| `workout-dashboard.html` | Plotly dashboard copied from workout-analytics-engine |
| `Ayon-Rahman-Resume.pdf` | Current resume |

Each project has a scene drawn from its scroll progress (`scene()` in `script.js`). Visitors who prefer reduced motion get the finished scenes with no scrolling effects.

The typeface is Geist, under the SIL Open Font License (`assets/fonts/geist-LICENSE.txt`).

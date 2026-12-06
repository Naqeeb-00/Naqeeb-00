# Profile scripts

- `build-assets.mjs` builds the animated SVGs in `assets/`. Edit the CONFIG at the top, then run `npm install` and `npm run build:assets`.
- `generate-stats.mjs` builds `dashboard.svg` and `trophies.svg`. The workflow runs it twice a day and publishes the files to the `output` branch.
- `theme.mjs` holds the shared Aurora colors and fonts.

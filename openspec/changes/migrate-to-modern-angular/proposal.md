# Proposal

## Why

The app runs on AngularJS 1.5 and Angular Material 1.1. Both have reached end-of-life, so they get no security fixes, and they are loaded from CDNs pinned to 2016 builds. The current setup also has real defects:
- The NASA API key ends up in the browser.
- `express.static(__dirname)` publishes the whole repo root, including `server.js` and `package.json`.
- The `/token` middleware calls `next()` after `redirect()`.
- Dates are converted through UTC, so the app can request the wrong day.

Every Material component the UI uses has a first-party equivalent in current Angular Material, so a rewrite in current Angular keeps the look and the lineage while removing the end-of-life stack.

NASA has also moved APOD from `https://api.nasa.gov/planetary/apod` to `https://science.nasa.gov/wp-json/wp/v2/apod-basic`, and the old endpoint now fails. The new one returns a different shape: HTML text fields, an article page in `url`, the real media only inside an HTML snapshot, and placeholder HD images. The app has to read the new endpoint whatever happens to the client.

## What Changes

- **BREAKING**: Rewrite the client as a current Angular app. It uses standalone components, signals and Angular Material, is installed from npm and built by the Angular CLI. The AngularJS `photoApp` module, `app.js`, the `ng-include` partials (`navMenu.htm`, `footer.htm`) and the CDN script tags are removed.
- **BREAKING**: Remove the `GET /token` route and the `x-custom-header-name` request interceptor. The browser calls a new same-origin route, `GET /api/apod?date=YYYY-MM-DD`, and the server forwards it to NASA with the server-held key.
- Read APOD from NASA's new `science.nasa.gov` endpoint. The server turns its entries into a stable shape for the client: the real media URL, no placeholder HD images, and plain-text explanation and credit.
- Serve only the built Angular output from Express, with a fallback to the single-page app's entry page. Source files and the repo root are no longer public.
- Derive the requested date from the user's local calendar date, not from UTC.
- Show loading and error states when NASA is slow, rejects a date or rate-limits the key. Today a failed request leaves a blank page.
- Make the mobile download and HD actions work. Today they are buttons with no target.
- Remove dead tooling and code: `gulp`, `gulp-ng-config`, `gulpfile.js`, `body-parser`, and the Universal Analytics snippet (Google shut that service down).

## Capabilities

### New Capabilities
- `apod-viewer`: browsing NASA's Astronomy Picture of the Day by date in the client. Covers picking a date within the valid range, rendering image or video media, the download and HD links, the title, explanation and credit, returning to the latest entry, and the loading and error states.
- `apod-proxy`: the server-side boundary to the NASA APOD API. Covers the same-origin endpoint, turning NASA's entries into a stable shape, keeping the API key on the server, checking dates, passing NASA errors through, and which files the server publishes.

### Modified Capabilities
<!-- None: no specs exist yet. -->

## Impact

- **Code**: `index.html`, `app.js`, `navMenu.htm` and `footer.htm` are replaced by an Angular workspace. `server.js` is rewritten. `gulpfile.js` is deleted.
- **Upstream API**: the server now calls `https://science.nasa.gov/wp-json/wp/v2/apod-basic` in place of `https://api.nasa.gov/planetary/apod`.
- **APIs**: `GET /token` is removed and `GET /api/apod` is added. Any external caller of `/token` breaks, though only the app is expected to use it.
- **Dependencies**: adds the Angular framework, the Angular CLI and Angular Material. Removes `gulp`, `gulp-ng-config` and `body-parser`. `express` is kept and upgraded.
- **Build and deploy**: a build step now exists. `npm start` and the Heroku setup must run the build before `node server.js`. The `Procfile` command stays the same. The required Node version must be declared in `engines`.
- **Docs**: `CLAUDE.md` and `readme.MD` need updates for the new commands and architecture.
- **Out of scope**: new gallery features (grids, date ranges, favorites, routing), changing hosting providers, and replacing analytics.

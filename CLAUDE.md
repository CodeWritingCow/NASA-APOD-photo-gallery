# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

AngularJS 1.5 + Angular Material 1.1 single-page app that shows NASA's Astronomy Picture of the Day (APOD) for a user-selected date, served by a small Express server. Deployed to Heroku (`Procfile`: `web: node server.js`).

## Commands

- Install: `npm install`
- Run (dev, auto-reload): `npm start` — runs `nodemon server.js`, but `nodemon` is not in `package.json`; install it globally (`npm i -g nodemon`) or run `node server.js` directly.
- Server listens on `PORT` (default `8080`). Set `TOKEN` to a NASA API key (https://api.nasa.gov); it falls back to NASA's rate-limited `DEMO_KEY`.
- There is no build step, linter, or test suite (`npm test` is a placeholder that exits with an error).

## Architecture

- **`server.js`** serves the repo root as static files (`express.static(__dirname)`), so every file in the root — including `server.js` itself — is publicly reachable. Unknown routes redirect to `/`.
- **API key delivery:** the NASA key never lives in client code. The browser fetches it from `GET /token`, which returns `{token}`. Middleware on `/token` redirects to `/` unless the request carries the `x-custom-header-name` header; `app.js` adds that header to every `$http` request via the `httpRequestInterceptor` factory. This is obscurity, not real protection — the key is still visible in the browser's requests to NASA.
- **`app.js`** defines the `photoApp` module with one controller, `photoCtrl`. On load it gets the token, then calls `loadPhoto` against `https://api.nasa.gov/planetary/apod` with `api_key`. Date changes from the calendar/datepicker in `index.html` call `loadPhoto(customUrl + convertDate(date), token)`. Videos (`media_type === 'video'`) must be passed through `$sce.trustAsResourceUrl` to render in the iframe. Valid date range is 1995-06-16 to today.
- **`index.html`** holds the whole UI; Angular/Angular Material are loaded from Google's CDN. `navMenu.htm` and `footer.htm` are pulled in with `ng-include`, so they only load when served over HTTP (not from `file://`).
- **`gulpfile.js`** (`gulp config`) generates Angular constants from a gitignored `config.json` using `gulp-ng-config`. It is a leftover from an earlier way of injecting the token; the running app does not use its output.

# Tasks

## 1. Scaffold the Angular workspace

- [x] 1.1 Generate a standalone, zoneless Angular app at the repo root with the latest stable CLI (the `ng new` equivalent in the existing folder, with no routing and no SSR). Keep the existing `server.js`, `Procfile` and `LICENSE`. Verify that `npx ng build` succeeds and writes `dist/<project>/browser/index.html`.
- [x] 1.2 Add Angular Material (`ng add @angular/material`) with an M3 blue/indigo theme and Material Icons. Verify that `npx ng build` still succeeds and a `mat-button` renders in `ng serve`.
- [x] 1.3 Update `package.json`:
  - scripts `build`, `start` (`node server.js`) and `dev`;
  - `engines.node` set to `>=24.15`;
  - `express` upgraded to v5;
  - `gulp`, `gulp-ng-config` and `body-parser` removed.

  Verify that `npm install` and `npm run build` succeed and that `npm ls gulp body-parser` lists nothing.

## 2. Server proxy (`apod-proxy`)

- [x] 2.1 Create `server/app.js` exporting `createApp({ apiKey, nasaUrl, fetchImpl, staticDir })`, and reduce `server.js` to reading `PORT`/`TOKEN` (with defaults 8080 and `DEMO_KEY`) and calling `listen`. Delete the `/token` route and its middleware. Verify that `node server.js` logs the port, `PORT=5000 node server.js` listens on 5000, and the `node:test` cases for key configuration pass.
- [x] 2.2 Implement `GET /api/apod` with date checks: format, real calendar date, and nothing before 1995-06-16. Use a 10 s `AbortSignal.timeout` and map errors: 429 stays 429, 400 and 404 pass through, 5xx or a network error becomes 502, and a timeout becomes 504. Use server-written `{ error: { code, message } }` bodies. Verify that the `node:test` suites with a fake `fetchImpl` cover every `apod-proxy` scenario, including that no response body or header contains the key and that a rejected date never calls `fetchImpl`.
- [x] 2.3 Serve static files only from `staticDir` (the build output). Add a 404 JSON for unknown `/api/*` paths and an `index.html` fallback for other GETs. Verify with `node:test` that `/server.js`, `/package.json` and `/config.json` don't return file contents, that `/api/unknown` returns a 404 JSON, and that `/some/path` returns the entry page.
- [x] 2.4 Add an `npm test` script that runs the server tests (`node --test`). Verify that `npm test` passes.

## 3. Client data layer and dates (`apod-viewer`)

- [x] 3.1 Add a pure `toApodDate(date)` that uses local getters and a `parseApodDate('YYYY-MM-DD')` that returns local midnight. Add an npm script that runs their unit tests under `TZ=America/Los_Angeles` and `TZ=Australia/Sydney`. Verify that both time-zone runs pass, including the evening and morning scenarios from the spec.
- [x] 3.2 Add an `ApodStore` service with:
  - a `selectedDate` signal, where `null` means latest;
  - an `httpResource` for `/api/apod`, or `switchMap` with `HttpClient` if `httpResource` is experimental;
  - the derived `latestDate`, `isLatest`, `isLoading` and `error` signals.

  Verify with `HttpTestingController` tests for:
  - an initial request with no `date` param;
  - a selected date sent as `YYYY-MM-DD`;
  - a superseded request cancelled so the later date wins;
  - 429 and other errors exposed through `error`.
- [x] 3.3 Add `proxy.conf.json` so `ng serve` forwards `/api` to `localhost:8080`. Verify that with `node --watch server.js` and `npm run dev` both running, the browser shows live data from `/api/apod`.

## 4. Client UI components (`apod-viewer`)

- [x] 4.1 Build the `App` shell with the toolbar ("NASA Space Photos" with GitHub and Portfolio links), the three-card CSS grid layout and the footer, which credits the author and says the site is powered by NASA's API. Verify with a component test that the header text, both links and the footer attribution render. Also check that the grid uses one, two or three columns at 375, 1024 and 1440 px in `ng serve`.
- [x] 4.2 Build `ApodMedia`:
  - an image entry shows the image with a download link and, only when `hdurl` is present, an HD link;
  - a video entry with an `https:` URL shows a sanitized iframe and no download links;
  - one set of actions turns icon-only with `aria-label`s below 600 px.

  Verify with component tests for: image with HD, image without HD, a video, and a non-https video falling back to a link. Also check in `ng serve` at 375 px that download and HD open the right URLs.
- [x] 4.3 Build `ApodDetails` with the title, explanation, the selected date, and the copyright only when present. Verify with component tests for an entry with copyright and one without.
- [x] 4.4 Build `DatePanel`:
  - an inline `mat-calendar` and a `mat-datepicker`, bound to `selectedDate`, limited to 1995-06-16 through today, and kept in sync with each other;
  - a return-to-latest button shown only when `!isLatest()`.

  Verify with component tests that out-of-range dates are disabled, that a change in one control shows in the other, that return-to-latest resets the selection to `null` and hides itself, and that the controls show the latest entry's date after the initial load.
- [x] 4.5 Add the loading indicator and the error panel, with a specific message for rate limiting and a general one for other failures, keeping the date controls enabled. Verify with component tests for loading, the 429 message, a general error, and picking a new date after an error.

## 5. Remove legacy code and update docs

- [x] 5.1 Delete the root `index.html` (AngularJS), `app.js`, `navMenu.htm`, `footer.htm` and `gulpfile.js`, along with the Universal Analytics snippet and the AngularJS CDN tags. Verify that `git grep -n "angular.module\|ng-app\|google-analytics\|x-custom-header-name"` returns nothing, and that `npm run build` and `npm test` pass.
- [x] 5.2 Update `CLAUDE.md` and `readme.MD` with the new commands (`npm run dev`, `npm run build`, `npm start`, `npm test`), the proxy architecture, the `TOKEN` and `PORT` variables, and the Node version. Verify that each documented command runs as written from a clean clone.

## 6. Adapt to NASA's new APOD endpoint (`apod-proxy`, `apod-viewer`)

- [x] 6.1 Add `server/nasa-apod.js`, which builds the upstream URL (`{nasaUrl}/YYMMDD` or `{nasaUrl}/?per_page=1`, with `api_key`) and normalizes an entry:
  - media URL from `basic_html`, with `//` URLs given `https:`;
  - placeholder `hdurl` dropped, and `hdurl` kept for images only;
  - plain-text `explanation`, `credit`, `alt` and `title`, with their labels removed;
  - `date`, `media_type` and `permalink` passed through.

  Verify with `node:test` fixtures copied from real responses (today's image, the 2017-02-01 video, the 1995-06-16 image with a placeholder `hdurl`) and with HTML-entity and credit-label cases.
- [x] 6.2 Point `createApp` at the new endpoint by default. Use the adapter for the latest entry and for a dated entry, return 502 when the returned date doesn't match the requested one, and map NASA's 404 (`apod_basic_not_found`) to `entry_unavailable`. Verify that the updated `node:test` suites cover every `apod-proxy` scenario, including the date mismatch and that the key is never echoed.
- [x] 6.3 Update the client for the new fields:
  - `ApodEntry` gets `credit`, `alt` and `permalink` in place of `copyright`;
  - `ApodDetails` shows "Credit: …" only when there is one;
  - `ApodMedia` uses `alt` (falling back to the title) and links to `permalink` when there is no media URL.

  Verify with updated component tests, and check that `npm test` passes.
- [x] 6.4 Update `CLAUDE.md` and `readme.MD` for the new upstream endpoint and the adapter. Note that `TOKEN` is recommended but not currently required. Verify that the docs name the new endpoint and no longer link to the old one as the data source.

## 7. Integration check

- [x] 7.1 Run `npm ci && npm run build && npm start` and smoke-test in a browser against the live NASA endpoint:
  - the latest entry loads;
  - 2017-02-01 shows an embedded video;
  - an image date shows working download and HD links on desktop and at phone width;
  - rapid date changes show the last pick;
  - return-to-latest works;
  - DevTools shows no request to `api.nasa.gov` or `science.nasa.gov` from the browser, and no API key in any response;
  - `curl localhost:8080/server.js` returns the entry page, not source code.
- [x] 7.2 Run `openspec validate migrate-to-modern-angular --strict`. Verify that it passes.

## Workflow follow-up

- Deploy to Render (`render.yaml`) after review, confirm `TOKEN` is set, and repeat the 7.1 smoke test against the deployed URL. Rollback is redeploying the previous deploy from the Render dashboard.
- Archive the change once it's deployed and verified.

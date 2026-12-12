# Design

## Context

See proposal.md (Why) for the motivation, and `specs/apod-viewer` and `specs/apod-proxy` for the required behavior. The current app is about 175 lines across `index.html`, `app.js`, `server.js` and two `ng-include` partials. It has no build step and no tests. It deploys to Heroku with `web: node server.js`. Angular 22 requires Node `^22.22.3 || >=24.15`, so development and deployment use Node 24 LTS (the local Node was upgraded from 22.12 to 24.24).

Because the app is this small, a hybrid AngularJS/Angular migration (ngUpgrade) would cost more than it saves. This is a rewrite done in one pass.

## Goals / Non-Goals

**Goals:**
- Keep the same screen: three cards (media, details, date panel), a toolbar and a footer, close to the current Material look.
- Use a single `package.json` and a single deployable. Express serves the built client and the API.
- Make server behavior testable without calling NASA, and make the date handling testable in more than one time zone.

**Non-Goals:**
- Server-side rendering or prerendering.
- Caching NASA responses. That can come later inside the proxy without affecting the client.
- Pixel-matching Material 1.1. Material 3 defaults are acceptable.

## Decisions

### 1. Angular workspace at the repo root, server stays at `server.js`
Generate the Angular app at the root (`angular.json`, `src/`) next to `server.js`. The `Procfile` stays `web: node server.js`, and the Heroku Node buildpack runs the `build` script automatically.
- *Alternative:* separate `client/` and `server/` packages. Rejected because it means two manifests and two installs for a two-route server.

### 2. Current Angular: standalone, zoneless, signals
Use the latest stable Angular at implementation time through `ng new`. That gives:
- standalone components only, with no NgModules;
- zoneless change detection;
- `@if`/`@for` control flow;
- signals for state.

The components are:
- `App`, the shell holding the toolbar, cards and footer;
- `ApodMedia`, for the image or video plus the download and HD actions;
- `ApodDetails`, for the title, explanation and copyright;
- `DatePanel`, for the inline calendar, the date picker and the return-to-latest control.

State lives in one `ApodStore` service:
- `selectedDate`, a signal holding `Date | null`, where `null` means the latest entry;
- the entry resource;
- derived `latestDate`, `isLatest` and `error` signals.
- *Alternative:* plain components with RxJS subjects. That works, but signals match where Angular is heading and need less code.

### 3. Fetching with `httpResource` keyed on `selectedDate`
Use `httpResource(() => ({ url: '/api/apod', params: date ? { date: toApodDate(date) } : {} }))`. A resource cancels the earlier request when its input changes, which meets "Latest selection wins" without extra code. It also exposes `isLoading()` and `error()` for the loading and error states. If `httpResource` is still marked experimental in the installed version, use `HttpClient` with `toObservable(selectedDate).pipe(switchMap(...))` instead. The behavior is the same.
- *Removed:* the `httpRequestInterceptor` and its `x-custom-header-name` header. The proxy needs no client credential.

### 4. Dates stay local; one formatting function
- Use Angular Material's `NativeDateAdapter`. Its `Date` values are local midnight.
- Format request dates with a pure `toApodDate(d)` that reads `getFullYear()`, `getMonth()` and `getDate()`. Never use `toISOString()`, which is the source of the current off-by-one bug.
- Set the range limits to `min = new Date(1995, 5, 16)` and `max = today, local`.
- After the initial no-date request resolves, parse the response's `date` field into a local `Date` (`new Date(y, m - 1, d)`). That becomes `latestDate`, and the controls show it.
- *Alternative:* a date library such as date-fns or Luxon with its adapter. Rejected because one formatting function and one parsing function don't justify a dependency.

### 5. Proxy on Express 5 with built-in `fetch`
Split the server into two files:
- `server/app.js` builds the Express app (`createApp({ apiKey, nasaUrl, fetchImpl, staticDir })`);
- `server.js` reads `PORT` and `TOKEN` and calls `listen`.

`GET /api/apod` works like this:
1. Check `date` with a `^\d{4}-\d{2}-\d{2}$` regex, a round-trip through `Date` to reject dates that don't exist, and the lower bound of 1995-06-16.
2. Call NASA with `fetch(url, { signal: AbortSignal.timeout(10_000) })`.
3. Map the result: 429 stays 429, 400 and 404 pass through, 5xx or a network error becomes 502, and a timeout becomes 504. Errors are returned as `{ error: { code, message } }`.

Error messages are written by the server, never copied from NASA's text, so the key can't leak through an echoed URL. The server applies no upper date limit, because NASA's "today" (US Eastern) differs from the server's (UTC). Any date NASA doesn't have yet comes back from NASA as 400, and that 400 is passed through.
- *Alternatives:* `axios` or `node-fetch`. Rejected because Node 24 has `fetch` built in.
- *Body parsing:* not needed, so `body-parser` is dropped.

### 6. Static serving limited to the build output
- Run `express.static` on `dist/<project>/browser` only.
- Answer anything under `/api/*` that no route matched with a 404 JSON error.
- Send `index.html` for any other GET, using Express 5's `/{*splat}` catch-all.

Nothing else in the repository can be reached over HTTP.

### 7. Media and responsive layout
- Videos use `DomSanitizer.bypassSecurityTrustResourceUrl`, and only for `media_type === 'video'` URLs that use `https:`. Any other video URL shows a plain link instead of an iframe.
- Download and HD are a single set of `mat-button` anchors. Below 600px, a CSS media query turns them into icon buttons with `aria-label`s. This replaces the two separate sets behind `hide-xs` and `hide-gt-xs`, so phone and desktop always share the same targets.
- The layout uses CSS grid with breakpoints in place of `layout`/`flex` attributes:
  - one column below 960px;
  - two columns up to 1280px, with the date card hidden at that width the way `hide-md` hides it today (the date picker in the media card is still there);
  - three columns above 1280px.

### 8. Tooling and scripts
- Scripts:
  - `build` runs `ng build`;
  - `start` runs `node server.js`, which is what Heroku and production use;
  - `dev` runs `ng serve` with `proxy.conf.json` forwarding `/api` to `localhost:8080`, while `node --watch server.js` runs in a second terminal. `node --watch` replaces nodemon, which was never declared as a dependency.
- Set `engines.node` to `>=24.15`, which is Angular 22's minimum on the Node 24 line. Heroku reads it to pick the runtime.
- Remove `gulp`, `gulp-ng-config`, `gulpfile.js` and the Universal Analytics snippet.

### 9. Testing
- **Server:** use `node:test` against `createApp` on an ephemeral port, with a fake `fetchImpl`. This covers every scenario in `apod-proxy`, including that responses never contain the key and that `/server.js` isn't served. No new test dependency is needed.
- **Client:** use the Angular CLI's default unit test runner.
  - Test `toApodDate` and the date parsing under `TZ=America/Los_Angeles` and `TZ=Australia/Sydney` through npm scripts.
  - Run component tests for the media, error and return-to-latest states against `HttpTestingController`.

## Risks / Trade-offs

- **NASA's day is not the visitor's day.** A visitor ahead of US Eastern time can pick "today" before NASA has published it. → The initial load and return-to-latest never name a date. An explicitly chosen unpublished day shows the error state.
- **Heroku build time and slug size** grow with the Angular CLI dev dependencies. → The buildpack prunes dev dependencies after `build`. Only `express` is a runtime dependency.
- **Material 3 looks different** from Material 1.1 (color, density, shape). → Pick a blue/indigo M3 palette close to the old default and accept the remaining differences, as stated under Non-Goals.
- **Embedded video URLs come from NASA data.** → Embed only `https:` URLs, and only for video entries.
- **`DEMO_KEY` rate limits** of about 30 requests an hour per IP are now shared by all visitors, because every request comes from the server's IP. → Production must set `TOKEN`. The 429 mapping and its error message make the failure visible.
- **Angular release cadence** brings a new major about every 6 months. → Keep to `ng update`, and pin the major in `package.json`.

## Migration Plan

1. Build the new app on a feature branch. The old files stay until the new app passes its tests.
2. Delete the legacy files (`app.js`, `index.html` at the root, `navMenu.htm`, `footer.htm`, `gulpfile.js`) in the same branch. Update `CLAUDE.md` and `readme.MD`.
3. Deploy to Heroku, confirm `TOKEN` is set, then smoke-test:
   - the latest entry;
   - 2017-02-01, a video entry;
   - a date before 1995-06-16 through the API;
   - `/server.js` returns no source.
4. Rollback: `heroku rollback` to the previous release. No data or schema is involved.

## Open Questions

- Should the GitHub and Portfolio header links switch to `https://`? This doesn't change the design, so it can be decided during implementation.

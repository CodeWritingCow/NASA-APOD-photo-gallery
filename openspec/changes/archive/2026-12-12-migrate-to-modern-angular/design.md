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
Generate the Angular app at the root (`angular.json`, `src/`) next to `server.js`. Production runs `npm ci && npm run build`, then `node server.js` (originally on Heroku; now on Render via `render.yaml`).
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
- `ApodDetails`, for the title, explanation and credit;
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

Error messages are written by the server, never copied from NASA's text, so the key can't leak through an echoed URL. The server applies no upper date limit, because NASA's "today" (US Eastern) differs from the server's (UTC). Any date NASA doesn't have yet comes back from NASA as 404, and that 404 is passed through.
- *Alternatives:* `axios` or `node-fetch`. Rejected because Node 24 has `fetch` built in.
- *Body parsing:* not needed, so `body-parser` is dropped.

### 5a. Adapter for NASA's new APOD endpoint
NASA moved APOD to `https://science.nasa.gov/wp-json/wp/v2/apod-basic` (a WordPress REST route). Testing it on 2026-12-12 found:
- **The documented `date`, `start_date`/`end_date` and `count` parameters are ignored.** Every query returns the newest 25 entries, newest first. `api_key` is accepted but has no visible effect.
- **One date:** `GET /apod-basic/YYMMDD` (for example `/170201`) returns one entry, or a JSON 404 (`apod_basic_not_found`). **Latest entry:** `GET /apod-basic/?per_page=1` returns a one-entry array.
- **`url` is always the article page.** For recent images, `hdurl` is the image. For videos and older entries it's a generic placeholder (`.../news-thumbnail.png`).
- **The real media is in `basic_html`:** the first `<img src>` for images, or the first `<iframe src>` (often protocol-relative, `//www.youtube.com/...`) for videos.
- **`explanation`, `credit` and `copyright` are HTML** (`credit === copyright`). The explanation starts with `<strong>Explanation:</strong>`, and credits with `Image Credit:` or similar.
- CORS is open, and responses carry `cache-control: max-age=60`.

So the server, in `server/nasa-apod.js`, is an adapter that returns a stable `ApodEntry` shape:
1. **Request:** `{nasaUrl}/YYMMDD` for a date, or `{nasaUrl}/?per_page=1` for the latest, with `api_key` attached. If a dated request comes back with a different `date`, return a 502 rather than the wrong picture. That protects against NASA changing the route's behavior.
2. **Media:** `url` is the first `<img>`/`<iframe>`/`<video>`/`<source>` `src` in `basic_html`, with `//` URLs given `https:`. For images, fall back to a non-placeholder `hdurl`. `hdurl` is kept only for images, and only when it isn't the placeholder.
3. **Text:** strip tags from `explanation`, `credit` and `alt`, decode entities, collapse whitespace, and drop the leading `Explanation:` and `... Credit ...:` labels.
4. **Pass-through:** `date`, `title` (entity-decoded), `media_type`, and `permalink`, which the client uses as a link when there is no media URL.

The client keeps its contract, apart from `copyright` becoming `credit`, plus the new `alt` and `permalink` fields.
- *Alternative:* call `science.nasa.gov` directly from the browser, which CORS allows. Rejected because it would move HTML scraping and sanitizing into the client, and the proxy keeps the key and the error mapping on the server.
- *Alternative:* render the HTML explanation with its links. Rejected in favor of plain text (simpler, with no HTML injection surface), as decided with the user.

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
  - `start` runs `node server.js`, which is what production (Render) uses;
  - `dev` runs `ng serve` with `proxy.conf.json` forwarding `/api` to `localhost:8080`, while `node --watch server.js` runs in a second terminal. `node --watch` replaces nodemon, which was never declared as a dependency.
- Set `engines.node` to `>=24.15`, which is Angular 22's minimum on the Node 24 line. Render pins the major with `NODE_VERSION=24` in `render.yaml`.
- Remove `gulp`, `gulp-ng-config`, `gulpfile.js` and the Universal Analytics snippet.

### 9. Testing
- **Server:** use `node:test` against `createApp` on an ephemeral port, with a fake `fetchImpl`. This covers every scenario in `apod-proxy`, including that responses never contain the key and that `/server.js` isn't served. No new test dependency is needed.
- **Client:** use the Angular CLI's default unit test runner.
  - Test `toApodDate` and the date parsing under `TZ=America/Los_Angeles` and `TZ=Australia/Sydney` through npm scripts.
  - Run component tests for the media, error and return-to-latest states against `HttpTestingController`.

## Risks / Trade-offs

- **NASA's day is not the visitor's day.** A visitor ahead of US Eastern time can pick "today" before NASA has published it. → The initial load and return-to-latest never name a date. An explicitly chosen unpublished day shows the error state.
- **Build time** grows with the Angular CLI dev dependencies, which the build needs installed. → Only `express` is a runtime dependency, and `NODE_ENV` stays unset at build time so `npm ci` installs the dev dependencies.
- **Material 3 looks different** from Material 1.1 (color, density, shape). → Pick a blue/indigo M3 palette close to the old default and accept the remaining differences, as stated under Non-Goals.
- **Embedded video URLs come from NASA data.** → Embed only `https:` URLs, and only for video entries.
- **`DEMO_KEY` rate limits** of about 30 requests an hour per IP would be shared by all visitors, because every request comes from the server's IP. NASA documents `api_key` "for expanded usage", though today the new endpoint doesn't appear to enforce it. → Production should still set `TOKEN`. The 429 mapping and its error message make any limit visible.
- **The new endpoint is undocumented in the ways we rely on.** The `/YYMMDD` route and the media inside `basic_html` aren't in NASA's docs, and the documented `date` parameter doesn't work. → The adapter checks that the returned date matches, and its parsing is covered by tests with fixtures copied from real responses. If NASA fixes `?date=`, switching over is a one-line change in the adapter.
- **HTML scraping is brittle.** → Use only the first media `src`, fall back to `hdurl`, and fall back again to a link to NASA's article page (`permalink`), so a markup change degrades to a link instead of an error.
- **Angular release cadence** brings a new major about every 6 months. → Keep to `ng update`, and pin the major in `package.json`.

## Migration Plan

1. Build the new app on a feature branch. The old files stay until the new app passes its tests.
2. Delete the legacy files (`app.js`, `index.html` at the root, `navMenu.htm`, `footer.htm`, `gulpfile.js`) in the same branch. Update `CLAUDE.md` and `readme.MD`.
3. Deploy to Render (`render.yaml`), confirm `TOKEN` is set (recommended, though the new endpoint doesn't currently require it), then smoke-test:
   - the latest entry;
   - 2017-02-01, a video entry;
   - a date before 1995-06-16 through the API;
   - `/server.js` returns no source.
4. Rollback: redeploy the previous deploy from the Render dashboard. No data or schema is involved.

## Open Questions

- Should the GitHub and Portfolio header links switch to `https://`? This doesn't change the design, so it can be decided during implementation.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Angular 22 + Angular Material single-page app that shows NASA's Astronomy Picture of the Day (APOD) for a user-selected date. An Express 5 server serves the built client and proxies NASA's API so the API key stays on the server. Deployed to Render as a free web service defined in `render.yaml` (a Blueprint): it builds with `npm ci && npm run build`, starts with `npm start`, pins `NODE_VERSION=24`, and `TOKEN` is set in the Render dashboard. Pushes to `master` deploy automatically.

## Commands

- Requires Node `>=24.15` (Angular 22's minimum on the Node 24 line).
- Install: `npm install`
- Build the client: `npm run build` (output: `dist/nasa-apod/browser/`, which the server serves).
- Run (production-style): `npm start` → `node server.js` on `PORT` (default `8080`). Set `TOKEN` to a NASA API key (https://api.nasa.gov); it falls back to `DEMO_KEY`. The new APOD endpoint accepts but does not currently require a key.
- Develop: `npm run dev:server` (Express with `node --watch`) and `npm run dev` (`ng serve` on :4200, proxying `/api` to :8080 via `proxy.conf.json`), in two terminals.
- Test: `npm test` runs all three suites:
  - `npm run test:server`: `node:test` suites in `server/*.test.js` (fake `fetch`, no network).
  - `npm run test:client`: Angular unit tests (Vitest via `ng test`).
  - `npm run test:timezones`: `src/app/apod-date.spec.ts` under several `TZ` values (`scripts/test-timezones.mjs`).
- Run one client spec: `npx ng test --watch=false --include=src/app/<file>.spec.ts`.

## GitHub Actions

Both workflows run `anthropics/claude-code-action@v1` and authenticate with the `CLAUDE_CODE_OAUTH_TOKEN` repository secret.

- `.github/workflows/claude-code-review.yml` (job `claude-review`) reviews every PR when it is opened, updated, reopened or marked ready, and posts inline comments.
- `.github/workflows/claude.yml` runs Claude Code when `@claude` appears in an issue (title or body), an issue or PR comment, or a PR review. It can read CI results.
- No workflow runs `npm test` or the build, so run `npm test` locally before pushing. Render builds `master` on its own (see Overview).

## Architecture

- **`server.js`** reads config (`server/config.js`) and starts the app from **`server/app.js`** (`createApp({ apiKey, nasaUrl, fetchImpl, staticDir, timeoutMs })`):
  - `GET /api/apod?date=YYYY-MM-DD` (date optional, which means NASA's latest entry) validates the date (a real date, on or after 1995-06-16) before calling NASA, attaches the key server-side, and returns a normalized entry.
  - **Upstream** is `https://science.nasa.gov/wp-json/wp/v2/apod-basic`; the old `api.nasa.gov/planetary/apod` no longer works. `server/nasa-apod.js` adapts it:
    - Its documented `date` parameter is ignored, so one date is fetched as `/apod-basic/YYMMDD` and the latest as `/?per_page=1`. A returned entry with the wrong date becomes a 502.
    - `url` there is the article page, so the media URL is scraped from `basic_html` (the first `<img>` for images; the first `<iframe>`, `<video>` or `<source>` for videos; `//` is given `https:`).
    - A video's `video_kind` says which tag it came from: `embed` (`<iframe>`, a player page) or `file` (`<video>`/`<source>`, a video file; NASA's asset server forbids framing these).
    - Placeholder `hdurl` values (`news-thumbnail.png`) are dropped. For a `file` video, NASA's `hdurl` is a still frame and becomes `poster`; videos never get `hdurl`.
    - `explanation`, `credit`, `alt` and `title` are converted from HTML to plain text.
    - The client gets `date`, `title`, `explanation`, `media_type` and optionally `url`, `hdurl`, `video_kind`, `poster`, `credit`, `alt` and `permalink`.
  - Test fixtures in `server/fixtures/` are real NASA responses; refresh them with `node scripts/fetch-apod-fixtures.mjs`.
  - NASA failures map to server-written `{ error: { code, message } }`: 429 → 429, 400/404 passed through, 5xx/network → 502, timeout (10 s) → 504. Never echo NASA's text or the request URL, because both can contain the key.
  - Static files come only from the build output; other `/api/*` paths → 404 JSON; any other GET → `index.html`.
- **Client (`src/app/`)**: standalone, zoneless components with signals.
  - `ApodStore` (`apod-store.ts`) holds `selectedDate` (`null` = latest entry, requested without a date) and an `httpResource` for `/api/apod`, which cancels superseded requests. It derives `latestDate`, `displayedDate`, `isLatest`, `isLoading`, `error` and `value`.
  - `apod-date.ts` formats and parses `YYYY-MM-DD` with local-date getters. Never use `toISOString()` for request dates; it shifts the day in many time zones.
  - Components: `App` (toolbar, responsive 1/2/3-column grid, footer, loading/error states), `ApodMedia` (image; https-only video as a sanitized iframe for `embed` or a native `<video>` with poster for `file`, else a link; download and HD links for images), `ApodDetails`, `DatePanel` (`mode="field"` date picker or `mode="calendar"` inline calendar with return-to-latest; every instance is bound to the store).
- NASA publishes on US Eastern time, so the visitor's "today" may not exist yet. That's why the initial load and return-to-latest omit the date.
- OpenSpec (spec-driven schema) lives in `openspec/`: current behavior specs in `openspec/specs/` (`apod-proxy`, `apod-viewer`), planned changes in `openspec/changes/`, and finished ones in `openspec/changes/archive/`.

# Tasks

## 1. Fixture

- [x] 1.1 Add `video-261016` (id `261016`) to `scripts/fetch-apod-fixtures.mjs` and save `server/fixtures/video-261016.json` from NASA. Verify that the file's `date` is `2026-10-16`, its `basic_html` contains a `<source src="...mp4">`, and `git diff` shows no unintended changes to the other fixtures.

## 2. Server: video kind and poster

- [x] 2.1 Change `firstSrc` in `server/nasa-apod.js` to return `{ url, tag }`, and update the image caller. Verify with `npm run test:server` that the existing image tests still pass.
- [x] 2.2 In `normalizeEntry`, set `video_kind` (`iframe` → `embed`, `video`/`source` → `file`) only when a video has a `url`. Verify with new tests in `server/nasa-apod.test.js`: `video-170201` gives `embed`, `video-261016` gives `file` with the `.mp4` URL, and a video with no player gives neither `url` nor `video_kind`.
- [x] 2.3 Set `poster` from `hdurl` (through the placeholder filter) for `file` videos only, and keep `hdurl` off videos. Verify with tests: `video-261016` gets the `.jpg` poster and no `hdurl`; a file video whose `hdurl` is the placeholder gets no `poster`; `video-170201` gets no `poster`.
- [x] 2.4 Verify through `/api/apod` in `server/app.test.js`, with a fake fetch returning `video-261016`, that the response carries `video_kind: 'file'` and `poster`. Update the `/api/apod` description in CLAUDE.md's Architecture section to list `video_kind` and `poster`.

## 3. Client: native player for video files

- [x] 3.1 Add optional `video_kind?: 'embed' | 'file' | string` and `poster?: string` to `ApodEntry` in `src/app/apod-store.ts`, with doc comments. Verify that `npx ng build` type-checks.
- [x] 3.2 In `ApodMedia`, give each video an https-checked render mode: `embed` → the existing `<iframe>` (trusted resource URL), `file` → `<video controls preload="metadata">` with `src`, an https-only `poster` and an accessible label from the title, and anything else → the "Watch this video" link. Style the `<video>` with `.media` and no fixed aspect ratio. Verify with new cases in `apod-media.spec.ts`: an `embed` video renders an iframe; a `file` video renders a `<video>` with `controls`, `src` and `poster`, and no iframe; a `file` video with an http poster renders no `poster` attribute; a missing or unknown `video_kind` renders the link; a non-https URL renders the link; no download or HD links appear for any video. Run `npx ng test --watch=false --include=src/app/apod-media/apod-media.spec.ts`.
- [x] 3.3 Update the existing iframe spec case to set `video_kind: 'embed'`, and verify that it still passes.

## 4. Integration

- [x] 4.1 Run `npm test` (server, client and timezone suites) and verify that all three pass.
- [x] 4.2 Run `npm run build`, `npm start`, and `npm run dev` or the built app. Verify in a browser that 2026-10-16 plays the MP4 inline with its poster and no "refused to connect", and that 2017-02-01 still plays the YouTube embed.

## Workflow follow-up

- Open a PR that references issue #14. After it merges, archive the change so its spec deltas fold into `apod-proxy` and `apod-viewer`.

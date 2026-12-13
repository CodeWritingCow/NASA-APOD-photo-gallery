# Proposal

## Why

APOD entries whose video is a direct file (for example 2026-10-16, an `.mp4` on `assets.science.nasa.gov`) do not play: the viewer puts every video in an `<iframe>`, and NASA's asset server forbids framing (`X-Frame-Options: SAMEORIGIN`), so visitors see "refused to connect" instead of the video (issue #14). The server already finds the right URL but does not tell the client whether it is an embeddable player page or a video file.

## What Changes

- The server's normalized entry gains `video_kind` for video entries with a `url`: `embed` when the URL came from an `<iframe>`, `file` when it came from a `<video>` or `<source>` tag.
- The server's normalized entry gains `poster` for `file` videos: NASA's still frame for the video (its `hdurl`), dropped when missing or a generic placeholder.
- The viewer plays `file` videos in a native `<video controls>` player with the poster, and keeps the inline frame only for `embed` videos.
- The viewer shows the plain "Watch this video" link when a video's kind is missing or unknown, or its URL is not https.
- A real NASA fixture for a direct-MP4 entry (2026-10-16), with server and viewer tests for both video kinds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `apod-proxy`: the normalized entry shape adds `video_kind` and `poster`.
- `apod-viewer`: rendering video entries distinguishes embeddable players (inline frame) from video files (native player with poster).

## Impact

- `server/nasa-apod.js` (`firstSrc`, `normalizeEntry`) and `server/nasa-apod.test.js`.
- `scripts/fetch-apod-fixtures.mjs` and a new `server/fixtures/video-261016.json`.
- `src/app/apod-store.ts` (`ApodEntry`), `src/app/apod-media/apod-media.{ts,html,scss,spec.ts}`.
- `/api/apod` response: two new optional fields; existing fields are unchanged, so it is not breaking.

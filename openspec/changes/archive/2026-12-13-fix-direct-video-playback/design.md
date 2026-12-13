# Design

## Context

See proposal.md - Why. `server/nasa-apod.js` scrapes a video's URL from NASA's `basic_html` with `firstSrc(html, ['iframe', 'video', 'source'])`, which returns only the URL. For 2026-10-16 the HTML is `<video controls><source src="...mp4" type="video/mp4">`, so the match comes from `<source>` (the `<video>` tag has no `src`). `normalizeEntry` keeps `hdurl` only for images, but for this video NASA's `hdurl` is a still frame (`...CRS35-Holland30s1080p.jpg`). `ApodMedia` renders every video with a valid https URL in an `<iframe>`, through `bypassSecurityTrustResourceUrl`.

## Goals / Non-Goals

**Goals:**
- The server, which already sees the markup, decides the video kind; the client only switches on it.
- Keep the https-only rule for both player kinds.

**Non-Goals:**
- Detecting the kind from file extensions or by probing headers (`X-Frame-Options`, `Content-Type`).
- Download links for video files, or a poster for embedded players.
- Proxying or transcoding video through our server.

## Decisions

1. **`firstSrc` reports the tag it matched.** It returns `{ url, tag }` (or `null`), with the tag name lower-cased; image callers read `.url`. `normalizeEntry` maps `iframe` → `embed` and `video`/`source` → `file`, and sets `video_kind` only when it sets `url`. Alternative: a second regex per tag type, which would scan twice and could disagree about which tag came first. Alternative: client-side extension sniffing, rejected because extensionless file URLs would break and the list of extensions would need upkeep.

2. **`poster` comes from `hdurl` for `file` videos, through the same placeholder filter (`realHdUrl`).** The entry still carries no `hdurl` for videos, so the viewer's "HD version" action stays image-only and `hdurl` keeps its meaning of a full-resolution image. Embedded players get no poster because they draw their own.

3. **The client renders three paths.** Using `isVideo()` and an https-checked URL:
   - `embed`: the existing `<iframe>` with the trusted resource URL.
   - `file`: `<video controls preload="metadata" [src] [poster] [attr.aria-label]="title">`. Angular treats `video`/`source` `src` and `poster` as URL-context bindings and sanitizes them as such, so no `bypassSecurityTrust*` call is needed. The poster is used only when it is https too.
   - Anything else: the existing "Watch this video" link fallback. The resource-URL trust stays limited to the `embed` path.

4. **Styling.** The `<video>` shares the `.media` class so it sizes like images and frames. It drops the iframe's fixed aspect ratio and uses the file's own ratio.

5. **Fixture.** `scripts/fetch-apod-fixtures.mjs` adds `video-261016` (id `261016`), saved as `server/fixtures/video-261016.json`. The existing fixtures are not refetched unless the script is run as a whole. If it is, check that their tests still pass.

## Risks / Trade-offs

- [NASA marks a file video with a tag we do not recognize, such as `<object>` or `<embed>`] → `firstSrc` does not match, so there is no `url` and the viewer falls back to the permalink, as today.
- [A file format the browser cannot play, such as `.mov` in some browsers] → The native player shows its own error. The poster and the entry's permalink are still visible. This is acceptable for an uncommon case.
- [`hdurl` for a file video is not actually a still of that video] → It is only a poster, and playback replaces it. The placeholder filter catches the known generic image.
- [Large video files] → `preload="metadata"` avoids downloading the video until the visitor plays it.

# Tasks

## 1. Automated accessibility checks

- [ ] 1.1 Add `axe-core` as a devDependency and verify `npm install` succeeds.
- [ ] 1.2 Add `src/app/testing/axe.ts` with `expectNoA11yViolations(el)`, which runs the WCAG A/AA tags and skips color-contrast. Verify it fails on a known-bad snippet, such as an `<img>` without alt, in a small spec.

## 2. Page structure and title

- [x] 2.1 In `app.html`:
  - Wrap the toolbar in `<header>`.
  - Add a visually hidden `h2` ("Picture") to the media card.
  - Change the date card heading in `date-panel.html` from `h3` to `h2`.

  Verify with `app.spec.ts` assertions for the banner/main/contentinfo landmarks and for the heading levels (h1, then only h2).
- [x] 2.2 Set the document title from the displayed entry with `Title`: "{title} – NASA Space Photos", or "NASA Space Photos" when no entry is shown. Verify with `app.spec.ts` for both the loaded and the error state.

## 3. Status announcements

- [x] 3.1 Add an always-rendered polite live region to `App`, with its text computed from the store (loading for a date, or the latest picture; "Showing {title}, {date}."; empty on error). Remove `role="status"` from the visible "Loading…" text. Verify with `app.spec.ts`:
  - The same region element persists across states.
  - Its text is correct for each state.
  - Errors still use `role="alert"`.

## 4. Date panel

- [x] 4.1 Bind the date field to a `FormControl` that is kept in sync with `store.displayedDate()`. Add a `<mat-hint>` with the format and range, and a `<mat-error>` for the parse, min and max errors. Verify with `date-panel.spec.ts`:
  - Typing invalid, too-early or too-future text shows the matching error.
  - The store's selection does not change.
- [x] 4.2 After return-to-latest, focus the calendar's period button, falling back to the calendar itself. Verify with `date-panel.spec.ts` that `document.activeElement` is inside the calendar after the button is clicked.

## 5. Media

- [x] 5.1 Add a `hidden` description element holding the explanation, and `aria-describedby` on the iframe and video. Verify with `apod-media.spec.ts` for the embed and file kinds.
- [ ] 5.2 Add "(opens in new tab)" to the accessible names of every `target="_blank"` link, keeping the visible label inside the name. Update the `apod-media.spec.ts` label assertions.
- [ ] 5.3 Run `expectNoA11yViolations` in `apod-media.spec.ts` for image, embed, file and link fallback, and in `app.spec.ts` for the loaded, loading and error states. Verify that `npm run test:client` passes.

## 6. Integration

- [ ] 6.1 Run `npm test` (all three suites) and verify that it passes.
- [ ] 6.2 Run `npm run build && npm start` and check the app in Chrome with Lighthouse or axe at 375, 960 and 1440 px. Fix any contrast or other failures, and re-run until there are zero violations.
- [ ] 6.3 Do a keyboard-only pass (header, date field, calendar, return-to-latest, downloads) and verify that focus is always visible and never lost.

## Workflow follow-up

- Smoke-test with a screen reader (NVDA): date change announcements, error alert, landmarks and headings lists.
- Archive the change after review.

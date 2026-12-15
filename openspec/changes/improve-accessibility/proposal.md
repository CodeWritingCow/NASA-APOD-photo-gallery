# Proposal

## Why

The viewer should meet WCAG 2.2 Level AA, but a code review found gaps that Angular Material does not cover on its own:

- Screen-reader users get no feedback when a new date loads.
- Keyboard focus is lost after "Return to latest photo".
- Typed dates that are invalid or out of range are ignored without any message.
- The page has no banner landmark and its heading outline is incomplete.

Nothing tests accessibility, so these gaps went unnoticed.

## What Changes

- Add a persistent, visually hidden live region that announces loading ("Loading the picture for …") and the result ("Showing …"). Errors are still announced as alerts.
- After "Return to latest photo" is activated (and then hides itself), move focus to a stable element instead of letting it fall to the page body.
- Give the date field a hint with its format and allowed range, and show an error message for an unparseable, too-early or too-late date.
- Wrap the toolbar in a `<header>` banner landmark and make the headings a proper outline:
  - `h1` is the site name.
  - Each card has an `h2`; the media card's is visually hidden.
- Describe videos with the entry's explanation (`aria-describedby`). NASA provides no caption tracks, and that limitation is documented.
- Tell users that links opening a new tab do so, and set the document title to the entry being shown.
- Add automated axe-core checks to the client unit tests (no WCAG A/AA violations in the loaded, loading and error states or for each media kind), and fix any contrast issues they or a browser audit find.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `apod-viewer`: adds accessibility requirements:
  - status announcements
  - focus after return-to-latest
  - date input errors and hints
  - landmarks and headings
  - a description for video media
  - a document title for each entry
  - no automated WCAG 2.2 AA violations

## Impact

- **Code:**
  - `src/app/app.{html,scss,ts}`
  - `src/app/apod-store.ts`
  - `src/app/date-panel/*`
  - `src/app/apod-media/*`
  - `src/app/apod-details/*`
  - `src/styles.scss`
- **Tests:** new axe helper under `src/app/testing/`, plus new and updated specs for the components above.
- **Dependencies:** `axe-core` as a devDependency.
- **Unaffected:** the server and API.

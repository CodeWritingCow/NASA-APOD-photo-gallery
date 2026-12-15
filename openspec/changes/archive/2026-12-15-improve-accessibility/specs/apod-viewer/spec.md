## ADDED Requirements

### Requirement: Announce entry changes to assistive technology
The viewer SHALL keep a polite status message region on the page at all times. While an entry is loading, the region SHALL say which entry is loading. Once it arrives, the region SHALL name the entry shown. Errors SHALL be announced assertively as alerts.

#### Scenario: Loading announced
- **WHEN** the visitor selects 2017-02-01
- **THEN** the status region reads that the picture for that date is loading

#### Scenario: Result announced
- **WHEN** the entry for 2017-02-01 finishes loading
- **THEN** the status region names the entry's title and date

#### Scenario: Error announced
- **WHEN** an entry request fails
- **THEN** the error message is exposed as an alert

#### Scenario: Region persists across states
- **WHEN** the viewer moves between loading, loaded and error states
- **THEN** the same status region stays in the page and only its text changes

### Requirement: Keep keyboard focus after returning to the latest entry
When the visitor activates the return-to-latest control, the control disappears. Keyboard focus SHALL then move to a visible element of the date calendar instead of being lost.

#### Scenario: Focus after return
- **WHEN** a keyboard user activates the return-to-latest control
- **THEN** focus moves to an element inside the date calendar, not the page body

### Requirement: Explain invalid typed dates
The date field SHALL show the expected format and the allowed date range as a hint. When the typed text is not a valid date, or the date is before 1995-06-16 or after the latest selectable date (the later of the visitor's today and the latest entry's date), the field SHALL show an error message saying which problem it is. The error SHALL be associated with the field, and the displayed entry SHALL stay unchanged.

#### Scenario: Unparseable text
- **WHEN** the visitor types text that is not a date into the date field
- **THEN** an error message says the date is not valid and the displayed entry does not change

#### Scenario: Date before the first entry
- **WHEN** the visitor types a date before 1995-06-16
- **THEN** an error message says the earliest date is June 16, 1995

#### Scenario: Future date
- **WHEN** the visitor types a date after the latest selectable date
- **THEN** an error message says the date cannot be in the future

#### Scenario: Latest entry dated after the visitor's today
- **GIVEN** the latest entry is dated one day after the visitor's local date
- **WHEN** the visitor leaves the date field showing that date
- **THEN** no error message is shown

### Requirement: Page landmarks and heading outline
The page SHALL expose:
- a banner landmark containing the site name and header links
- a main landmark containing the media, details and date cards
- a content-info landmark for the footer

The site name SHALL be the only level-1 heading. The media, details and date cards SHALL each start with a level-2 heading. The media card's heading MAY be visually hidden.

#### Scenario: Landmarks present
- **WHEN** the page is displayed
- **THEN** banner, navigation, main and content-info landmarks are present and every visible content element is inside a landmark

#### Scenario: Heading outline
- **WHEN** an entry is displayed
- **THEN** the headings are one level-1 heading followed by level-2 headings, with no skipped levels

### Requirement: Describe video media
An inline frame or native video player SHALL have an accessible name naming the entry. It SHALL also be described by the entry's explanation text.

#### Scenario: Video described
- **WHEN** a video entry is displayed in an inline frame or native player
- **THEN** the player's accessible description is the entry's explanation

### Requirement: Identify links that open a new tab
Links that open in a new browser tab SHALL say so in their accessible name.

#### Scenario: Download link
- **WHEN** an image entry's download link is read by a screen reader
- **THEN** its accessible name includes that it opens in a new tab

### Requirement: Document title names the entry
The document title SHALL name the displayed entry, followed by the site name. While no entry is displayed, it SHALL be the site name alone.

#### Scenario: Entry shown
- **WHEN** the entry titled "Galaxy" is displayed
- **THEN** the document title is "Galaxy – NASA Space Photos"

#### Scenario: Loading or error
- **WHEN** no entry is displayed
- **THEN** the document title is "NASA Space Photos"

### Requirement: No automated WCAG 2.2 AA violations
In the loaded, loading and error states, and for image, embedded-video, video-file and link-fallback media, an automated accessibility scan for WCAG 2.0, 2.1 and 2.2 Level A and AA rules SHALL report no violations.

#### Scenario: Automated scan
- **WHEN** the automated scan runs against each of these states and media kinds
- **THEN** it reports zero violations

## MODIFIED Requirements

### Requirement: Select a date within the valid range
The viewer SHALL let the visitor choose a date with a date picker and with an inline calendar. Selectable dates SHALL be limited to 1995-06-16 through the later of the visitor's local date of today and the date of NASA's latest entry, once it is known.

#### Scenario: Pick a past date
- **WHEN** the visitor selects 2017-02-01 in the date picker or calendar
- **THEN** the viewer requests and displays the entry for 2017-02-01

#### Scenario: Dates outside the range are not selectable
- **WHEN** the visitor opens the date picker or calendar
- **THEN** dates before 1995-06-16 and after the latest selectable date are disabled

#### Scenario: Latest entry dated after the visitor's today
- **GIVEN** NASA's latest entry is dated one day after the visitor's local date
- **WHEN** the visitor opens the date picker or calendar
- **THEN** the latest entry's date is selectable and later dates are disabled

#### Scenario: Picker and calendar stay in sync
- **WHEN** the visitor changes the date with one control
- **THEN** the other control shows the same date

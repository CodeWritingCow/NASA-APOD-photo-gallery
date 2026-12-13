# apod-viewer Specification

## Purpose

Lets visitors browse NASA's Astronomy Picture of the Day by calendar date, viewing each entry's media and description and downloading its images.

## Requirements

### Requirement: Show the latest entry on load
When the page opens, the viewer SHALL request NASA's latest APOD entry without naming a date, display it, and set the date controls to that entry's date.

#### Scenario: Initial load
- **WHEN** a visitor opens the app
- **THEN** the viewer displays NASA's latest entry and both date controls show that entry's date

#### Scenario: Visitor ahead of NASA's publishing day
- **GIVEN** the visitor's local date is already one day past the date of NASA's latest entry
- **WHEN** the visitor opens the app
- **THEN** the viewer displays NASA's latest entry rather than an error

### Requirement: Select a date within the valid range
The viewer SHALL let the visitor choose a date with a date picker and with an inline calendar. Selectable dates SHALL be limited to 1995-06-16 through the visitor's local date of today.

#### Scenario: Pick a past date
- **WHEN** the visitor selects 2017-02-01 in the date picker or calendar
- **THEN** the viewer requests and displays the entry for 2017-02-01

#### Scenario: Dates outside the range are not selectable
- **WHEN** the visitor opens the date picker or calendar
- **THEN** dates before 1995-06-16 and after today are disabled

#### Scenario: Picker and calendar stay in sync
- **WHEN** the visitor changes the date with one control
- **THEN** the other control shows the same date

### Requirement: Requested date matches the selected local date
The date sent to the server SHALL be the calendar date the visitor selected in their own time zone, formatted as `YYYY-MM-DD`, with no shift through UTC.

#### Scenario: Evening selection west of UTC
- **GIVEN** the visitor's time zone is UTC-08:00 and their local time is 2026-03-10 20:00
- **WHEN** the visitor selects 2026-03-10
- **THEN** the request uses the date `2026-03-10`, not `2026-03-11`

#### Scenario: Morning selection east of UTC
- **GIVEN** the visitor's time zone is UTC+10:00 and their local time is 2026-03-10 07:00
- **WHEN** the visitor selects 2026-03-10
- **THEN** the request uses the date `2026-03-10`, not `2026-03-09`

### Requirement: Display entry details
For a loaded entry the viewer SHALL show its title, its explanation as plain text, and the selected date. It SHALL show a "Credit:" line only when the entry has a credit.

#### Scenario: Entry with credit
- **WHEN** an entry with a credit value is displayed
- **THEN** the title, explanation, date and a "Credit:" line are shown

#### Scenario: Entry without credit
- **WHEN** an entry has no credit value
- **THEN** no credit line is shown

### Requirement: Render image entries
When an entry's media type is image, the viewer SHALL display the image and offer a standard-resolution download link. It SHALL offer an HD link only when the entry has an HD URL.

#### Scenario: Image with HD version
- **WHEN** an image entry with an HD URL is displayed
- **THEN** the image is shown with a download link to the image URL and an HD link to the HD URL

#### Scenario: Image without HD version
- **WHEN** an image entry has no HD URL
- **THEN** no HD link is shown

#### Scenario: Image alt text
- **WHEN** an image entry has alt text
- **THEN** the image uses it as its alternative text, falling back to the title when there is none

### Requirement: Link to NASA's page when media is unavailable
When an entry has no media URL, the viewer SHALL link to the entry's NASA article page if one is known.

#### Scenario: Entry without media URL
- **WHEN** an entry with a NASA article page but no media URL is displayed
- **THEN** the viewer shows a link to that article page in place of the media

### Requirement: Render video entries
When an entry's media type is video, the viewer SHALL play an https video URL inline: an embeddable player page (`video_kind` `embed`) in an inline frame, and a video file (`video_kind` `file`) in a native video player with playback controls, showing the entry's poster before playback when one is given. When the kind is missing or unknown, or the URL is not https, the viewer SHALL show a link to the video instead. The viewer SHALL NOT show image download links for video entries.

#### Scenario: Video entry
- **WHEN** the entry for 2017-02-01, a video, is displayed
- **THEN** the video plays in an embedded frame and no download or HD links are shown

#### Scenario: Video file entry
- **WHEN** the entry for 2026-10-16, a video file with a poster, is displayed
- **THEN** the video plays in a native player with controls, the poster shows before playback, no inline frame is used, and no download or HD links are shown

#### Scenario: Video of unknown kind
- **WHEN** a video entry with an https URL but no recognized `video_kind` is displayed
- **THEN** the viewer shows a link to the video and neither an inline frame nor a native player

#### Scenario: Non-https video
- **WHEN** a video entry whose URL is not https is displayed
- **THEN** the viewer shows a link to the video and neither an inline frame nor a native player

### Requirement: Download actions work on every screen size
The download and HD actions SHALL be usable at every supported viewport width, including phones, and SHALL point to the same targets at every width.

#### Scenario: Phone-width download
- **WHEN** a visitor on a phone-width screen activates the download action for an image entry
- **THEN** the image URL opens or downloads

#### Scenario: Phone-width HD
- **WHEN** a visitor on a phone-width screen activates the HD action for an image entry with an HD URL
- **THEN** the HD URL opens or downloads

### Requirement: Return to the latest entry
The viewer SHALL offer a control that loads NASA's latest entry and resets the date controls to its date. The control SHALL be visible only while another date is selected.

#### Scenario: Return from a past date
- **WHEN** a past date is selected and the visitor activates the return-to-latest control
- **THEN** NASA's latest entry is displayed and both date controls show its date

#### Scenario: Hidden on the latest entry
- **WHEN** the selected date is the latest entry's date
- **THEN** the return-to-latest control is not shown

### Requirement: Loading state
While an entry request is in progress, the viewer SHALL show a loading indicator.

#### Scenario: Slow response
- **WHEN** the visitor selects a date and the response has not yet arrived
- **THEN** a loading indicator is shown until the entry or an error is displayed

### Requirement: Error state
When an entry request fails, the viewer SHALL show a readable error message in place of the entry and SHALL keep the date controls usable.

#### Scenario: Rate limit
- **WHEN** the server responds that the NASA rate limit was exceeded
- **THEN** the viewer explains that too many requests were made and suggests trying later

#### Scenario: Entry unavailable
- **WHEN** the server responds that no entry exists for the requested date, or that the request failed
- **THEN** the viewer shows an error message and the visitor can pick another date

### Requirement: Latest selection wins
If the visitor changes the date while an earlier request is in progress, the viewer SHALL display only the entry for the most recently selected date.

#### Scenario: Rapid date changes
- **WHEN** the visitor selects date A and then date B before A's response arrives
- **THEN** the entry for B is displayed, even if A's response arrives last

### Requirement: Site header and footer
The page SHALL show a header with the site name and links to the project's GitHub repository and the author's portfolio, and a footer with the author credit and the statement that the site is powered by NASA's API.

#### Scenario: Header and footer visible
- **WHEN** the page is displayed
- **THEN** the header shows "NASA Space Photos" with GitHub and Portfolio links, and the footer shows the author credit and the NASA API attribution

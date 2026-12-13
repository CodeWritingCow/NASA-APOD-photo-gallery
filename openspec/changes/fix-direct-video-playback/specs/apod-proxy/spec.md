# Spec Delta

## MODIFIED Requirements

### Requirement: Normalized entry shape
Each entry returned by the server SHALL carry `date`, `title`, `media_type` and a plain-text `explanation`. It MAY carry `url` (the image or video itself, never an article page), `hdurl` (a full-resolution image, never a generic placeholder), plain-text `credit`, plain-text `alt` and `permalink` (NASA's article page). Text fields SHALL contain no HTML tags or entities.

#### Scenario: Image entry
- **WHEN** NASA's entry for a date is an image whose page shows `https://assets.science.nasa.gov/.../photo.jpg`
- **THEN** the response's `url` is that image's address, `hdurl` is NASA's full-resolution image, `media_type` is `image`, and it has no `video_kind` or `poster`

#### Scenario: Video entry
- **WHEN** NASA's entry for 2017-02-01 is a video embedded from `//www.youtube.com/embed/Zg9Y4g4e1mU?rel=0`
- **THEN** the response's `url` is `https://www.youtube.com/embed/Zg9Y4g4e1mU?rel=0` and it has no `hdurl`

#### Scenario: Placeholder HD image
- **WHEN** NASA reports a generic placeholder graphic as the entry's HD image
- **THEN** the response has no `hdurl`

#### Scenario: HTML text
- **WHEN** NASA's explanation is `<strong>Explanation:</strong> Based on its <a href="...">orbit</a> &amp; more` and its credit is `<b> Image Credit: </b> <a href="...">Jane Doe</a>`
- **THEN** the response's `explanation` is `Based on its orbit & more` and its `credit` is `Jane Doe`

## ADDED Requirements

### Requirement: Video kind
A video entry with a `url` SHALL carry `video_kind`: `embed` when the URL is an embeddable player page, `file` when it is a video file. Entries without a video `url` SHALL NOT carry `video_kind`.

#### Scenario: Embedded player
- **WHEN** NASA's entry for 2017-02-01 is a video embedded from `//www.youtube.com/embed/Zg9Y4g4e1mU?rel=0`
- **THEN** the response's `video_kind` is `embed`

#### Scenario: Video file
- **WHEN** NASA's entry for 2026-10-16 is a video whose page plays `https://assets.science.nasa.gov/.../CRS35-Holland30s1080p.mp4`
- **THEN** the response's `url` is the `.mp4` address and its `video_kind` is `file`

#### Scenario: Video without a media URL
- **WHEN** NASA's entry is a video and its page shows no player or video file
- **THEN** the response has no `url` and no `video_kind`

### Requirement: Video file poster
A `file` video MAY carry `poster`: NASA's still image for the video, never a generic placeholder. Embedded videos and images SHALL NOT carry `poster`, and video entries SHALL NOT carry `hdurl`.

#### Scenario: Video file with a still
- **WHEN** NASA's entry for 2026-10-16 is a video file whose HD image is `https://assets.science.nasa.gov/.../CRS35-Holland30s1080p.jpg`
- **THEN** the response's `poster` is the `.jpg` address and it has no `hdurl`

#### Scenario: Video file with a placeholder still
- **WHEN** NASA's entry is a video file and NASA reports a generic placeholder graphic as its HD image
- **THEN** the response's `video_kind` is `file` and it has no `poster`

#### Scenario: Embedded video
- **WHEN** NASA's entry for 2017-02-01, an embedded video, is returned
- **THEN** the response has no `poster`

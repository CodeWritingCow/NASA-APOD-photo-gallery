# Spec Delta

## MODIFIED Requirements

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

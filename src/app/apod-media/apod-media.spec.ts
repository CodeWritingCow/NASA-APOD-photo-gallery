import { TestBed } from '@angular/core/testing';
import { ApodEntry } from '../apod-store';
import { expectNoA11yViolations } from '../testing/axe';
import { ApodMedia } from './apod-media';

const image: ApodEntry = {
  date: '2026-12-11',
  title: 'Galaxy',
  explanation: 'Text',
  media_type: 'image',
  url: 'https://apod.nasa.gov/apod/image/galaxy.jpg',
  hdurl: 'https://apod.nasa.gov/apod/image/galaxy_hd.jpg',
};

async function render(entry: ApodEntry) {
  const fixture = TestBed.createComponent(ApodMedia);
  fixture.componentRef.setInput('entry', entry);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

/** The text of the element that describes `target`, which must stay hidden. */
function description(el: HTMLElement, target: Element): string | undefined {
  const id = target.getAttribute('aria-describedby');
  const node = id ? el.querySelector<HTMLElement>(`[id="${id}"]`) : null;
  expect(node?.hidden).toBe(true);
  return node?.textContent ?? undefined;
}

describe('ApodMedia', () => {
  it('shows an image with download and HD links', async () => {
    const el = await render(image);
    expect(el.querySelector('img')?.getAttribute('src')).toBe(image.url);
    expect(el.querySelector('img')?.getAttribute('alt')).toBe('Galaxy');

    const download = el.querySelector<HTMLAnchorElement>('a.download')!;
    const hd = el.querySelector<HTMLAnchorElement>('a.hd')!;
    expect(download.getAttribute('href')).toBe(image.url);
    expect(hd.getAttribute('href')).toBe(image.hdurl);
    // Same targets at every width; icon-only buttons on phones keep a label
    // that contains the visible text and says a new tab opens.
    expect(download.getAttribute('aria-label')).toBe('Download image (opens in new tab)');
    expect(hd.getAttribute('aria-label')).toBe('Download HD version (opens in new tab)');
    expect(el.querySelector('iframe')).toBeNull();
  });

  it("uses NASA's alt text, falling back to the title", async () => {
    let el = await render({ ...image, alt: 'Two galaxies merging' });
    expect(el.querySelector('img')?.getAttribute('alt')).toBe('Two galaxies merging');
    el = await render({ ...image, alt: undefined });
    expect(el.querySelector('img')?.getAttribute('alt')).toBe('Galaxy');
  });

  it("links to NASA's article page when there is no media URL", async () => {
    const permalink = 'https://science.nasa.gov/image-article/apod-2017-february-1-x/';
    const el = await render({
      ...image,
      media_type: 'video',
      url: undefined,
      hdurl: undefined,
      permalink,
    });
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('img')).toBeNull();
    const link = el.querySelector<HTMLAnchorElement>('a.permalink');
    expect(link?.getAttribute('href')).toBe(permalink);
    expect(link?.textContent).toContain('(opens in new tab)');
    expect(el.querySelector('a.download')).toBeNull();
  });

  it('omits the HD link when the entry has no HD URL', async () => {
    const el = await render({ ...image, hdurl: undefined });
    expect(el.querySelector('a.download')).not.toBeNull();
    expect(el.querySelector('a.hd')).toBeNull();
  });

  it('embeds an https video and shows no download links', async () => {
    const el = await render({
      ...image,
      media_type: 'video',
      url: 'https://www.youtube.com/embed/abc123?rel=0',
      video_kind: 'embed',
      hdurl: undefined,
    });
    const frame = el.querySelector('iframe');
    expect(frame?.getAttribute('src')).toBe('https://www.youtube.com/embed/abc123?rel=0');
    expect(frame?.getAttribute('title')).toBe('Galaxy');
    expect(description(el, frame!)).toBe('Text');
    expect(el.querySelector('video')).toBeNull();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('a.download')).toBeNull();
    expect(el.querySelector('a.hd')).toBeNull();
  });

  it('falls back to a plain link for a non-https video', async () => {
    for (const video_kind of ['embed', 'file']) {
      const el = await render({
        ...image,
        media_type: 'video',
        url: 'http://example.com/video',
        video_kind,
        hdurl: undefined,
      });
      expect(el.querySelector('iframe')).toBeNull();
      expect(el.querySelector('video')).toBeNull();
      const link = el.querySelector<HTMLAnchorElement>('.fallback a');
      expect(link?.getAttribute('href')).toBe('http://example.com/video');
    }
  });

  const mp4 = 'https://assets.science.nasa.gov/apod/2026/october/clip.mp4';
  const still = 'https://assets.science.nasa.gov/apod/2026/october/clip.jpg';

  it('plays a video file in a native player with its poster', async () => {
    const el = await render({
      ...image,
      media_type: 'video',
      url: mp4,
      video_kind: 'file',
      poster: still,
      hdurl: undefined,
    });
    const video = el.querySelector('video');
    expect(video).not.toBeNull();
    expect(video!.hasAttribute('controls')).toBe(true);
    expect(video!.getAttribute('src')).toBe(mp4);
    expect(video!.getAttribute('poster')).toBe(still);
    expect(video!.getAttribute('aria-label')).toBe('Galaxy');
    expect(description(el, video!)).toBe('Text');
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('a.download')).toBeNull();
    expect(el.querySelector('a.hd')).toBeNull();
  });

  it('omits a missing or non-https poster', async () => {
    for (const poster of [undefined, 'http://example.com/still.jpg']) {
      const el = await render({
        ...image,
        media_type: 'video',
        url: mp4,
        video_kind: 'file',
        poster,
        hdurl: undefined,
      });
      expect(el.querySelector('video')?.getAttribute('src')).toBe(mp4);
      expect(el.querySelector('video')?.hasAttribute('poster')).toBe(false);
    }
  });

  it('links to a video whose kind is missing or unknown', async () => {
    for (const video_kind of [undefined, 'hologram']) {
      const el = await render({
        ...image,
        media_type: 'video',
        url: mp4,
        video_kind,
        hdurl: undefined,
      });
      expect(el.querySelector('iframe')).toBeNull();
      expect(el.querySelector('video')).toBeNull();
      expect(el.querySelector<HTMLAnchorElement>('.fallback a')?.getAttribute('href')).toBe(mp4);
      expect(el.querySelector('a.download')).toBeNull();
    }
  });

  it('has no WCAG A/AA violations for any media kind', async () => {
    const video = { ...image, media_type: 'video', hdurl: undefined };
    const entries: ApodEntry[] = [
      image,
      { ...video, url: 'https://www.youtube.com/embed/abc123', video_kind: 'embed' },
      { ...video, url: mp4, video_kind: 'file', poster: still },
      { ...video, url: 'http://example.com/video', video_kind: 'embed' },
      { ...video, url: undefined, permalink: 'https://science.nasa.gov/x/' },
    ];
    for (const entry of entries) {
      await expectNoA11yViolations(await render(entry));
    }
  });
});

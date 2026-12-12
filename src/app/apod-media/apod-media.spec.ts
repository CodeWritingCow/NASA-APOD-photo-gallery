import { TestBed } from '@angular/core/testing';
import { ApodEntry } from '../apod-store';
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

describe('ApodMedia', () => {
  it('shows an image with download and HD links', async () => {
    const el = await render(image);
    expect(el.querySelector('img')?.getAttribute('src')).toBe(image.url);
    expect(el.querySelector('img')?.getAttribute('alt')).toBe('Galaxy');

    const download = el.querySelector<HTMLAnchorElement>('a.download')!;
    const hd = el.querySelector<HTMLAnchorElement>('a.hd')!;
    expect(download.getAttribute('href')).toBe(image.url);
    expect(hd.getAttribute('href')).toBe(image.hdurl);
    // Same targets at every width; icon-only buttons on phones keep a label.
    expect(download.getAttribute('aria-label')).toBe('Download image');
    expect(hd.getAttribute('aria-label')).toBe('Download HD version');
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
    const el = await render({ ...image, media_type: 'video', url: undefined, hdurl: undefined, permalink });
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector<HTMLAnchorElement>('a.permalink')?.getAttribute('href')).toBe(permalink);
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
      hdurl: undefined,
    });
    const frame = el.querySelector('iframe');
    expect(frame?.getAttribute('src')).toBe('https://www.youtube.com/embed/abc123?rel=0');
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('a.download')).toBeNull();
    expect(el.querySelector('a.hd')).toBeNull();
  });

  it('falls back to a plain link for a non-https video', async () => {
    const el = await render({
      ...image,
      media_type: 'video',
      url: 'http://example.com/video',
      hdurl: undefined,
    });
    expect(el.querySelector('iframe')).toBeNull();
    const link = el.querySelector<HTMLAnchorElement>('.fallback a');
    expect(link?.getAttribute('href')).toBe('http://example.com/video');
  });
});

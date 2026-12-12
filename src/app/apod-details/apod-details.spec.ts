import { TestBed } from '@angular/core/testing';
import { ApodEntry } from '../apod-store';
import { ApodDetails } from './apod-details';

const entry: ApodEntry = {
  date: '2017-02-01',
  title: 'Comet Tail',
  explanation: 'A long explanation.',
  media_type: 'image',
  url: 'https://apod.test/a.jpg',
};

async function render(e: ApodEntry, date: Date | null = new Date(2017, 1, 1)) {
  const fixture = TestBed.createComponent(ApodDetails);
  fixture.componentRef.setInput('entry', e);
  fixture.componentRef.setInput('date', date);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('ApodDetails', () => {
  it('shows title, date, explanation and copyright', async () => {
    const el = await render({ ...entry, copyright: '\nJane   Doe\n' });
    expect(el.querySelector('.title')?.textContent).toBe('Comet Tail');
    expect(el.querySelector('.date')?.textContent).toContain('February 1, 2017');
    expect(el.querySelector('.explanation')?.textContent).toBe('A long explanation.');
    expect(el.querySelector('.copyright')?.textContent).toBe('Copyright: Jane Doe');
  });

  it('shows no copyright line when the entry has none', async () => {
    const el = await render(entry);
    expect(el.querySelector('.copyright')).toBeNull();
    expect(el.textContent).not.toContain('Copyright');
  });
});

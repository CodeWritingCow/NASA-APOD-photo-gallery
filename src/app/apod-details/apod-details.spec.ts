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
  it('shows title, date, explanation and credit', async () => {
    const el = await render({ ...entry, credit: ' Jane Doe ' });
    expect(el.querySelector('.title')?.textContent).toBe('Comet Tail');
    expect(el.querySelector('.date')?.textContent).toContain('February 1, 2017');
    expect(el.querySelector('.explanation')?.textContent).toBe('A long explanation.');
    expect(el.querySelector('.credit')?.textContent).toBe('Credit: Jane Doe');
  });

  it('shows no credit line when the entry has none', async () => {
    for (const e of [entry, { ...entry, credit: '' }]) {
      const el = await render(e);
      expect(el.querySelector('.credit')).toBeNull();
      expect(el.textContent).not.toContain('Credit');
    }
  });
});

import { a11yViolations, expectNoA11yViolations } from './axe';

describe('a11y test helper', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => host.remove());

  it('reports a known violation', async () => {
    host.innerHTML = '<img src="x.png">';
    const violations = await a11yViolations(host);
    expect(violations.some((v) => v.startsWith('image-alt:'))).toBe(true);
  });

  it('passes accessible markup', async () => {
    host.innerHTML = '<img src="x.png" alt="A galaxy">';
    await expectNoA11yViolations(host);
  });
});

import axe from 'axe-core';

/** WCAG 2.0, 2.1 and 2.2 Level A and AA rules. */
const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Run axe's WCAG A/AA rules on `el`; resolve with a readable line per violation. */
export async function a11yViolations(el: Element): Promise<string[]> {
  const results = await axe.run(el, {
    runOnly: { type: 'tag', values: WCAG_AA_TAGS },
    // Framed content is third-party (e.g. YouTube), and jsdom can't message frames anyway.
    iframes: false,
    // jsdom does no layout or painting, so contrast is checked in a real browser instead.
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
  );
}

/** Fail the test when axe finds any WCAG A/AA violation in `el`. */
export async function expectNoA11yViolations(el: Element): Promise<void> {
  expect(await a11yViolations(el)).toEqual([]);
}

import { expect, test } from 'bun:test';

import { Glob } from 'bun';

// Next.js and Nextra style these.
const EXTERNAL = /^(nx-|nextra-|x:)/;

test('every class in the pages and components has a rule in globals.css', async () => {
  const root = `${import.meta.dir}/..`;
  const css = (await Bun.file(`${root}/app/globals.css`).text()).replace(/@media[^{]*\{[\s\S]*?\n\}/g, '');
  const missing = new Set<string>();
  for (const file of new Glob('{app,components,content}/**/*.{tsx,mdx}').scanSync(root)) {
    const source = await Bun.file(`${root}/${file}`).text();
    for (const [, names] of source.matchAll(/className=["']([^"']+)["']/g)) {
      for (const name of names.split(/\s+/)) {
        const hasRule = new RegExp(`\\.${name}(?![\\w-])`).test(css);
        if (!hasRule && !EXTERNAL.test(name)) missing.add(`${name} (${file})`);
      }
    }
  }
  expect([...missing]).toEqual([]);
});

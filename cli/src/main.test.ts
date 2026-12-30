import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { generate } from './main';

test('a schema that fails to load leaves the previous output in place', async () => {
  const output = mkdtempSync(join(tmpdir(), 'gqlts-generate-'));
  try {
    writeFileSync(join(output, 'index.js'), '// previous client');

    await expect(generate({ schema: 'type Query { user: Missing }', output })).rejects.toThrow('Missing');
    expect(existsSync(join(output, 'index.js'))).toBe(true);
  } finally {
    rmSync(output, { force: true, recursive: true });
  }
});

// Runs after the build: loads the published entry points the way consumers do.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { createClient, extractFiles, Observable } from '@gqlts/runtime';
import { extractFiles as extractFilesFromSubpath } from '@gqlts/runtime/extract-files';
import { createFetcher } from '@gqlts/runtime/fetcher';

const require = createRequire(import.meta.url);

for (const [name, value] of Object.entries({
  createClient,
  createFetcher,
  extractFiles,
  extractFilesFromSubpath,
  Observable,
})) {
  if (typeof value !== 'function') throw new Error(`ESM build: ${name} is not exported`);
}

if (typeof require('@gqlts/runtime').createClient !== 'function') throw new Error('CommonJS build: no createClient');

// Workspace installs hoist everything, so an undeclared package only fails in a consumer's install.
const { dependencies } = require('../package.json');
for (const directory of ['dist', 'esm']) {
  for (const file of readdirSync(directory, { recursive: true, encoding: 'utf8' }).filter((name) =>
    name.endsWith('.js'),
  )) {
    const code = readFileSync(`${directory}/${file}`, 'utf8');
    for (const [, name] of code.matchAll(/(?:from |require\()['"]((?:@[^/'"]+\/)?[^./'"][^/'"]*)/g)) {
      if (!dependencies[name]) throw new Error(`${directory}/${file} imports "${name}", which is not a dependency`);
    }
  }
}

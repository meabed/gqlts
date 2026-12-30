// Runs after the build: imports the published ESM entry points the way a Node.js ES module does.
import { createClient, extractFiles, Observable } from '@gqlts/runtime';
import { extractFiles as extractFilesFromSubpath } from '@gqlts/runtime/extract-files';
import { createFetcher } from '@gqlts/runtime/fetcher';

for (const [name, value] of Object.entries({
  createClient,
  createFetcher,
  extractFiles,
  extractFilesFromSubpath,
  Observable,
})) {
  if (typeof value !== 'function') throw new Error(`ESM build: ${name} is not exported`);
}

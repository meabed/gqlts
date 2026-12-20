// Writes src/schema.graphql, the committed contract the backend SDK is generated from.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { lexicographicSortSchema, printSchema } from 'graphql';

import { appSchema } from './schema';

// Resolved from the package root so it works from both src/ and the built dist/.
writeFileSync(join(__dirname, '../src/schema.graphql'), `${printSchema(lexicographicSortSchema(appSchema))}\n`);

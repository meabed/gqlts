import { resolve } from 'path';

import { build } from 'esbuild';
import camelCase from 'lodash/camelCase';

import { Config } from '../config';
import { ensurePath, writeFileToPath } from '../helpers/files';
import { renderFiles } from '../render/renderFiles';
import { Task } from './task';

function toStandaloneGlobalName(packageName: string) {
  const globalName = camelCase(packageName.replace(/^@/, '').replace('/', '-')) || 'gqltsSdk';

  return /^[A-Za-z_$]/.test(globalName) ? globalName : `_${globalName}`;
}

export function clientTasks(config: Config): Task[] {
  if (!config.output) throw new Error('`output` must be defined in the config');

  const output = config.output;
  const standaloneName = config['standalone-name'];

  return [
    {
      title: `writing the client to ${output}`,
      task: async ({ schema }) => {
        // Rendered before the directory is cleared, so a failure keeps the previous client.
        const files = Object.entries(renderFiles(schema, config));
        await ensurePath([output], true);
        await Promise.all(files.map(([name, content]) => writeFileToPath([output, name], content)));
      },
    },
    // Bundles the files written above, so it runs after them.
    ...(standaloneName
      ? [
          {
            title: `writing UMD`,
            task: () =>
              build({
                entryPoints: [resolve(output, 'index.js')],
                outfile: resolve(output, 'standalone.js'),
                bundle: true,
                format: 'iife',
                globalName: toStandaloneGlobalName(standaloneName),
                minify: Boolean(config['standalone-compress']),
                platform: 'browser',
                target: 'es2018',
              }),
          },
        ]
      : []),
  ];
}

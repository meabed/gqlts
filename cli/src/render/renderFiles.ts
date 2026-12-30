import type { GraphQLSchema } from 'graphql';

import type { Config } from '../config';
import { renderClientCjs, renderClientEsm } from './client/renderClient';
import { renderClientDefinition } from './client/renderClientDefinition';
import { RenderContext } from './common/RenderContext';
import { renderRequestTypes } from './requestTypes/renderRequestTypes';
import { renderResponseTypes } from './responseTypes/renderResponseTypes';
import { renderSchema } from './schema/renderSchema';
import { renderTypeGuards } from './typeGuards/renderTypeGuards';
import { renderTypeMap } from './typeMap/renderTypeMap';

export type RenderConfig = Omit<Config, 'schema' | 'output' | 'headers' | 'useGet' | 'verbose'>;

/** Renders the generated client in memory, as file contents by file name. Needs no file system, so it also runs in a browser. */
export function renderFiles(schema: GraphQLSchema, config: RenderConfig = {}): Record<string, string> {
  const render = (...renderers: ((schema: GraphQLSchema, ctx: RenderContext) => void)[]) => {
    const ctx = new RenderContext(schema, config);
    for (const renderer of renderers) renderer(schema, ctx);
    return ctx.toCode();
  };

  const files: Record<string, string> = {
    'schema.graphql': render(renderSchema),
    'schema.ts': render(renderResponseTypes, renderRequestTypes, renderTypeGuards),
    'index.d.ts': render(renderClientDefinition),
  };
  const typeMap = render(renderTypeMap);

  if (!config.onlyEsModules) {
    files['guards.cjs.js'] = render((_, ctx) => renderTypeGuards(schema, ctx, 'cjs'));
    files['types.cjs.js'] = `module.exports = ${typeMap}`;
    files['index.js'] = render(renderClientCjs);
  }
  if (!config.onlyCJSModules) {
    files['guards.esm.js'] = render((_, ctx) => renderTypeGuards(schema, ctx, 'esm'));
    files['types.esm.js'] = `export default ${typeMap}`;
    files[config.onlyEsModules ? 'index.js' : 'index.esm.js'] = render(renderClientEsm);
  }
  return files;
}

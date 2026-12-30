import type { GraphQLSchema } from 'graphql';

import type { Config } from '../../config';

/** Collects the code blocks of one generated file. */
export class RenderContext {
  private codeBlocks: string[] = [];

  constructor(
    public schema?: GraphQLSchema,
    public config?: Config,
  ) {}

  addCodeBlock(block: string) {
    if (block) this.codeBlocks.push(block);
  }

  toCode(separator = '\n\n') {
    return this.codeBlocks.join(separator);
  }
}

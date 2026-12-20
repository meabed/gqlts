import { randomUUID } from 'node:crypto';

import { isAsyncIterable, Plugin } from 'graphql-yoga';

import { IGraphQLContext } from './graphql-context';

export const useGraphqlAppExtension: Plugin<IGraphQLContext> = {
  onExecute() {
    return {
      onExecuteDone({ result, setResult, args: { contextValue: context } }) {
        const runtime = Date.now() - context.startTime;
        const requestId = context.request.headers.get('x-request-id') ?? randomUUID();
        context.res.setHeader('x-request-id', requestId);
        context.res.setHeader('x-runtime', runtime);

        if (isAsyncIterable(result)) {
          return;
        }

        setResult({ ...result, extensions: { ...result.extensions, requestId, runtime } });
      },
    };
  },
};

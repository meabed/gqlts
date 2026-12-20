import { useParserCache } from '@envelop/parser-cache';
import { useValidationCache } from '@envelop/validation-cache';
import { createYoga } from 'graphql-yoga';

import { IServerContext, IUserContext } from './graphql/graphql-context';
import { useGraphqlAppExtension } from './graphql/use-graphql-app-extension';
import { appSchema } from './schema';

const plugins = [useParserCache(), useValidationCache(), useGraphqlAppExtension];

export const yogaGraphQL = createYoga<IServerContext, IUserContext>({
  context: () => ({ startTime: Date.now() }),
  schema: appSchema,
  landingPage: false,
  multipart: true,
  parserAndValidationCache: true,
  plugins,
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { useParserCache } from '@envelop/parser-cache';
import { useValidationCache } from '@envelop/validation-cache';
import { GraphQLBigInt, GraphQLDateTime, GraphQLTime, GraphQLUUID } from 'graphql-scalars';
import { createSchema, createYoga } from 'graphql-yoga';

import { IGraphQLContext } from './graphql/graphql-context';
import { useGraphqlAppExtension } from './graphql/use-graphql-app-extension';
import { v1AddUser } from './mutation/v1-add-user.mutation';
import { v1DeleteUser } from './mutation/v1-delete-user.mutation';
import { v1UpdateProfileImage } from './mutation/v1-update-profile-image';
import { v1GetUser } from './query/v1-get-user';
import { v1SatHello } from './query/v1-say-hello.query';
import { v1ListUsers } from './subscription/v1-list-users.subscription';

// Resolved from the package root so it works from both src/ and the built dist/.
const typeDefs = readFileSync(join(__dirname, '../src/schema.graphql'), 'utf8');

export const appSchema = createSchema<IGraphQLContext>({
  typeDefs,
  resolvers: {
    BigInt: GraphQLBigInt,
    DateTime: GraphQLDateTime,
    Time: GraphQLTime,
    UUID: GraphQLUUID,
    Query: { v1SatHello },
    Mutation: { v1AddUser, v1DeleteUser, v1GetUser, v1UpdateProfileImage },
    Subscription: { v1ListUsers },
  },
});

const plugins = [useParserCache(), useValidationCache(), useGraphqlAppExtension];

export const yogaGraphQL = createYoga<IGraphQLContext>({
  async context(options) {
    return {
      ...options,
      req: options.req,
      res: options.res,
      startTime: Date.now(),
    };
  },
  schema: appSchema,
  landingPage: false,
  multipart: true,
  parserAndValidationCache: true,
  plugins,
});

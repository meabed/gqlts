import type { IncomingMessage, ServerResponse } from 'node:http';

import type { YogaInitialContext } from 'graphql-yoga';

// What the node:http adapter hands to yoga for every request.
export interface IServerContext {
  req: IncomingMessage;
  res: ServerResponse;
}

// What the yoga `context` factory adds on top.
export interface IUserContext {
  startTime: number;
}

export type IGraphQLContext = YogaInitialContext & IServerContext & IUserContext;

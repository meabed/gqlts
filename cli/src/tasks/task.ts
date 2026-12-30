import type { GraphQLSchema } from 'graphql';

export interface TaskContext {
  schema: GraphQLSchema;
}

export interface Task {
  title: string;
  task: (ctx: TaskContext) => Promise<unknown>;
}

import { IGraphQLContext } from '../graphql/graphql-context';

export async function v1SatHello(_root: unknown, args: { name: string; suffix?: string | null }, ctx: IGraphQLContext) {
  const { 'x-my-secret': mySecret } = ctx.req?.headers ?? {};
  const { name } = args;

  return { message: `Hello ${name}` + (mySecret ? ` - your secret is ${mySecret}` : '') };
}

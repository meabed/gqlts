import { builder } from '../builder';

const V1SatHelloOutput = builder.objectRef<{ message?: string | null }>('v1SatHelloOutput').implement({
  fields: (t) => ({ message: t.exposeString('message', { nullable: true }) }),
});

builder.queryField('v1SatHello', (t) =>
  t.field({
    type: V1SatHelloOutput,
    args: { name: t.arg.string({ required: true }), suffix: t.arg.string() },
    resolve: async (_root, { name }, ctx) => {
      const mySecret = ctx.request.headers.get('x-my-secret');
      return { message: `Hello ${name}` + (mySecret ? ` - your secret is ${mySecret}` : '') };
    },
  }),
);

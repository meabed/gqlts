import { builder } from '../builder';

const V1GetUserOutput = builder.objectRef<{ name?: string | null }>('v1GetUserOutput').implement({
  fields: (t) => ({ name: t.exposeString('name', { nullable: true }) }),
});

// A mutation in the published schema, which the SDK and the demo tests are built from.
builder.mutationField('v1GetUser', (t) =>
  t.field({
    type: V1GetUserOutput,
    args: { name: t.arg.string({ required: true }) },
    resolve: async () => ({}),
  }),
);

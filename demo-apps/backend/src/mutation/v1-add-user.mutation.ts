import { builder } from '../builder';

const V1AddUserOutput = builder.objectRef<{ name?: string | null }>('v1AddUserOutput').implement({
  fields: (t) => ({ name: t.exposeString('name', { nullable: true }) }),
});

builder.mutationField('v1AddUser', (t) =>
  t.field({
    type: V1AddUserOutput,
    args: { name: t.arg.string({ required: true }) },
    resolve: async () => ({}),
  }),
);

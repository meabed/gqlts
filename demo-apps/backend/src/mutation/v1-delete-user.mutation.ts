import { builder } from '../builder';

const V1DeleteUserOutput = builder.objectRef<{ name?: string | null }>('v1DeleteUserOutput').implement({
  fields: (t) => ({ name: t.exposeString('name', { nullable: true }) }),
});

builder.mutationField('v1DeleteUser', (t) =>
  t.field({
    type: V1DeleteUserOutput,
    args: { name: t.arg.string({ required: true }) },
    resolve: async () => ({}),
  }),
);

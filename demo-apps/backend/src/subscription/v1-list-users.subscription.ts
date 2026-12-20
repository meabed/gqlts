import { builder } from '../builder';

const V1ListUsersOutput = builder.objectRef<{ name?: string | null }>('v1ListUsersOutput').implement({
  fields: (t) => ({ name: t.exposeString('name', { nullable: true }) }),
});

builder.subscriptionField('v1ListUsers', (t) =>
  t.field({
    type: V1ListUsersOutput,
    args: { name: t.arg.string({ required: true }) },
    subscribe: async function* (_root, { name }) {
      yield { name };
    },
    resolve: (payload) => payload,
  }),
);

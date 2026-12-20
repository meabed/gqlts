export const v1ListUsers = {
  async *subscribe(_root: unknown, args: { name: string }) {
    yield { name: args.name };
  },
  resolve: (payload: { name: string }) => payload,
};

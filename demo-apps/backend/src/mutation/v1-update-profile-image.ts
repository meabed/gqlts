import { GraphQLError } from 'graphql';

import { builder } from '../builder';

const V1UpdateProfileImageOutput = builder
  .objectRef<{ success?: boolean | null; url?: string | null }>('v1UpdateProfileImageOutput')
  .implement({
    fields: (t) => ({
      success: t.exposeBoolean('success', { nullable: true }),
      url: t.exposeString('url', { nullable: true }),
    }),
  });

builder.mutationField('v1UpdateProfileImage', (t) =>
  t.field({
    type: V1UpdateProfileImageOutput,
    args: { image: t.arg({ type: 'File' }) },
    resolve: async (_root, { image }) => {
      let url = null;
      try {
        if (image) {
          const text = await image.text();
          url = `image-${text.length}-${Date.now()}`;
        }
      } catch (err) {
        console.error(err);
        throw new GraphQLError('Error');
      }

      return { success: true, url };
    },
  }),
);

import { GraphQLError } from 'graphql';

export async function v1UpdateProfileImage(_root: unknown, args: { image?: File | null }) {
  const { image } = args;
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
}

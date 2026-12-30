import { GraphQLArgument, GraphQLEnumValue, GraphQLField, GraphQLInputField, GraphQLNamedType } from 'graphql';

/** Renders a JSDoc block, which editors show on hover and in completions. */
export function comment({ text, deprecated }: { text?: string | null; deprecated?: string | null }) {
  const lines = text ? text.split('\n') : [];
  // A JSDoc tag runs until the next tag, so the description has to come first.
  if (deprecated) lines.push(`@deprecated ${deprecated.replace(/\s/g, ' ')}`);
  if (lines.length === 0) return '';

  // `*/` in a schema description would end the comment.
  const [first, ...rest] = lines.map((line) => line.replace(/\*\//g, '*\\/'));
  return rest.length === 0
    ? `\n/** ${first} */\n`
    : `\n/**\n${[first, ...rest].map((line) => ` * ${line}`).join('\n')}\n */\n`;
}

export function typeComment(type: GraphQLNamedType) {
  return comment({
    text: type.description,
  });
}

export function fieldComment(field: GraphQLEnumValue | GraphQLField<any, any, any>) {
  return comment({
    deprecated: field.deprecationReason,
    text: field.description,
  });
}

export function argumentComment(arg: GraphQLArgument | GraphQLInputField) {
  return comment({
    deprecated: arg.deprecationReason,
    text: arg.description,
  });
}

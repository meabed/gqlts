import {
  getNamedType,
  type GraphQLField,
  type GraphQLInputType,
  type GraphQLSchema,
  isAbstractType,
  isCompositeType,
  isEnumType,
  isInputObjectType,
  isLeafType,
  isListType,
  isNonNullType,
  isObjectType,
  isRequiredArgument,
  isRequiredInputField,
} from 'graphql';

type Field = GraphQLField<unknown, unknown>;
export type OperationKind = 'query' | 'mutation' | 'subscription';

const isCallable = (field: Field) => !field.args.some(isRequiredArgument);
const isPlainField = (field: Field) => isCallable(field) && isLeafType(getNamedType(field.type));

export const SETUP_CODE = `import { createClient } from './generated';

const client = createClient();
`;

/** A first program for any schema. */
export function starterCode(schema: GraphQLSchema): string {
  const fields = Object.values(schema.getQueryType()?.getFields() ?? {});
  const field =
    fields.find((item) => isCallable(item) && isObjectType(getNamedType(item.type))) ??
    fields.find((item) => isObjectType(getNamedType(item.type))) ??
    fields[0];
  return field ? `${SETUP_CODE}\n${operationCode(schema, 'query', field)}` : SETUP_CODE;
}

/** Code that calls one field, with a value for every required argument and a few plain fields selected. */
export function operationCode(schema: GraphQLSchema, kind: OperationKind, field: Field, taken = ''): string {
  let name = field.name;
  for (let count = 2; new RegExp(`\\b(const|let|function|import)\\b[^=;]*\\b${name}\\b`).test(taken); count++) {
    name = `${field.name}${count}`;
  }
  const args = field.args.filter(isRequiredArgument).map((arg) => `${arg.name}: ${sampleInput(arg.type)}`);
  const selection = selectionOf(schema, field);
  const request = args.length ? `[{ ${args.join(', ')} }${selection === 'true' ? '' : `, ${selection}`}]` : selection;

  if (kind === 'subscription') {
    return `client
  .subscription({
    ${field.name}: ${request.replaceAll('\n', '\n  ')},
  })
  .subscribe({
    next: ({ data }) => console.log(data?.${field.name}),
  });
`;
  }
  return `const { data: ${name} } = await client.${kind}({
  ${field.name}: ${request},
});
console.log(${name}?.${field.name});
`;
}

function selectionOf(schema: GraphQLSchema, field: Field): string {
  const type = getNamedType(field.type);
  if (!isCompositeType(type)) return 'true';
  if (isAbstractType(type)) {
    const members = schema.getPossibleTypes(type).slice(0, 2);
    const lines = members.map(
      (member) => `on_${member.name}: { ${plainFields(Object.values(member.getFields()), 2)} }`,
    );
    return `{\n    __typename: true,\n${lines.map((line) => `    ${line},\n`).join('')}  }`;
  }
  const names = plainFields(Object.values(type.getFields()), 4).split(', ');
  return `{\n${names.map((name) => `    ${name},\n`).join('')}  }`;
}

function plainFields(fields: Field[], limit: number) {
  const names = fields.filter(isPlainField).slice(0, limit);
  return (names.length ? names : [{ name: '__typename' }]).map(({ name }) => `${name}: true`).join(', ');
}

function sampleInput(type: GraphQLInputType): string {
  if (isNonNullType(type)) return sampleInput(type.ofType);
  if (isListType(type)) return `[${sampleInput(type.ofType)}]`;
  if (isEnumType(type)) return `'${type.getValues()[0]?.name}'`;
  if (isInputObjectType(type)) {
    const fields = Object.values(type.getFields()).filter(isRequiredInputField);
    return fields.length ? `{ ${fields.map((item) => `${item.name}: ${sampleInput(item.type)}`).join(', ')} }` : '{}';
  }
  switch (type.name) {
    case 'Int':
    case 'Float':
      return '1';
    case 'Boolean':
      return 'true';
    case 'ID':
      return `'1'`;
    default:
      return /date|time/i.test(type.name) ? `'2026-01-01T00:00:00Z'` : `'text'`;
  }
}

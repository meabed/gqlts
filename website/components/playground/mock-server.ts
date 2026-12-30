import {
  type DocumentNode,
  execute,
  type ExecutionResult,
  getNamedType,
  type GraphQLFieldResolver,
  type GraphQLOutputType,
  type GraphQLSchema,
  isAbstractType,
  isEnumType,
  isListType,
  isNonNullType,
  isScalarType,
  parse,
  subscribe,
  validate,
} from 'graphql';

import type { Operation } from './engine';

type Source = Record<string, unknown> & { __seed: number };

const EVENTS = 3;
const EVENT_INTERVAL = 600;

/**
 * Answers operations for a schema with made-up data, the same data every time.
 * Arguments shape the answer: `first: 2` returns two items, and `id: '7'` comes back as the item's id.
 */
export async function answer(schema: GraphQLSchema, { query, variables }: Operation): Promise<ExecutionResult> {
  const document = parse(query);
  const errors = validate(schema, document);
  return errors.length ? { errors } : execute(executionArgs(schema, document, variables));
}

/** The events of a subscription, some time apart. */
export async function* answerSubscription(schema: GraphQLSchema, { query, variables }: Operation) {
  const document = parse(query);
  const errors = validate(schema, document);
  if (errors.length) return yield { errors } as ExecutionResult;

  const events = await subscribe({
    ...executionArgs(schema, document, variables),
    async *subscribeFieldResolver() {
      for (let seed = 1; seed <= EVENTS; seed++) {
        await new Promise((resolve) => setTimeout(resolve, EVENT_INTERVAL));
        yield { __seed: seed };
      }
    },
  });
  if (Symbol.asyncIterator in events) yield* events;
  else yield events;
}

function executionArgs(schema: GraphQLSchema, document: DocumentNode, variableValues?: Record<string, unknown>) {
  return {
    schema,
    document,
    variableValues,
    fieldResolver,
    typeResolver: (source: unknown, _context: unknown, info: { schema: GraphQLSchema }, type: never) => {
      const types = info.schema.getPossibleTypes(type);
      return types[((source as Source).__seed - 1) % types.length]?.name;
    },
  };
}

const fieldResolver: GraphQLFieldResolver<Source | undefined, unknown> = (source, args, _context, info) =>
  source && info.fieldName in source
    ? source[info.fieldName]
    : mockValue(info.returnType, info.fieldName, args, source?.__seed ?? 1);

function mockValue(type: GraphQLOutputType, name: string, args: Record<string, unknown>, seed: number): unknown {
  if (isNonNullType(type)) return mockValue(type.ofType, name, args, seed);
  if (isListType(type)) {
    const size = [args.first, args.last, args.limit, args.take, args.size].find((value) => typeof value === 'number');
    const length = Math.min(Math.max(Number(size ?? 3), 0), 100);
    return Array.from({ length }, (_, index) => mockValue(type.ofType, name, args, index + 1));
  }
  if (isEnumType(type)) {
    const values = type.getValues();
    return values[(seed - 1) % values.length].value;
  }
  if (isScalarType(type)) return mockScalar(type.name, name, seed);

  // An id, a filter or a mutation's input shows up in the object that it asks for.
  const input = Object.values(args).filter((value) => value && typeof value === 'object' && !Array.isArray(value));
  const known = Object.entries(Object.assign({}, ...input, args)).filter(([, value]) => isPlain(value));
  const typeName = isAbstractType(type) ? name : getNamedType(type).name;
  const fields = Object.fromEntries(known);
  // `user(id: '2')` is another user than `user(id: '1')`.
  const id = Number(fields.id);
  return { id: `${typeName.toLowerCase()}-${seed}`, ...fields, __seed: Number.isInteger(id) && id > 0 ? id : seed };
}

function isPlain(value: unknown) {
  return ['string', 'number', 'boolean'].includes(typeof value);
}

function mockScalar(type: string, name: string, seed: number): unknown {
  if (type === 'Int') return seed * 10;
  if (type === 'Float') return seed * 1.5;
  if (type === 'Boolean') return seed % 2 === 1;
  if (type === 'ID') return String(seed);
  if (/date|time/i.test(type) || /(At|Date)$/.test(name)) return new Date(Date.UTC(2026, 0, seed, 9)).toISOString();
  if (/e-?mail/i.test(name)) return `user${seed}@example.com`;
  if (/ur[li]$/i.test(name)) return `https://example.com/${name}/${seed}`;
  return `${name} ${seed}`;
}

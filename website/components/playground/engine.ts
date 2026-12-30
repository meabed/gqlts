import { type RenderConfig, renderFiles } from '@gqlts/cli/render';
import * as runtime from '@gqlts/runtime';
import {
  assertValidSchema,
  buildClientSchema,
  buildSchema,
  getIntrospectionQuery,
  getNamedType,
  type GraphQLField,
  type GraphQLSchema,
  isCompositeType,
  isLeafType,
  isObjectType,
  isRequiredArgument,
} from 'graphql';

export type Files = Record<string, string>;
export type Operation = { query: string; variables?: Record<string, unknown> };

export async function introspect(endpoint: string, headers: Record<string, string>): Promise<GraphQLSchema> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ query: getIntrospectionQuery() }),
    });
  } catch {
    throw new Error(
      'The endpoint cannot be reached from this page. It may not allow requests from other sites (CORS). Paste its schema instead, or run the CLI.',
    );
  }
  const result = await response.json().catch(() => undefined);
  if (!result?.data?.__schema) {
    const reason = result?.errors?.[0]?.message ?? `status ${response.status}`;
    throw new Error(
      `The endpoint did not return its schema (${reason}). Introspection may be off, or it needs a header.`,
    );
  }
  return assertSchema(buildClientSchema(result.data));
}

export function parseSchema(sdl: string): GraphQLSchema {
  return assertSchema(buildSchema(sdl));
}

function assertSchema(schema: GraphQLSchema) {
  assertValidSchema(schema);
  return schema;
}

export function generateFiles(schema: GraphQLSchema, config: RenderConfig): Files {
  return renderFiles(schema, config);
}

/** A first query for any schema: a field without required arguments, and a few of its plain fields. */
export function starterCode(schema: GraphQLSchema): string {
  const fields = Object.values(schema.getQueryType()?.getFields() ?? {});
  const isCallable = (field: GraphQLField<unknown, unknown>) => !field.args.some(isRequiredArgument);
  const field =
    fields.find((item) => isCallable(item) && isObjectType(getNamedType(item.type))) ??
    fields.find((item) => isCallable(item) && isLeafType(getNamedType(item.type)));

  let selection = 'true';
  const type = field && getNamedType(field.type);
  if (isCompositeType(type)) {
    const plain = isObjectType(type)
      ? Object.values(type.getFields()).filter((item) => isCallable(item) && isLeafType(getNamedType(item.type)))
      : [];
    const names = plain.length ? plain.slice(0, 3).map(({ name }) => name) : ['__typename'];
    selection = `{\n${names.map((name) => `    ${name}: true,\n`).join('')}  }`;
  }

  return `import { createClient } from './generated';

const client = createClient();

const { data, errors } = await client.query({
  ${field ? `${field.name}: ${selection}` : '__typename: true'},
});

console.log(data);
`;
}

type RunOptions = {
  headers: Record<string, string>;
  /** False only collects the operations; nothing leaves the page. */
  shouldSend: boolean;
  onOperation: (operation: Operation) => void;
  onResponse?: (response: unknown) => void;
  onLog?: (...values: unknown[]) => void;
};

const hosts: Record<number, unknown> = {};
let runCount = 0;

/** Runs compiled playground code against the generated ES modules, the same files a user gets. */
export async function run(files: Files, code: string, options: RunOptions): Promise<void> {
  const { headers, shouldSend, onOperation, onResponse, onLog } = options;
  const id = ++runCount;
  const report = (operation: Operation | Operation[]) => [operation].flat().forEach(onOperation);

  hosts[id] = {
    runtime: {
      ...runtime,
      generateGraphqlOperation: (...args: Parameters<typeof runtime.generateGraphqlOperation>) => {
        const operation = runtime.generateGraphqlOperation(...args);
        report(operation);
        return operation;
      },
      createClient: (clientOptions: Parameters<typeof runtime.createClient>[0]) => {
        const withHeaders = { headers, ...clientOptions };
        // Without sending, a client needs no URL. The outer client does the batching.
        const sender = shouldSend ? runtime.createClient({ ...withHeaders, batch: false }) : undefined;
        return runtime.createClient({
          ...withHeaders,
          fetcherMethod: async (operation, config) => {
            report(operation);
            if (!sender) return Array.isArray(operation) ? operation.map(() => ({})) : {};
            const response = await sender.fetcherMethod(operation, config);
            onResponse?.(response);
            return response;
          },
          ...(!shouldSend && {
            subscription: {
              client: {
                subscribe: (operation: Operation) => (report(operation), () => {}),
              } as runtime.SubscriptionClient,
            },
          }),
        });
      },
    },
    console: { ...console, log: onLog ?? (() => {}) },
  };
  (globalThis as Record<string, unknown>).__gqltsPlayground = hosts;

  const urls: string[] = [];
  const toModule = (source: string, imports: Record<string, string> = {}) => {
    const linked = source.replace(/(from\s*|import\s*)(['"])([^'"\n]+)\2/g, (match, keyword, quote, name) =>
      imports[name] ? `${keyword}${quote}${imports[name]}${quote}` : match,
    );
    const url = URL.createObjectURL(new Blob([linked], { type: 'text/javascript' }));
    urls.push(url);
    return url;
  };

  const host = `globalThis.__gqltsPlayground[${id}]`;
  const generated = toModule(files['index.js'], {
    '@gqlts/runtime': toModule(`export const { ${Object.keys(runtime).join(', ')} } = ${host}.runtime;`),
    './types.esm.js': toModule(files['types.esm.js']),
    './guards.esm.js': toModule(files['guards.esm.js']),
  });
  const entry = toModule(`const { console } = ${host};\n${code}`, { './generated': generated });

  try {
    await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ entry);
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
    delete hosts[id];
  }
}

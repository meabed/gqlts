// Generates clients and runs playground code away from the page, so neither can freeze it.
import { renderFiles } from '@gqlts/cli/render';
import * as runtime from '@gqlts/runtime';
import { buildSchema, type GraphQLSchema } from 'graphql';

import type { Files, GenerateJob, Operation, RunEvent, RunJob } from './engine';
import { answer, answerSubscription } from './mock-server';

type ClientOptions = NonNullable<Parameters<typeof runtime.createClient>[0]>;

const scope = globalThis as unknown as {
  postMessage: (message: unknown) => void;
  addEventListener: (type: string, listener: (event: MessageEvent & PromiseRejectionEvent) => void) => void;
  __gqlts: { runtime: unknown; console: unknown };
  fetch: () => Promise<Response>;
};

let emit: (event: RunEvent) => void = () => {};

scope.addEventListener('message', async ({ data }) => {
  const { id, job } = data as { id: number; job: GenerateJob | RunJob };
  try {
    if (job.type === 'generate') {
      scope.postMessage({ id, files: renderFiles(buildSchema(job.sdl), job.config) });
      return;
    }
    emit = (event) => scope.postMessage({ id, event });
    await run(job);
    scope.postMessage({ id });
  } catch (error) {
    scope.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
});

scope.addEventListener('unhandledrejection', (event) => {
  event.preventDefault();
  emit({ type: 'log', level: 'error', text: toText(event.reason) });
});

function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
}

/** Runs compiled code against the generated ES modules, the same files a user gets. */
async function run(job: RunJob): Promise<void> {
  const { files, code, sdl, live } = job;
  const schema = live ? undefined : buildSchema(sdl);
  const subscriptions = new Set<Promise<void>>();

  const log =
    (level: 'log' | 'warn' | 'error') =>
    (...values: unknown[]) =>
      emit({ type: 'log', level, text: values.map(toText).join(' ') });
  scope.__gqlts = {
    runtime: {
      ...runtime,
      generateGraphqlOperation: (...args: Parameters<typeof runtime.generateGraphqlOperation>) => {
        const operation = runtime.generateGraphqlOperation(...args);
        emit({ type: 'request', kind: 'generated', operations: [operation] });
        return operation;
      },
      createClient: (options: ClientOptions) => createClient(options, schema, live, subscriptions),
    },
    console: {
      ...console,
      log: log('log'),
      info: log('log'),
      table: log('log'),
      warn: log('warn'),
      error: log('error'),
    },
  };
  // Code is checked on every edit. Only Run may reach the network.
  if (!live) scope.fetch = () => new Promise(() => {});

  await importCode(files, code);
  await Promise.all(subscriptions);
}

function createClient(
  options: ClientOptions,
  schema: GraphQLSchema | undefined,
  live: RunJob['live'],
  subscriptions: Set<Promise<void>>,
) {
  // The entered headers go to the entered endpoint only, also when code from a shared link names another one.
  const isOwnEndpoint = options.url === live?.endpoint && !options.fetcherInstance && !options.fetcherMethod;
  const withHeaders = isOwnEndpoint && live ? { headers: live.headers, ...options } : options;
  const sender = live && runtime.createClient({ ...withHeaders, batch: false });

  const client = runtime.createClient({
    ...withHeaders,
    // Outside the sender, so that batched operations arrive here together.
    fetcherMethod: async (request, config) => {
      const operations = [request].flat() as Operation[];
      emit({ type: 'request', kind: 'sent', operations });
      const start = performance.now();
      const response = await (sender
        ? sender.fetcherMethod(request, config)
        : Array.isArray(request)
          ? Promise.all(request.map((operation) => answer(schema!, operation)))
          : answer(schema!, request));
      emit({ type: 'response', text: toText(response), ms: Math.round(performance.now() - start) });
      return response;
    },
    ...(schema && { subscription: { client: { subscribe: subscribeToMock(schema) } } }),
  });

  const { subscription } = client;
  if (!subscription || !options.subscriptionRoot) return client;
  client.subscription = (request, config) => {
    const events = subscription(request, config);
    const operation = runtime.generateGraphqlOperation('subscription', options.subscriptionRoot!, request);
    return new runtime.Observable<any>((observer) => {
      emit({ type: 'request', kind: 'subscribed', operations: [operation] });
      let end = () => {};
      subscriptions.add(new Promise((resolve) => (end = resolve)));
      const active = events.subscribe({
        next: (event) => {
          emit({ type: 'response', text: toText(event) });
          observer.next(event);
        },
        error: (error) => (end(), observer.error(error)),
        complete: () => (end(), observer.complete()),
      });
      return () => (end(), active.unsubscribe());
    });
  };
  return client;
}

function subscribeToMock(schema: GraphQLSchema): runtime.SubscriptionClient['subscribe'] {
  return (operation, sink) => {
    let isActive = true;
    void (async () => {
      for await (const event of answerSubscription(schema, operation as Operation)) {
        if (!isActive) return;
        sink.next(event as never);
      }
      sink.complete();
    })().catch((error) => sink.error(error));
    return () => {
      isActive = false;
    };
  };
}

async function importCode(files: Files, code: string) {
  const urls: string[] = [];
  const toModule = (source: string, imports: Record<string, string> = {}) => {
    const linked = source.replace(/(from\s*|import\s*)(['"])([^'"\n]+)\2/g, (match, keyword, quote, name) =>
      imports[name] ? `${keyword}${quote}${imports[name]}${quote}` : match,
    );
    const url = URL.createObjectURL(new Blob([linked], { type: 'text/javascript' }));
    urls.push(url);
    return url;
  };

  const generated = toModule(files['index.js'], {
    '@gqlts/runtime': toModule(`export const { ${Object.keys(runtime).join(', ')} } = globalThis.__gqlts.runtime;`),
    './types.esm.js': toModule(files['types.esm.js']),
    './guards.esm.js': toModule(files['guards.esm.js']),
  });
  const entry = toModule(`const { console } = globalThis.__gqlts;\n${code}`, { './generated': generated });
  try {
    await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ entry);
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}

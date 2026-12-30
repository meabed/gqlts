import type { RenderConfig } from '@gqlts/cli/render';
import { assertValidSchema, buildClientSchema, buildSchema, getIntrospectionQuery, type GraphQLSchema } from 'graphql';

export type Files = Record<string, string>;
export type Operation = { query: string; variables?: Record<string, unknown> };

export type GenerateJob = { type: 'generate'; sdl: string; config: RenderConfig };
export type RunJob = {
  type: 'run';
  files: Files;
  code: string;
  sdl: string;
  /** Unset answers with made-up data, and nothing leaves the page. */
  live?: { endpoint: string; headers: Record<string, string> };
};
export type RunEvent =
  | { type: 'request'; kind: 'sent' | 'subscribed' | 'generated'; operations: Operation[] }
  | { type: 'response'; text: string; ms?: number }
  | { type: 'log'; level: 'log' | 'warn' | 'error'; text: string };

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
      'The endpoint cannot be reached from this page. It may not allow requests from other sites (CORS). Use its schema instead, or run the CLI.',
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

/** One background worker that does one job at a time. A new job ends the one before it. */
export function createWorker() {
  let worker: Worker | undefined;
  let count = 0;
  let cancel: (() => void) | undefined;

  const stop = () => {
    cancel?.();
    cancel = undefined;
  };

  const start = <T>(job: GenerateJob | RunJob, onEvent?: (event: RunEvent) => void) => {
    stop();
    worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const current = worker;
    const id = ++count;
    return new Promise<T | undefined>((resolve, reject) => {
      cancel = () => {
        current.terminate();
        worker = undefined;
        resolve(undefined);
      };
      current.onerror = () => reject(new Error('The playground did not load. Reload the page to try again.'));
      current.onmessage = ({ data }) => {
        if (data.id !== id) return;
        if (data.event) return onEvent?.(data.event);
        cancel = undefined;
        if (data.error === undefined) resolve(data);
        else reject(new Error(data.error));
      };
      current.postMessage({ id, job });
    });
  };

  return {
    stop,
    /** Resolves with nothing when a newer job took over. */
    generate: async (sdl: string, config: RenderConfig) =>
      (await start<{ files: Files }>({ type: 'generate', sdl, config }))?.files,
    /** Resolves to false when it was stopped. */
    run: async (job: Omit<RunJob, 'type'>, onEvent: (event: RunEvent) => void) =>
      (await start<object>({ ...job, type: 'run' }, onEvent)) !== undefined,
  };
}

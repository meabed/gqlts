import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import {
  type Client as WSClient,
  type ClientOptions as WSClientOptions,
  createClient as createWSClient,
} from 'graphql-ws';
import { Observable } from 'zen-observable-ts';

import { ClientError } from '../error.js';
import { createFetcher } from '../fetcher.js';
import { type LinkedType } from '../types.js';
import type { BatchOptions } from './batcher.js';
import {
  type Fields,
  generateGraphqlOperation,
  type GraphqlOperation,
  type ParseRequestOptions,
} from './generateGraphqlOperation.js';

type HeaderValue = string | string[] | number | boolean | null;
type RawHeaders = Record<string, HeaderValue>;

export type Headers = RawHeaders | (() => RawHeaders) | (() => Promise<RawHeaders>);

export interface ClientRequestConfig<D = any> extends AxiosRequestConfig<D> {
  headers?: RawHeaders;
}

export type BaseFetcher = {
  fetcherMethod: (operation: GraphqlOperation | GraphqlOperation[], config?: ClientRequestConfig) => Promise<any>;
  fetcherInstance: AxiosInstance | unknown | undefined;
};

/** Runs a subscription; the clients of `graphql-ws` and `graphql-sse` both have this shape. */
export type SubscriptionClient = Pick<WSClient, 'subscribe'>;

export type ClientOptions = Omit<ClientRequestConfig, 'body' | 'headers'> & {
  /** The GraphQL endpoint. Not needed with `fetcherMethod`. */
  url?: string;
  /** In milliseconds; 100000 by default. */
  timeout?: number;
  /** Sends the operations of one short window in a single request. The server has to support batching. */
  batch?: BatchOptions | boolean;
  /** Sends the operations yourself, with `fetch` for example, and returns the parsed response. */
  fetcherMethod?: BaseFetcher['fetcherMethod'];
  /** The Axios instance to use, for example one with interceptors. */
  fetcherInstance?: BaseFetcher['fetcherInstance'];
  /** Sent with every request. A function is called for each one, so it can return a fresh token. */
  headers?: Headers;
  /** Reject with a `ClientError` when the response has errors, instead of resolving with them in `errors`. */
  throwOnErrors?: boolean;
  /** Subscriptions only. The other options are passed to `graphql-ws`. */
  subscription?: {
    /** The WebSocket endpoint; `url` with `ws` for `http` by default. */
    url?: string;
    /** Sent as `headers` in the connection parameters. */
    headers?: Headers;
    /** Replaces the built-in `graphql-ws` client, for example with one from `graphql-sse`. */
    client?: SubscriptionClient;
  } & Partial<WSClientOptions>;
  /** A WebSocket class, for runtimes without a global one. */
  webSocketImpl?: unknown;
  generateGraphqlOperationOptions?: ParseRequestOptions;
};

export interface GraphQLClient {
  wsClient?: WSClient;
  query?: <T = any>(request: any, config?: ClientRequestConfig) => Promise<T>;
  mutation?: <T = any>(request: any, config?: ClientRequestConfig) => Promise<T>;
  subscription?: <T = any>(request: any, config?: ClientOptions) => Observable<T>;
  fetcherInstance: BaseFetcher['fetcherInstance'];
  fetcherMethod: BaseFetcher['fetcherMethod'];
}

export function createClient({
  queryRoot,
  mutationRoot,
  subscriptionRoot,
  generateGraphqlOperationOptions,
  ...options
}: ClientOptions & {
  queryRoot?: LinkedType;
  mutationRoot?: LinkedType;
  subscriptionRoot?: LinkedType;
}): GraphQLClient {
  const { fetcherMethod, fetcherInstance } = createFetcher(options);
  const client: GraphQLClient = {
    fetcherInstance,
    fetcherMethod,
  };

  const execute = (
    operation: 'query' | 'mutation',
    root: LinkedType,
    request: Fields,
    config?: ClientRequestConfig,
  ) => {
    const response = client.fetcherMethod(
      generateGraphqlOperation(operation, root, request, generateGraphqlOperationOptions),
      config,
    );
    return options.throwOnErrors ? rejectOnErrors(response) : response;
  };

  if (queryRoot) client.query = (request, config) => execute('query', queryRoot, request, config);
  if (mutationRoot) client.mutation = (request, config) => execute('mutation', mutationRoot, request, config);

  if (subscriptionRoot) {
    client.subscription = (request, config) => {
      const operation = generateGraphqlOperation(
        'subscription',
        subscriptionRoot,
        request,
        generateGraphqlOperationOptions,
      );
      const subscriptionClient =
        options.subscription?.client ?? (client.wsClient ??= getSubscriptionClient(options, config));

      return new Observable<any>((observer) =>
        subscriptionClient.subscribe(operation, {
          next: (data) => observer.next(data),
          error: (error) => observer.error(error),
          complete: () => observer.complete(),
        }),
      );
    };
  }

  return client;
}

async function rejectOnErrors(response: Promise<any>): Promise<any> {
  // A batched request rejects with the response that has the errors.
  const result = await response.catch((reason) => {
    if (reason?.errors?.length) return reason;
    throw reason;
  });
  if (result?.errors?.length) throw new ClientError(result.errors);
  return result;
}

function getSubscriptionClient(options: ClientOptions, config?: ClientOptions): WSClient {
  const { url: httpUrl, subscription, webSocketImpl } = options;
  const { url = httpUrl?.replace(/^http/, 'ws'), headers = {}, ...restOpts } = subscription ?? {};

  if (!url) throw new Error('Subscription client error: missing url parameter');

  const explicitWebSocketImpl = getExplicitWebSocketImpl(
    config?.webSocketImpl ?? restOpts.webSocketImpl ?? webSocketImpl,
  );

  const wsOpts: WSClientOptions = {
    url,
    lazy: true,
    shouldRetry: () => true,
    retryAttempts: 3,
    connectionParams: async () => ({
      headers: (typeof headers === 'function' ? await headers() : headers) || {},
    }),
    ...restOpts,
    ...config,
  };

  if (explicitWebSocketImpl) {
    wsOpts.webSocketImpl = explicitWebSocketImpl;
  }

  return createWSClient(wsOpts);
}

const webSocketStates = ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'];

/** Ignores values that are not a WebSocket class, such as the empty module a bundler leaves on the server. */
function getExplicitWebSocketImpl(webSocketImpl: unknown): unknown {
  const isWebSocketClass =
    typeof webSocketImpl === 'function' && webSocketStates.every((state) => state in webSocketImpl);
  return isWebSocketClass ? webSocketImpl : undefined;
}

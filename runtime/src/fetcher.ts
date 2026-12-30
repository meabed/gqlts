import axios, { type AxiosInstance } from 'axios';
import FormData from 'form-data';

import { type BatchOptions, QueryBatcher } from './client/batcher.js';
import type { BaseFetcher, ClientOptions, ClientRequestConfig } from './client/createClient.js';
import type { GraphqlOperation } from './client/generateGraphqlOperation.js';
import { type ExtractedFiles, extractFiles } from './extract-files/extract-files.js';

export type { BatchOptions };

export interface Fetcher {
  fetcherMethod: (gql: GraphqlOperation, config?: ClientRequestConfig) => Promise<any>;
  fetcherInstance: AxiosInstance | unknown | undefined;
}

const DEFAULT_BATCH_OPTIONS: BatchOptions = {
  maxBatchSize: 10,
  batchInterval: 40,
};

export interface GraphQLErrorResult {
  data: null;
  errors: Array<{
    message: string;
    code?: string | number;
    path?: string[];
    locations?: Array<{ line: number; column: number }>;
  }>;
}

export function createFetcher(options: ClientOptions): Fetcher {
  const { url, batch } = options;
  if (!url && !options.fetcherMethod) throw new Error('URL or fetcherMethod is required');

  const fetcherInstance = options.fetcherInstance || axios.create({});
  const fetcherMethod = options.fetcherMethod || createAxiosFetcher(fetcherInstance as AxiosInstance, options);

  if (!batch) {
    // `async` turns a synchronous throw of a custom fetcher into a rejection.
    return { fetcherMethod: async (operation, config) => fetcherMethod(operation, config), fetcherInstance };
  }

  const batcher = new QueryBatcher(fetcherMethod, batch === true ? DEFAULT_BATCH_OPTIONS : batch);
  return {
    fetcherMethod: async ({ query, variables }, config) => batcher.fetch({ query, variables }, config),
    fetcherInstance,
  };
}

function createAxiosFetcher(axiosInstance: AxiosInstance, options: ClientOptions): BaseFetcher['fetcherMethod'] {
  const {
    url,
    timeout = 100000,
    headers = {},
    batch: _batch,
    fetcherMethod: _fetcherMethod,
    fetcherInstance: _fetcherInstance,
    subscription: _subscription,
    webSocketImpl: _webSocketImpl,
    throwOnErrors: _throwOnErrors,
    ...axiosConfig
  } = options;

  return async (body, config) => {
    const extracted = extractFiles(body);
    const formData = extracted.files.size > 0 ? createMultipartBody(extracted) : undefined;
    const requestHeaders = {
      ...(!formData && { 'Content-Type': 'application/json' }),
      ...(typeof headers === 'function' ? await headers() : headers),
      // Only the Node.js implementation has it; browsers set the multipart boundary themselves.
      ...formData?.getHeaders?.(),
    };

    try {
      const response = await axiosInstance({
        url,
        data: formData ?? JSON.stringify(body),
        method: 'POST',
        headers: requestHeaders,
        timeout,
        withCredentials: true,
        ...axiosConfig,
        ...config,
      });
      if (response.status === 200) return response.data;
      return createErrorResult(response.statusText, response.status, 'clientResponseNotOk');
    } catch (error: any) {
      return createErrorResult(error.message, error.code, 'clientResponseError');
    }
  };
}

function createErrorResult(message: string, code: string | number | undefined, reason: string): GraphQLErrorResult {
  return { data: null, errors: [{ message, code, path: [reason] }] };
}

/** Follows https://github.com/jaydenseric/graphql-multipart-request-spec: operations, then the map, then the files. */
function createMultipartBody({ clone, files }: ExtractedFiles<unknown>): FormData {
  const formData = new FormData();
  formData.append('operations', JSON.stringify(clone));
  formData.append('map', JSON.stringify(Object.fromEntries([...files.values()].entries())));

  let index = 0;
  for (const file of files.keys()) {
    formData.append(`${index++}`, file, file.name);
  }

  return formData;
}

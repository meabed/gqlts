import type { ClientRequestConfig } from './createClient.js';
import type { GraphqlOperation } from './generateGraphqlOperation.js';

/** Receives one operation when the batch holds a single request, and a list otherwise. */
type BatchFetcher = (operations: GraphqlOperation | GraphqlOperation[], config?: ClientRequestConfig) => Promise<any>;

interface QueuedRequest {
  operation: GraphqlOperation;
  resolve: (response: unknown) => void;
  reject: (reason: unknown) => void;
}

export interface BatchOptions {
  /** How long a batch stays open, in milliseconds. */
  batchInterval?: number;
  /** The most operations in one request; `0` means no limit. */
  maxBatchSize?: number;
}

/** Groups the operations of one batch window into a single request and settles each caller with its own response. */
export class QueryBatcher {
  private queue: QueuedRequest[] = [];

  constructor(
    private readonly fetcher: BatchFetcher,
    private readonly options: BatchOptions = {},
  ) {}

  fetch(operation: GraphqlOperation, config?: ClientRequestConfig): Promise<any> {
    return new Promise((resolve, reject) => {
      this.queue.push({ operation, resolve, reject });
      // The first request opens the window; its config is used for the whole batch.
      if (this.queue.length === 1) setTimeout(() => this.flush(config), this.options.batchInterval ?? 6);
    });
  }

  private flush(config?: ClientRequestConfig): void {
    const { queue } = this;
    this.queue = [];

    const batchSize = this.options.maxBatchSize || queue.length;
    for (let start = 0; start < queue.length; start += batchSize) {
      void this.send(queue.slice(start, start + batchSize), config);
    }
  }

  /** Always settles every request of the batch, also when the batch as a whole fails. */
  private async send(batch: QueuedRequest[], config?: ClientRequestConfig): Promise<void> {
    try {
      const operations = batch.map(({ operation }) => operation);
      const result = await this.fetcher(operations.length === 1 ? operations[0] : operations, config);
      const responses = getResponses(result, batch.length);

      batch.forEach(({ resolve, reject }, index) => {
        const response = responses[index];
        if (response?.errors?.length) reject(response);
        else resolve(response);
      });
    } catch (error) {
      for (const { reject } of batch) reject(error);
    }
  }
}

function getResponses(result: any, size: number): any[] {
  if (Array.isArray(result)) {
    if (result.length !== size) throw new Error('response length did not match query length');
    return result;
  }
  // One error for the whole batch, such as a network failure, belongs to every request in it.
  if (size === 1 || result?.errors?.length) return Array.from({ length: size }, () => result);
  throw new Error('response length did not match query length');
}

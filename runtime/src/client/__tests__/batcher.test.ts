import { describe, expect, it } from 'bun:test';

import { QueryBatcher } from '../batcher';

const operation = (query: string) => ({ query, variables: {} });

function settle(fetcher: (operations: any) => Promise<any>, queries: string[], maxBatchSize = 0) {
  const batcher = new QueryBatcher(fetcher, { batchInterval: 1, maxBatchSize });
  return Promise.allSettled(queries.map((query) => batcher.fetch(operation(query))));
}

describe('QueryBatcher', () => {
  it('sends one request per batch and gives each caller its own response', async () => {
    const sent: string[][] = [];
    const results = await settle(
      async (operations) => {
        const queries = [operations].flat().map(({ query }) => query);
        sent.push(queries);
        const responses = queries.map((query) => ({ data: query }));
        return Array.isArray(operations) ? responses : responses[0];
      },
      ['a', 'b', 'c'],
      2,
    );

    expect(sent).toEqual([['a', 'b'], ['c']]);
    expect(results.map((result) => result.status === 'fulfilled' && result.value.data)).toEqual(['a', 'b', 'c']);
  });

  it('rejects only the request whose response has errors', async () => {
    const failed = { data: null, errors: [{ message: 'no access' }] };
    const results = await settle(async () => [{ data: 1 }, failed], ['a', 'b']);

    expect(results).toEqual([
      { status: 'fulfilled', value: { data: 1 } },
      { status: 'rejected', reason: failed },
    ]);
  });

  it('rejects every request when the fetcher fails', async () => {
    const error = new Error('network down');
    const results = await settle(() => Promise.reject(error), ['a', 'b']);

    expect(results).toEqual([
      { status: 'rejected', reason: error },
      { status: 'rejected', reason: error },
    ]);
  });

  it('rejects every request when one error answers the whole batch', async () => {
    const response = { data: null, errors: [{ message: 'ECONNREFUSED' }] };
    const results = await settle(async () => response, ['a', 'b']);

    expect(results).toEqual([
      { status: 'rejected', reason: response },
      { status: 'rejected', reason: response },
    ]);
  });

  it('rejects every request when the server skips a response', async () => {
    const results = await settle(async () => [{ data: 1 }], ['a', 'b']);

    expect(results.map((result) => result.status === 'rejected' && result.reason.message)).toEqual([
      'response length did not match query length',
      'response length did not match query length',
    ]);
  });
});

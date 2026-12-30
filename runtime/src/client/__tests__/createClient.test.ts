import { beforeEach, describe, expect, it, mock } from 'bun:test';

const subscribe = mock(() => mock(() => {}));
const createClientMock = mock(() => ({ subscribe }));

mock.module('graphql-ws', () => ({
  createClient: createClientMock,
}));

import { createClient as createWSClient } from 'graphql-ws';

import { ClientError } from '../../error';
import type { LinkedType } from '../../types';
import { createClient } from '../createClient';

class BunLikeWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
}

const subscriptionRoot: LinkedType = {
  name: 'Subscription',
  fields: {
    ping: {
      type: {
        name: 'String',
      },
    },
  },
};

describe('createClient subscriptions', () => {
  beforeEach(() => {
    createClientMock.mockClear();
    subscribe.mockClear();
  });

  it('passes explicit WebSocket implementations outside the browser', () => {
    const client = createClient({
      url: 'http://example.test/graphql',
      subscriptionRoot,
      webSocketImpl: BunLikeWebSocket,
    });

    client.subscription?.({ ping: true });

    expect(createWSClient).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'ws://example.test/graphql',
        webSocketImpl: BunLikeWebSocket,
      }),
    );
  });

  it('does not pass invalid explicit WebSocket values during SSR', () => {
    const client = createClient({
      url: 'http://example.test/graphql',
      subscriptionRoot,
      webSocketImpl: {},
    });

    client.subscription?.({ ping: true });

    expect(createWSClient).toHaveBeenCalledWith(
      expect.not.objectContaining({
        webSocketImpl: expect.anything(),
      }),
    );
  });

  it('uses the given subscription client instead of graphql-ws', async () => {
    const unsubscribe = mock(() => {});
    const subscribeWithSse = mock((_operation, sink) => {
      sink.next({ data: { ping: 'pong' } });
      return unsubscribe;
    });
    const client = createClient({
      url: 'http://example.test/graphql',
      subscriptionRoot,
      subscription: { client: { subscribe: subscribeWithSse } },
    });
    const received: unknown[] = [];

    const subscription = client.subscription?.({ ping: true }).subscribe((value) => received.push(value));
    await Promise.resolve();
    subscription?.unsubscribe();

    expect(createWSClient).not.toHaveBeenCalled();
    expect(subscribeWithSse.mock.calls[0][0]).toEqual({ query: 'subscription {ping}', variables: {} });
    expect(received).toEqual([{ data: { ping: 'pong' } }]);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});

describe('createClient throwOnErrors', () => {
  const queryRoot: LinkedType = { name: 'Query', fields: { ping: { type: { name: 'String' } } }, scalar: ['ping'] };
  const failed = { data: null, errors: [{ message: 'no access', path: ['ping'] }] };
  const setup = (options: Parameters<typeof createClient>[0], response: unknown = failed) =>
    createClient({ queryRoot, fetcherMethod: async () => response, ...options }).query?.({ ping: true });

  it('resolves with the errors by default', async () => {
    expect(await setup({})).toEqual(failed);
  });

  it('rejects with a ClientError that carries the errors', async () => {
    const error = await setup({ throwOnErrors: true })?.catch((reason) => reason);

    expect(error).toBeInstanceOf(ClientError);
    expect(error.message).toStartWith('no access');
    expect(error.errors).toEqual(failed.errors);
  });

  it('rejects with a ClientError in batch mode too', async () => {
    const error = await setup({ throwOnErrors: true, batch: { batchInterval: 1 } })?.catch((reason) => reason);

    expect(error).toBeInstanceOf(ClientError);
  });

  it('resolves when there are no errors', async () => {
    expect(await setup({ throwOnErrors: true }, { data: { ping: 'pong' } })).toEqual({ data: { ping: 'pong' } });
  });
});

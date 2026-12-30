/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';

import { buildSchema } from 'graphql';

import { EXAMPLES } from './examples';
import { answer, answerSubscription } from './mock-server';
import { operationCode, starterCode } from './starter-code';

const schema = buildSchema(EXAMPLES.find(({ sdl }) => sdl)?.sdl ?? '');

describe('mock server', () => {
  test('arguments shape the answer', async () => {
    const { data } = await answer(schema, {
      query: '{ user(id: "7") { id name posts(first: 2) { id status createdAt } } }',
    });
    expect(data).toEqual({
      user: {
        id: '7',
        name: 'name 7',
        posts: [
          { id: 'post-1', status: 'DRAFT', createdAt: '2026-01-01T09:00:00.000Z' },
          { id: 'post-2', status: 'PUBLISHED', createdAt: '2026-01-02T09:00:00.000Z' },
        ],
      },
    });
  });

  test('a list of a union has each member', async () => {
    const { data } = await answer(schema, { query: '{ feed { __typename } }' });
    expect(data).toEqual({ feed: [{ __typename: 'Post' }, { __typename: 'Photo' }, { __typename: 'Post' }] });
  });

  test('a mutation returns its input', async () => {
    const { data } = await answer(schema, {
      query: 'mutation ($input: PublishInput!) { publish(input: $input) { title status } }',
      variables: { input: { title: 'Hello', status: 'DRAFT' } },
    });
    expect(data).toEqual({ publish: { title: 'Hello', status: 'DRAFT' } });
  });

  test('an unknown field is an error, as on a real server', async () => {
    const { errors } = await answer(schema, { query: '{ nope }' });
    expect(errors?.[0].message).toBe('Cannot query field "nope" on type "Query".');
  });

  test('a subscription sends three events and ends', async () => {
    const texts: unknown[] = [];
    for await (const { data } of answerSubscription(schema, {
      query: 'subscription { commentAdded(postId: "1") { text } }',
    })) {
      texts.push(data?.commentAdded);
    }
    expect(texts).toEqual([{ text: 'text 1' }, { text: 'text 2' }, { text: 'text 3' }]);
  });
});

describe('starter code', () => {
  test('fills required arguments and skips taken names', () => {
    const field = schema.getQueryType()!.getFields().user;
    expect(operationCode(schema, 'query', field, 'const user = 1;')).toBe(`const { data: user2 } = await client.query({
  user: [{ id: '1' }, {
    id: true,
    name: true,
    email: true,
  }],
});
console.log(user2?.user);
`);
  });

  test('works for a schema that has only plain fields', () => {
    expect(starterCode(buildSchema('type Query { version: String }'))).toContain('version: true');
  });
});

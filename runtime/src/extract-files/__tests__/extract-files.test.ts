import { expect, test } from 'bun:test';

import { extractFiles } from '../extract-files';

test('collects every path of a shared file and leaves the input untouched', () => {
  const file = new File(['x'], 'x.txt');
  const shared = { file };
  const input = { variables: { v1: shared, v2: [shared, null, 'text'] } };

  const { clone, files } = extractFiles(input);

  expect([...files]).toEqual([[file, ['variables.v1.file', 'variables.v2.0.file']]]);
  expect<unknown>(clone).toEqual({ variables: { v1: { file: null }, v2: [{ file: null }, null, 'text'] } });
  expect(input.variables.v1.file).toBe(file);
});

test('ends on circular references', () => {
  const input: Record<string, unknown> = { name: 'a' };
  input.self = input;

  const { clone } = extractFiles(input);

  expect(clone.self).toBe(clone);
});

import { describe, expect, it } from 'vitest';

import { isSerializableJsonValue } from './is-serializable-json-value.helper.js';

describe('isSerializableJsonValue', () => {
  it('accepts plain JSON and optional undefined fields', () => {
    expect(
      isSerializableJsonValue({
        requestId: 'req-1',
        nested: [null, true, 1, 'text', { optional: undefined }],
      }),
    ).toBe(true);
  });

  it.each([
    ['Buffer', Buffer.from('bytes')],
    ['Map', new Map([['key', 'value']])],
    ['AbortSignal', new AbortController().signal],
    ['function', () => undefined],
    ['non-finite number', Number.NaN],
  ])('rejects %s values', (_label, value) => {
    expect(isSerializableJsonValue({ value })).toBe(false);
  });

  it('rejects class instances and circular references', () => {
    class RuntimeJob {}
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(isSerializableJsonValue(new RuntimeJob())).toBe(false);
    expect(isSerializableJsonValue(circular)).toBe(false);
  });
});

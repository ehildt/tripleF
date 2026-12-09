import { describe, expect, it } from 'vitest';

import { createHarnessParentInputHash } from './create-harness-parent-input-hash.helper.js';

function createPayload() {
  return {
    kind: 'parent-request',
    requestId: 'request-1',
    meta: [{ name: 'image.png', type: 'image/png', hash: 'hash-1' }],
    filters: {
      requestId: 'request-1',
      prompt: 'Describe this',
      model: 'model',
      options: { temperature: 0.2, num_ctx: 4096 },
    },
  };
}

describe('createHarnessParentInputHash', () => {
  it('is stable across nested object-key order', () => {
    const payload = createPayload();
    const reordered = structuredClone(payload);
    reordered.filters.options = { num_ctx: 4096, temperature: 0.2 };

    expect(createHarnessParentInputHash(payload)).toBe(
      createHarnessParentInputHash(reordered),
    );
    expect(createHarnessParentInputHash(payload)).toMatch(/^[a-f0-9]{64}$/);
  });

  it('changes for edited prompts, models, and attachments', () => {
    const payload = createPayload();
    const prompt = structuredClone(payload);
    prompt.filters.prompt = 'Different prompt';
    const model = structuredClone(payload);
    model.filters.model = 'other-model';
    const attachment = structuredClone(payload);
    attachment.meta[0].hash = 'other-hash';

    const original = createHarnessParentInputHash(payload);
    expect(createHarnessParentInputHash(prompt)).not.toBe(original);
    expect(createHarnessParentInputHash(model)).not.toBe(original);
    expect(createHarnessParentInputHash(attachment)).not.toBe(original);
  });

  it('keeps attachment order significant for buffer alignment', () => {
    const payload = createPayload();
    payload.meta.push({ name: 'other.png', type: 'image/png', hash: 'hash-2' });
    const reordered = structuredClone(payload);
    reordered.meta.reverse();

    expect(createHarnessParentInputHash(payload)).not.toBe(
      createHarnessParentInputHash(reordered),
    );
  });

  it('normalizes the narrow legacy parent payload before hashing', () => {
    const payload = createPayload();
    const legacy: Record<string, unknown> = structuredClone(payload);
    delete legacy.kind;
    delete legacy.requestId;

    expect(createHarnessParentInputHash(legacy)).toBe(
      createHarnessParentInputHash(payload),
    );
  });

  it('rejects non-serializable parent input', () => {
    const payload = createPayload();
    payload.meta = [new Uint8Array([1])] as never;

    expect(() => createHarnessParentInputHash(payload)).toThrow();
  });
});

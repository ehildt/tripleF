import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { createDomainSubscription } from './create-domain-subscription.helper.js';
import type { CreateDomainSubscriptionParams } from './create-domain-subscription.helper.types.js';

const params: CreateDomainSubscriptionParams = {
  requestId: 'request-1',
  producerUnitId: 'research',
  consumerUnitId: 'curate',
  descriptor: {
    dataType: 'research.result',
    schemaVersion: 1,
    schema: z.strictObject({ summary: z.string() }),
  },
  activation: 'subscription',
};

describe('createDomainSubscription', () => {
  it('creates a deterministic active exact-version route', () => {
    const first = createDomainSubscription(params);
    const second = createDomainSubscription(params);

    expect(first).toEqual(second);
    expect(first.id).toMatch(/^subscription\.[a-f0-9]{32}$/);
    expect(first).toMatchObject({
      producerUnitId: 'research',
      consumerUnitId: 'curate',
      outputType: 'research.result',
      schemaVersion: 1,
      activation: 'subscription',
      active: true,
    });
  });

  it('changes identity with request and consumer identity', () => {
    const original = createDomainSubscription(params);

    expect(
      createDomainSubscription({ ...params, requestId: 'request-2' }).id,
    ).not.toBe(original.id);
    expect(
      createDomainSubscription({ ...params, consumerUnitId: 'other' }).id,
    ).not.toBe(original.id);
  });
});

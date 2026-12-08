import type { DomainDataDescriptor } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import type { DomainCapability } from './domain-capability.model.js';
import { findCompatibleDomainDescriptors } from './find-compatible-domain-descriptors.helper.js';

const descriptor: DomainDataDescriptor = {
  dataType: 'research.result',
  schemaVersion: 1,
  schema: z.strictObject({ summary: z.string() }),
};

function createCapability(
  domain: string,
  consumes: DomainDataDescriptor[] = [],
  produces: DomainDataDescriptor[] = [],
): DomainCapability {
  return {
    domain,
    description: domain,
    activation: 'both',
    ...(consumes.length > 0 ? { consumes } : {}),
    produces,
  };
}

describe('findCompatibleDomainDescriptors', () => {
  it('matches exact type and version only', () => {
    const producer = createCapability('research', [], [descriptor]);

    expect(
      findCompatibleDomainDescriptors(
        producer,
        createCapability('obsidian', [descriptor]),
      ),
    ).toEqual([descriptor]);
    expect(
      findCompatibleDomainDescriptors(
        producer,
        createCapability('obsidian', [{ ...descriptor, schemaVersion: 2 }]),
      ),
    ).toEqual([]);
  });

  it('treats omitted consumer inputs as no compatible descriptors', () => {
    expect(
      findCompatibleDomainDescriptors(
        createCapability('research', [], [descriptor]),
        createCapability('obsidian'),
      ),
    ).toEqual([]);
  });
});

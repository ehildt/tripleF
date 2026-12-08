import { describe, expect, it } from 'vitest';

import { getEnabledDomainCapabilities } from './get-enabled-domain-capabilities.helper.js';

describe('getEnabledDomainCapabilities', () => {
  it('advertises no additional domain when no enabling tool is available', () => {
    expect(getEnabledDomainCapabilities([])).toEqual([]);
  });

  it.each([
    ['serperWebSearch', 'research'],
    ['brightDataImageSearch', 'media'],
    ['serperShoppingSearch', 'commerce'],
    ['serperPlacesSearch', 'places'],
    ['eodhdQuote', 'finance'],
    ['obsidianSearchNotes', 'obsidian'],
  ])('enables %s for its %s capability', (toolName, domain) => {
    expect(
      getEnabledDomainCapabilities([toolName]).map(
        (capability) => capability.domain,
      ),
    ).toEqual([domain]);
  });

  it('gates both memory-backed capabilities from the existing memory enablement', () => {
    expect(
      getEnabledDomainCapabilities(['memory-partition-recall']).map(
        (capability) => capability.domain,
      ),
    ).toEqual(['memory', 'knowledge']);
  });

  it('never advertises primary Assistant or temporarily disabled Vision', () => {
    const capabilities = getEnabledDomainCapabilities([
      'serperWebSearch',
      'requestGrayscale',
    ]);

    expect(Object.isFrozen(capabilities)).toBe(true);
    expect(capabilities.map((capability) => capability.domain)).not.toContain(
      'assistant',
    );
    expect(capabilities.map((capability) => capability.domain)).not.toContain(
      'vision',
    );
  });
});

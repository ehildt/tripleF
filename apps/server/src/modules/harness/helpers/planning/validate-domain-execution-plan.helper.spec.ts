import type { IntentDomainCapability } from '@triplef/agent/prompts';
import type { DomainExecutionUnit } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import { validateDomainExecutionPlan } from './validate-domain-execution-plan.helper.js';

const capabilities: IntentDomainCapability[] = [
  { domain: 'research', description: 'Research external facts.' },
  { domain: 'media', description: 'Discover media.' },
];

function createExecutionUnit(
  id: string,
  dependsOn: string[] = [],
  domain = 'research',
): DomainExecutionUnit {
  return { id, domain, task: `Task for ${id}`, dependsOn };
}

describe('validateDomainExecutionPlan', () => {
  it('accepts legacy empty plans and valid dependencies', () => {
    expect(() => validateDomainExecutionPlan([], capabilities)).not.toThrow();
    expect(() =>
      validateDomainExecutionPlan(
        [
          createExecutionUnit('research'),
          createExecutionUnit('images', ['research'], 'media'),
        ],
        capabilities,
      ),
    ).not.toThrow();
  });

  it('rejects unknown or disabled domains', () => {
    expect(() =>
      validateDomainExecutionPlan(
        [createExecutionUnit('vision', [], 'vision')],
        capabilities,
      ),
    ).toThrow('Domain is not enabled: vision');
  });

  it('rejects duplicate unit IDs', () => {
    expect(() =>
      validateDomainExecutionPlan(
        [
          createExecutionUnit('shared'),
          createExecutionUnit('shared', [], 'media'),
        ],
        capabilities,
      ),
    ).toThrow('Duplicate domain execution unit ID: shared');
  });

  it('rejects duplicate and self dependencies', () => {
    expect(() =>
      validateDomainExecutionPlan(
        [
          createExecutionUnit('first'),
          createExecutionUnit('second', ['first', 'first']),
        ],
        capabilities,
      ),
    ).toThrow('Duplicate dependency on unit: second');
    expect(() =>
      validateDomainExecutionPlan(
        [createExecutionUnit('self', ['self'])],
        capabilities,
      ),
    ).toThrow('Domain execution unit depends on itself: self');
  });

  it('rejects unknown dependency IDs', () => {
    expect(() =>
      validateDomainExecutionPlan(
        [createExecutionUnit('research', ['missing'])],
        capabilities,
      ),
    ).toThrow('Unknown dependency "missing"');
  });

  it('detects dependency cycles', () => {
    expect(() =>
      validateDomainExecutionPlan(
        [
          createExecutionUnit('first', ['second']),
          createExecutionUnit('second', ['first']),
        ],
        capabilities,
      ),
    ).toThrow('Domain execution plan contains a dependency cycle');
  });
});

import type { ResearchResult } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';
import { ASSISTANT_DOMAIN_DEFINITION } from '../assistant/assistant.definition.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../research/research.definition.js';

import { createDomainSuccessResult } from './create-domain-success-result.helper.js';

const unit: CompiledDomainUnit = {
  id: 'research-1',
  domain: 'research',
  task: 'Research current Node.js releases',
  dependsOn: [],
  required: true,
  activation: 'classifier',
};

describe('createDomainSuccessResult', () => {
  it('validates output, creates a stable reference, and retains raw tool results', () => {
    const toolResults = [
      {
        toolName: 'serperWebSearch',
        result: { results: [] },
      },
    ];
    const output: ResearchResult = {
      sources: [{ url: 'https://nodejs.org/', title: 'Node.js' }],
    };

    const result = createDomainSuccessResult({
      ctx: { requestId: 'request-1' } as HarnessContext,
      unit,
      definition: RESEARCH_DOMAIN_DEFINITION,
      toolResults,
      usage: { inputTokens: 10, outputTokens: 5 },
      output,
    });

    expect(result).toMatchObject({
      unitId: 'research-1',
      domain: 'research',
      status: 'done',
      output,
      outputRef: 'request-1/research-1/research.result',
      usage: { inputTokens: 10, outputTokens: 5 },
    });
    expect(result.toolResults).toBe(toolResults);
  });

  it('rejects output that does not match the producer descriptor', () => {
    expect(() =>
      createDomainSuccessResult({
        ctx: { requestId: 'request-1' } as HarnessContext,
        unit,
        definition: RESEARCH_DOMAIN_DEFINITION,
        toolResults: [],
        usage: {},
        output: { sources: [{ url: 'not-a-url' }] },
      }),
    ).toThrow();
  });

  it('rejects definitions without one unambiguous produced result descriptor', () => {
    expect(() =>
      createDomainSuccessResult({
        ctx: { requestId: 'request-1' } as HarnessContext,
        unit: { ...unit, domain: 'assistant' },
        definition: ASSISTANT_DOMAIN_DEFINITION,
        toolResults: [],
        usage: {},
        output: {},
      }),
    ).toThrow(
      'Domain assistant must declare exactly one produced result descriptor',
    );
  });
});

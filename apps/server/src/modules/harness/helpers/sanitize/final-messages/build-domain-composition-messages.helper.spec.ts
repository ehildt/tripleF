import { describe, expect, it } from 'vitest';

import type { HarnessDomainResult } from '../../../services/execution/domain-result.model.js';

import { buildDomainCompositionMessages } from './build-domain-composition-messages.helper.js';

function createResult(output: unknown): HarnessDomainResult {
  return {
    unitId: 'research-1',
    domain: 'research',
    status: 'done',
    output,
    outputRef: 'request-1/research-1/research.result',
    toolResults: [{ toolName: 'webFetch', result: { private: 'raw-only' } }],
    usage: {},
  };
}

describe('buildDomainCompositionMessages', () => {
  it('includes typed outputs but never raw tool results', () => {
    const messages = buildDomainCompositionMessages([
      createResult({ sources: [{ url: 'https://nodejs.org/' }] }),
    ]);

    expect(messages).toHaveLength(1);
    expect(messages[0].content).toContain('https://nodejs.org/');
    expect(messages[0].content).toContain(
      'request-1/research-1/research.result',
    );
    expect(messages[0].content).not.toContain('raw-only');
  });

  it('bounds oversized typed content while retaining its output reference', () => {
    const oversized = 'x'.repeat(17_000);
    const messages = buildDomainCompositionMessages([
      createResult({ text: oversized }),
    ]);

    expect(messages[0].content).not.toContain(oversized);
    expect(messages[0].content).toContain('Typed payload exceeded');
    expect(messages[0].content).toContain(
      'request-1/research-1/research.result',
    );
  });

  it('omits non-successful results', () => {
    expect(
      buildDomainCompositionMessages([
        {
          unitId: 'research-1',
          domain: 'research',
          status: 'error',
          error: { message: 'failed' },
          toolResults: [],
          usage: {},
        },
      ]),
    ).toEqual([]);
  });
});

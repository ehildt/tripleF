import { describe, expect, it } from 'vitest';

import { buildClassifyMessages } from './build-classify-messages.helper.js';

describe('buildClassifyMessages', () => {
  it('threads public capabilities and the supplied timestamp into the prompt', () => {
    const messages = buildClassifyMessages({
      messages: [{ role: 'user', content: 'Research current events.' }],
      domainCapabilities: [
        {
          domain: 'research',
          description: 'Investigate external facts and sources.',
        },
      ],
      currentTimestamp: '2026-12-08T18:00:00Z',
    });

    expect(messages[0].content).toContain(
      '- research: Investigate external facts and sources.',
    );
    expect(messages[0].content).toContain(
      'The server validates and compiles every proposal',
    );
    expect(messages[0].content).toContain(
      'Current date and time: 2026-12-08T18:00:00Z',
    );
    expect(messages[0].content).not.toContain('enablingTools');
    expect(messages[0].content).not.toContain('reactiveTask');
    expect(messages[0].content).not.toContain('TOOL NAME RULES');
  });
});

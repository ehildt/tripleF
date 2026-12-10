import { describe, expect, it } from 'vitest';

import { parseIntent } from './parse-intent.helper.js';

function createIntentJson(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    template: 'text',
    prompt: 'default',
    reasoning: 'General chat',
    contextSummary: '',
    needsClarification: false,
    ...overrides,
  });
}

describe('parseIntent domain execution plans', () => {
  it('defaults an omitted execution plan without exposing tool selections', () => {
    const result = parseIntent('request-1', createIntentJson());

    expect(result.executionPlan).toEqual([]);
    expect(result).not.toHaveProperty('tools');
  });

  it('accepts units only from the same enabled capability snapshot', () => {
    const result = parseIntent(
      'request-1',
      createIntentJson({
        executionPlan: [
          {
            id: 'research',
            domain: 'research',
            task: 'Investigate the requested topic.',
            dependsOn: [],
          },
        ],
      }),
      [{ domain: 'research', description: 'Investigate external facts.' }],
    );

    expect(result.executionPlan.map(({ id }) => id)).toEqual(['research']);
  });

  it('rejects a disabled domain as correctable classifier output', () => {
    expect(() =>
      parseIntent(
        'request-1',
        createIntentJson({
          executionPlan: [
            {
              id: 'vision',
              domain: 'vision',
              task: 'Describe an image.',
              dependsOn: [],
            },
          ],
        }),
        [],
      ),
    ).toThrow('Intent classification produced invalid JSON');
  });

  it('does not activate graph validation while clarification is requested', () => {
    const result = parseIntent(
      'request-1',
      createIntentJson({
        needsClarification: true,
        clarificationQuestion: 'Which topic should I research?',
        executionPlan: [
          {
            id: 'unknown',
            domain: 'unknown',
            task: 'Ignored until clarification is resolved.',
            dependsOn: [],
          },
        ],
      }),
      [],
    );

    expect(result.needsClarification).toBe(true);
  });

  it('rejects nonempty tool output instead of silently losing domain work', () => {
    expect(() =>
      parseIntent(
        'request-1',
        createIntentJson({ tools: ['serperWebSearch'] }),
        [{ domain: 'research', description: 'Investigate external facts.' }],
      ),
    ).toThrow('Intent classification produced invalid JSON');
  });
});

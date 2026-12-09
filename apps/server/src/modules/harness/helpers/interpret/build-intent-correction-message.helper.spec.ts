import { describe, expect, it } from 'vitest';

import { buildIntentCorrectionMessage } from './build-intent-correction-message.helper.js';

describe('buildIntentCorrectionMessage', () => {
  it('uses the original validation cause', () => {
    const message = buildIntentCorrectionMessage(
      new Error('Invalid intent', {
        cause: new Error('executionPlan invalid'),
      }),
    );

    expect(message.role).toBe('system');
    expect(message.content).toContain('Error: executionPlan invalid');
  });

  it('falls back to the direct error message and stringified values', () => {
    expect(
      buildIntentCorrectionMessage(new Error('Invalid JSON')).content,
    ).toContain('Error: Invalid JSON');
    expect(buildIntentCorrectionMessage('bad output').content).toContain(
      'Error: bad output',
    );
  });

  it('explicitly rejects empty or invented unit input placeholders', () => {
    const message = buildIntentCorrectionMessage(
      new Error('executionPlan[0].input requires dataType'),
    );

    expect(message.content).toContain('omit the input property entirely');
    expect(message.content).toContain('Research');
    expect(message.content).toContain('invented dataType');
  });

  it('requires domain units when correcting legacy-only tool selections', () => {
    const message = buildIntentCorrectionMessage(
      new Error(
        'Legacy tool selections require explicit domain execution units',
      ),
    );

    expect(message.content).toContain('explicit executionPlan units');
    expect(message.content).toContain('tools to []');
  });
});

import type { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import { createHarnessContext } from '../test-fixtures/create-harness-context.fixture.js';
import { createIntentResult as createIntent } from '../test-fixtures/create-intent-result.fixture.js';

import { IntentPolicyService } from './intent-policy.service.js';

function createService() {
  const logger = { warn: vi.fn() } as unknown as CoreLoggerService;
  return { service: new IntentPolicyService(logger), logger };
}

describe('IntentPolicyService', () => {
  it.each([
    {
      template: 'compare',
      fallback: 'evaluation',
      lastUserPrompt: 'compare and evaluate the two games',
    },
    {
      template: 'compare',
      fallback: 'evaluation',
      lastUserPrompt: 'compare the two games',
    },
    { template: 'describe', fallback: 'summary', lastUserPrompt: undefined },
    { template: 'ocr', fallback: 'summary', lastUserPrompt: undefined },
  ] as const)(
    'downgrades $template to $fallback when no images are attached',
    ({ template, fallback, lastUserPrompt }) => {
      const { service } = createService();
      const intent = createIntent({
        template,
        plan: { images: { resize: true, variants: [] } },
      });

      service.apply(createHarnessContext({ lastUserPrompt }), intent);

      expect(intent.template).toBe(fallback);
      expect(intent.prompt).toBe('default');
      expect(intent.plan).toEqual({});
      expect(intent.needsClarification).toBe(false);
    },
  );

  it('preserves an image-required clarification without attachments', () => {
    const { service } = createService();
    const intent = createIntent({
      template: 'compare',
      needsClarification: true,
      clarificationQuestion: 'Please attach the earlier images again.',
    });

    service.apply(createHarnessContext(), intent);

    expect(intent.template).toBe('compare');
    expect(intent.needsClarification).toBe(true);
    expect(intent.clarificationQuestion).toBe(
      'Please attach the earlier images again.',
    );
  });

  it('keeps image-required templates when images are present', () => {
    const { service } = createService();
    const intent = createIntent({
      template: 'describe',
      needsClarification: true,
      clarificationQuestion: ' stale ',
      plan: { images: { resize: true, variants: [] } },
    });

    service.apply(
      createHarnessContext({
        processedMeta: [
          { name: 'ref.png', type: 'image/png', hash: 'abc', size: 1 },
        ],
        buffers: [Buffer.from('image')],
      }),
      intent,
    );

    expect(intent.template).toBe('describe');
    expect(intent.plan).toEqual({ images: { resize: true, variants: [] } });
    expect(intent.needsClarification).toBe(false);
    expect(intent.clarificationQuestion).toBeUndefined();
  });

  it('forces a text response when Vision is excluded', () => {
    const { service } = createService();
    const intent = createIntent({
      template: 'describe',
      prompt: 'detailed',
      tools: ['serperWebSearch'],
      needsClarification: true,
      clarificationQuestion: 'Which image?',
      plan: { images: { resize: true, variants: [] } },
    });

    service.apply(createHarnessContext({ visionExcluded: true }), intent);

    expect(intent).toMatchObject({
      template: 'text',
      prompt: 'default',
      tools: [],
      plan: {},
      needsClarification: false,
      clarificationQuestion: undefined,
    });
  });

  it.each([
    { template: 'article', withImages: true },
    { template: 'summary', withImages: false },
    { template: 'evaluation', withImages: false },
  ] as const)(
    'preserves the $template template',
    ({ template, withImages }) => {
      const { service } = createService();
      const intent = createIntent({ template, tools: ['serperImageSearch'] });

      service.apply(
        createHarnessContext(
          withImages
            ? {
                processedMeta: [
                  { name: 'ref.png', type: 'image/png', hash: 'abc', size: 1 },
                ],
                buffers: [Buffer.from('image')],
              }
            : {},
        ),
        intent,
      );

      expect(intent.template).toBe(template);
      expect(intent.tools).toEqual(['serperImageSearch']);
    },
  );

  it('clamps negative media counts to zero', () => {
    const { service } = createService();
    const intent = createIntent({ imageCount: -3, videoCount: -1 });

    service.apply(createHarnessContext(), intent);

    expect(intent.imageCount).toBe(0);
    expect(intent.videoCount).toBe(0);
  });
});

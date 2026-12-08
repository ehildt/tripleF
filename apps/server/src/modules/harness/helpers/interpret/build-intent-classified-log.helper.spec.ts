import type { IntentResult } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import type { CompiledDomainPlan } from '../planning/compile-domain-plan.helper.types.js';

import { buildIntentClassifiedLog } from './build-intent-classified-log.helper.js';

const intent: IntentResult = {
  template: 'article',
  prompt: 'default',
  tools: ['serperWebSearch'],
  getDate: true,
  imageCount: 2,
  videoCount: 1,
  reasoning: 'Current sources are required',
  contextSummary: 'Research Node.js',
  needsClarification: false,
  language: 'en',
  contentLanguages: ['en'],
  contentCreator: '',
  executionPlan: [],
  plan: {},
};

const domainPlan: CompiledDomainPlan = {
  units: [
    {
      id: 'research-1',
      domain: 'research',
      task: 'Find the current release',
      dependsOn: [],
      required: true,
      activation: 'classifier',
    },
    {
      id: 'obsidian-1',
      domain: 'obsidian',
      task: 'Curate the result',
      dependsOn: ['research-1'],
      required: false,
      activation: 'subscription',
    },
  ],
  dependencies: [],
  subscriptions: [
    {
      id: 'subscription-1',
      producerUnitId: 'research-1',
      consumerUnitId: 'obsidian-1',
      outputType: 'research.result',
      schemaVersion: 1,
      activation: 'subscription',
      active: true,
    },
  ],
};

describe('buildIntentClassifiedLog', () => {
  it('maps the accepted intent, compact compiled units, and attempt usage', () => {
    expect(
      buildIntentClassifiedLog({
        requestId: 'request-1',
        model: 'model-1',
        attempt: 2,
        intent,
        domainPlan,
        inputTokens: 100,
        outputTokens: 25,
      }),
    ).toEqual({
      msg: 'Intent classified',
      requestId: 'request-1',
      step: 'interpret',
      model: 'model-1',
      attempt: 2,
      language: 'en',
      template: 'article',
      prompt: 'default',
      tools: ['serperWebSearch'],
      plan: {},
      executionPlan: [],
      selectedPlan: [
        {
          id: 'research-1',
          domain: 'research',
          required: true,
          activation: 'classifier',
        },
        {
          id: 'obsidian-1',
          domain: 'obsidian',
          required: false,
          activation: 'subscription',
        },
      ],
      domainSubscriptions: 1,
      reasoning: 'Current sources are required',
      contextSummary: 'Research Node.js',
      clarification: false,
      inputTokens: 100,
      outputTokens: 25,
    });
  });
});

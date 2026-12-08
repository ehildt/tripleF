import type {
  BuildIntentClassifiedLogParams,
  IntentClassifiedLog,
} from './build-intent-classified-log.helper.types.js';

/** Map one accepted interpretation and compiled plan to its structured diagnostic. */
export function buildIntentClassifiedLog(
  params: BuildIntentClassifiedLogParams,
): IntentClassifiedLog {
  const { intent, domainPlan } = params;
  return {
    msg: 'Intent classified',
    requestId: params.requestId,
    step: 'interpret',
    model: params.model,
    attempt: params.attempt,
    language: intent.language,
    template: intent.template,
    prompt: intent.prompt,
    tools: intent.tools,
    plan: intent.plan,
    executionPlan: intent.executionPlan,
    selectedPlan: domainPlan.units.map(
      ({ id, domain, required, activation }) => ({
        id,
        domain,
        required,
        activation,
      }),
    ),
    domainSubscriptions: domainPlan.subscriptions.length,
    reasoning: intent.reasoning,
    contextSummary: intent.contextSummary,
    clarification: intent.needsClarification,
    inputTokens: params.inputTokens,
    outputTokens: params.outputTokens,
  };
}

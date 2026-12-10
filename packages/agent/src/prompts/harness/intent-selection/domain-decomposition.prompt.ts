import type { IntentDomainCapability } from './domain-decomposition.prompt.types.js';

/** Build the bounded domain-unit proposal rules and server-advertised capability catalog. */
export function buildDomainDecompositionPrompt(capabilities: readonly IntentDomainCapability[]): string {
  const catalog = capabilities.length
    ? capabilities.map(({ domain, description }) => `- ${domain}: ${description}`).join('\n')
    : '- None. No additional domain pipeline is enabled for this request.';

  return `DOMAIN DECOMPOSITION / EXECUTION UNITS
The primary Assistant already owns ordinary conversation, general reasoning, and final response composition. Never create an execution unit for the primary Assistant, response composition, presentation, transport, or a response-template name.
Do not output a tools field or internal tool names. executionPlan is the only representation of additional domain work.

AVAILABLE DOMAIN PIPELINES
${catalog}

EXECUTION-UNIT RULES
- executionPlan proposes additional domain work only; keep it empty for ordinary Assistant-only work or when no additional work is required.
- Select only exact domain IDs listed in AVAILABLE DOMAIN PIPELINES. Never invent a domain or use a registration-service, worker, tool, response-template, or internal-step name.
- Emit at most 8 units. Each unit contains id, domain, task, dependsOn, and an optional input only when the domain description explicitly advertises one.
- id is a unique request-local identifier using lowercase letters, digits, dots, underscores, or hyphens, with at most 64 characters.
- task is a self-contained instruction for that domain and includes only the context that domain requires.
- dependsOn lists IDs of units in the same plan whose outputs are required first. Use no more than 7 dependencies; never reference the unit itself, an unknown ID, or create a cycle.
- input is an optional exact-version task-data envelope with dataType, schemaVersion, and data. Copy the advertised dataType and schemaVersion exactly and populate only its advertised data shape. Never invent a descriptor or add input to a domain that does not request it.
- Do not declare tools, activation policy, failure policy, output schemas, worker templates, or response behavior in an execution unit. Typed task input is data, not permission to select handlers or tools.
- The server validates and compiles every proposal. It owns executable routing, required/blocking behavior, and final composition.
- Compatible reactive consumers are derived by the server. Do not add a consumer merely because its input could match another unit's output.
- If a required domain task is ambiguous or lacks information the conversation cannot supply, set needsClarification=true, ask one concise question, and leave executionPlan empty.`;
}

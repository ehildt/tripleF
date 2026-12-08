/** Fixed infrastructure steps owned by the harness lifecycle. */
type CoreStepId =
  | 'interpret'
  | 'execute'
  | 'sanitize'
  | 'respond'
  | 'memoryWrite'
  | 'vectorize'
  | 'memoryProfile';

/** Built-in assistant registry IDs with stable classifier/routing semantics. */
type BuiltInAssistantId =
  | 'assistant'
  | 'vision'
  | 'research'
  | 'media'
  | 'commerce'
  | 'places'
  | 'finance'
  | 'obsidian'
  | 'memory'
  | 'knowledge';

/** Server-generated custom MCP registry IDs; custom domains are never enumerated here. */
type CustomAssistantId = `mcp-${string}`;

/** Assistant/domain registry identifiers available to built-in and custom workers. */
export type AssistantId = BuiltInAssistantId | CustomAssistantId;

/** Domain-owned step ID derived from the assistant registry contract. */
type AssistantStepId = `domain:${AssistantId}`;

/** Any dependency the step engine can resolve: lifecycle or domain-owned. */
export type StepId = CoreStepId | AssistantStepId;

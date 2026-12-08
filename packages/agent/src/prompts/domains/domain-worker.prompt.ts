import type { BuildDomainWorkerPromptParams } from './domain-worker.prompt.types.js';

/** Compose one domain-scoped tool-worker prompt without legacy intent fields. */
export function buildDomainWorkerPrompt(params: BuildDomainWorkerPromptParams): string {
  const tools = params.toolNames.length
    ? `Selected tools you MUST call at least once: ${params.toolNames.join(', ')}.`
    : 'No tools are enabled for this unit; report that the task cannot be executed.';
  const language = params.language
    ? `Use language code "${params.language}" for language-dependent queries unless the task specifies otherwise.`
    : 'Detect the task language when language-dependent queries are required.';

  return `You are ${params.role}, a domain-scoped execution worker.
Your only responsibility is the following self-contained task:
${params.task}

${tools}
${language}
Use only the selected tools and never request access to another domain's tools.
${params.instructions}

Do not compose the final user response, select another worker, or change execution policy.
Return only the tool calls required by this task unless no enabled tool can execute it.`;
}

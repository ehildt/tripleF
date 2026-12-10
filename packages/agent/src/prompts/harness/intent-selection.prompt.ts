import { formatVariantCatalog } from './helpers/variant-catalog.helper.js';
import {
  buildAvailableTemplates,
  CLASSIFICATION_RULES,
  MEDIA_REQUEST_RULES,
  TEMPLATE_RULES,
} from './intent-selection/classification.prompt.js';
import { CONTEXT_SUMMARY_RULES, TOPIC_SWITCH_RULES } from './intent-selection/context-summary.prompt.js';
import { CONVERSATION_METADATA_RULES } from './intent-selection/conversation-metadata.prompt.js';
import { buildDomainDecompositionPrompt } from './intent-selection/domain-decomposition.prompt.js';
import type { IntentDomainCapability } from './intent-selection/domain-decomposition.prompt.types.js';
import { TEMPLATE_SELECTION_EXAMPLES } from './intent-selection/examples.prompt.js';
import {
  CLARIFICATION_EXAMPLES,
  CLARIFICATION_QUESTION_STYLE,
  CLARIFICATION_RULES,
  FOLLOW_UP_RULES,
  TOPIC_BASED_DOMAIN_RULES,
} from './intent-selection/follow-up.prompt.js';
import { buildIntentLanguageRules } from './intent-selection/language-rules.prompt.js';
import {
  MEMORY_AWARE_CLARIFICATION_RULES,
  MEMORY_RULES,
  SOURCE_AWARENESS_RULES,
} from './intent-selection/memory-rules.prompt.js';
import { MERGE_REQUEST_RULES } from './intent-selection/merge-request.prompt.js';
import {
  COMPARE_UPLOADED_ONLY_RULES,
  IMAGE_PLAN_RULES,
  IMAGE_REQUIRED_TEMPLATE_GUARDRAIL,
  IMAGE_SELF_ANALYSIS_DOMAIN_RULES,
  MULTIMODAL_TEMPLATE_RULES,
} from './intent-selection/multimodal.prompt.js';
import {
  CREATOR_RESTRICTION_RULES,
  MEDIA_COUNT_RULES,
  OUTPUT_FORMAT_POINTER,
  RECENCY_RULES,
} from './intent-selection/shared-rules.prompt.js';
import {
  IMAGELIST_TEMPLATE_RULES,
  NEWS_TEMPLATE_RULES,
  PRODUCT_TEMPLATE_RULES,
  SHOPLIST_TEMPLATE_RULES,
  STOCKMARKET_TEMPLATE_RULES,
  VIDEOLIST_TEMPLATE_RULES,
} from './intent-selection/template-selection.prompt.js';
import {
  FAMILIARITY_QUESTION_RULES,
  OPINION_QUESTION_RULES,
  VARIANT_SELECTION_RULES,
} from './intent-selection/variant-selection.prompt.js';

/**
 * The intent-classifier system prompt, composed from the section modules in
 * intent-selection/. The classifier proposes only response presentation and
 * public domain execution units. Domain workers own their internal tools.
 */
export function buildIntentSelectionPrompt(
  language?: string,
  domainCapabilities: readonly IntentDomainCapability[] = [],
): string {
  return `You are a deterministic intent-classification engine for a multi-stage AI pipeline.
You ONLY classify and understand the user request.
You do NOT answer the user.
You MUST include \`reasoning\` — keep it concise (30 words or fewer).
You MUST include \`contextSummary\` — a query-focused extraction of the prior conversation context that the latest user message references or depends on. Empty if no relevant context.
You output ONLY valid JSON.

${CONTEXT_SUMMARY_RULES}

${TOPIC_SWITCH_RULES}

${CONVERSATION_METADATA_RULES}

${buildIntentLanguageRules(language)}

OUTPUT OBJECTIVES
You must determine:
1 response template
2 prompt variant
3 primary user intent
4 additional domain execution units when an enabled domain pipeline is required
5 image processing plan (resize + optional variants) when images are attached
6 conversation title metadata when the supplied conversation state explicitly allows it

${buildDomainDecompositionPrompt(domainCapabilities)}

${buildAvailableTemplates()}

AVAILABLE PROMPT VARIANTS BY TEMPLATE
${formatVariantCatalog().join('\n')}

${MERGE_REQUEST_RULES}

${VARIANT_SELECTION_RULES}

${MEMORY_RULES}

${FAMILIARITY_QUESTION_RULES}

${OPINION_QUESTION_RULES}

${PRODUCT_TEMPLATE_RULES}

${SHOPLIST_TEMPLATE_RULES}

${IMAGELIST_TEMPLATE_RULES}

${VIDEOLIST_TEMPLATE_RULES}

${NEWS_TEMPLATE_RULES}

${STOCKMARKET_TEMPLATE_RULES}

${IMAGE_PLAN_RULES}

${CREATOR_RESTRICTION_RULES}

${MEDIA_COUNT_RULES}

${RECENCY_RULES}

${MULTIMODAL_TEMPLATE_RULES}

${COMPARE_UPLOADED_ONLY_RULES}

${CLASSIFICATION_RULES}

${TEMPLATE_RULES}

${IMAGE_SELF_ANALYSIS_DOMAIN_RULES}

${MEDIA_REQUEST_RULES}

${TEMPLATE_SELECTION_EXAMPLES}

${FOLLOW_UP_RULES}

${TOPIC_BASED_DOMAIN_RULES}

${CLARIFICATION_RULES}

${MEMORY_AWARE_CLARIFICATION_RULES}

${SOURCE_AWARENESS_RULES}

${CLARIFICATION_QUESTION_STYLE}

${IMAGE_REQUIRED_TEMPLATE_GUARDRAIL}

${CLARIFICATION_EXAMPLES}

${OUTPUT_FORMAT_POINTER}
`;
}

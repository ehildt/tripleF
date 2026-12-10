import { parseSessionMetadata } from '../json/parse-session-metadata.helper.js';

import type { ApplyConversationMetadataPolicyParams } from './apply-conversation-metadata-policy.helper.types.js';

/**
 * Enforce title/drift eligibility independently of classifier compliance.
 * Explicit title requests always win; drift remains non-executable metadata.
 */
export function applyConversationMetadataPolicy(
  params: ApplyConversationMetadataPolicyParams,
): void {
  const { intent, filters } = params;
  if (filters?.conversationRetry === true) {
    delete intent.initialTitle;
    delete intent.titleAction;
    delete intent.topicDrift;
    return;
  }

  const firstTurn = filters?.conversationFirstTurn === true;
  const currentTitle = filters?.conversationTitle?.trim() ?? '';
  const hasExplicitTitleAction = intent.titleAction !== undefined;
  const isMerge =
    intent.template === 'merge' ||
    Boolean(parseSessionMetadata(filters?.sessionMetadata)?.merge);

  if (intent.needsClarification || isMerge) {
    delete intent.initialTitle;
    delete intent.titleAction;
    delete intent.topicDrift;
    return;
  }

  if (!firstTurn || hasExplicitTitleAction) delete intent.initialTitle;

  if (
    firstTurn ||
    hasExplicitTitleAction ||
    !currentTitle ||
    intent.topicDrift?.title.trim().toLocaleLowerCase() ===
      currentTitle.toLocaleLowerCase()
  )
    delete intent.topicDrift;
}

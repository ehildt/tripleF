import type {
  Conversation,
  PersistedConversation,
} from '../conversation.model';
import { fromPersistedExchange } from './from-persisted-exchange.helper';
import { mapUploadedDocument } from './map-uploaded-document.helper';
import { mapUploadedImage } from './map-uploaded-image.helper';

/**
 * Rehydrate a conversation from its server snapshot: uploaded images default
 * to selected, and optional fields receive their in-memory defaults.
 */
export function fromPersistedConversation(
  persisted: PersistedConversation,
): Conversation {
  return {
    ...persisted,
    exchanges: (persisted.exchanges ?? []).map(fromPersistedExchange),
    uploadedImages: (persisted.uploadedImages ?? []).map(mapUploadedImage),
    uploadedDocuments: (persisted.uploadedDocuments ?? []).map(
      mapUploadedDocument,
    ),
    imageSelectionSnapshot: persisted.imageSelectionSnapshot ?? {},
    subscriptions: persisted.subscriptions ?? [],
    obsidianAutoSave: persisted.obsidianAutoSave ?? false,
    obsidianWorkingNotePath: persisted.obsidianWorkingNotePath,
    obsidianConversationFolder: persisted.obsidianConversationFolder,
    type: persisted.type ?? 'temporary',
    contextUsagePercent: persisted.contextUsagePercent ?? null,
    loaded: true,
  };
}

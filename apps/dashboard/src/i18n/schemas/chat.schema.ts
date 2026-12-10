import { z } from 'zod';

export const chatSchema = z.object({
  noConversationTitle: z.string(),
  selectModelFirst: z.string(),
  selectModelPlaceholder: z.string(),
  createOrPickChat: z.string(),
  startTalking: z.string(),
  topicDriftTitle: z.string(),
  topicDriftProposal: z.string(),
  topicDriftRename: z.string(),
  topicDriftFork: z.string(),
  topicDriftIgnore: z.string(),
});

export type ChatMessages = z.infer<typeof chatSchema>;

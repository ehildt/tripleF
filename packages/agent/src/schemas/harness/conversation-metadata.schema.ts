import { z } from 'zod';

/** Concise model-authored title used for initial naming and regeneration. */
const GeneratedConversationTitleSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .describe('A concise, readable conversation title of at most 80 characters, without markup.');

/** Exact or regenerated title explicitly requested by the user. */
export const ConversationTitleActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('set'),
    title: z
      .string()
      .min(1)
      .max(240)
      .refine((title) => title.trim().length > 0)
      .describe('The exact user-supplied title, preserved verbatim.'),
  }),
  z.object({
    type: z.literal('regenerate'),
    title: GeneratedConversationTitleSchema.describe('A fresh model-authored title explicitly requested by the user.'),
  }),
]);

/** Non-executable suggestion emitted only after unmistakable topic drift. */
export const ConversationTopicDriftSchema = z.object({
  title: GeneratedConversationTitleSchema.describe(
    'A concise proposed title for the unmistakably new conversation topic.',
  ),
  topic: z
    .string()
    .trim()
    .min(1)
    .max(240)
    .describe('A short stable description of the new topic, used only to recognize repeated suggestions.'),
});

export type ConversationTitleAction = z.infer<typeof ConversationTitleActionSchema>;
export type ConversationTopicDrift = z.infer<typeof ConversationTopicDriftSchema>;

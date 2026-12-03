import { z } from 'zod';

export const obsidianCreateNoteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe('Human-readable note title used for its filename and Obsidian inline title.'),
  content: z
    .string()
    .max(200_000)
    .describe(
      'Clean Markdown body without frontmatter or a repeated title H1; use ## for sections. Parent notes may contain a concise overview and full-path Wikilinks to children without duplicating their content. Empty is allowed only for an explicitly requested blank starting page.',
    ),
  folder: z
    .string()
    .trim()
    .max(512)
    .optional()
    .describe(
      'Optional vault-relative folder for this note, including nested hierarchy paths such as tripleF/My Game - conversation-id/Regions/Deserts. A note basename must differ from every destination folder segment; defaults to the configured autonomous-note folder.',
    ),
  conversationRoot: z
    .boolean()
    .optional()
    .describe(
      'Set true only when creating the first <Topic> Overview.md inside a newly established <Topic> - <conversationId> folder. Omit for every other note and for explicit single-note creates at user-supplied destinations.',
    ),
  tags: z.array(z.string().trim().min(1).max(64)).max(20).optional().describe('Optional frontmatter tags.'),
});

export type ObsidianCreateNoteInput = z.infer<typeof obsidianCreateNoteSchema>;

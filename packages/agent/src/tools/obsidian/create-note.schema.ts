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
      'Optional vault-relative folder for this note, including nested hierarchy paths such as tripleF/My Game/Regions/Deserts; defaults to the configured autonomous-note folder.',
    ),
  tags: z.array(z.string().trim().min(1).max(64)).max(20).optional().describe('Optional frontmatter tags.'),
});

export type ObsidianCreateNoteInput = z.infer<typeof obsidianCreateNoteSchema>;

import { z } from 'zod';

export const obsidianReadNoteSchema = z
  .object({
    path: z.string().trim().min(1).max(512).describe('Exact vault-relative Markdown path.'),
    heading: z
      .array(z.string().min(1).max(300))
      .min(1)
      .max(20)
      .optional()
      .describe('Exact heading path copied from the document map.'),
    scope: z.enum(['content', 'markerAndContent']).optional().describe('Read a heading body or its complete subtree.'),
    includeDocumentMap: z
      .boolean()
      .optional()
      .describe('Include heading/block/frontmatter targets and their current version.'),
  })
  .superRefine((input, context) => {
    if (input.heading && input.includeDocumentMap) {
      context.addIssue({
        code: 'custom',
        message: 'A heading read and includeDocumentMap are mutually exclusive',
      });
    }
  });

export type ObsidianReadNoteInput = z.infer<typeof obsidianReadNoteSchema>;

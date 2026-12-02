import { z } from 'zod';

const updateBase = {
  path: z.string().trim().min(1).max(512),
  version: z.string().trim().min(1).max(512).describe('Revision returned by the latest Obsidian read.'),
};

export const obsidianUpdateNoteSchema = z
  .discriminatedUnion('mode', [
    z.object({
      ...updateBase,
      mode: z.literal('replaceNote'),
      content: z.string().max(200_000).describe('Complete latest-note replacement, only after a whole-note read.'),
    }),
    z.object({
      ...updateBase,
      mode: z.literal('patchHeading'),
      target: z.array(z.string().min(1).max(300)).min(1).max(20).describe('Exact heading path from the document map.'),
      operation: z.enum(['append', 'prepend', 'replace', 'delete']),
      scope: z.enum(['content', 'markerAndContent']).optional(),
      content: z.string().max(200_000).optional(),
      createTargetIfMissing: z.boolean().optional(),
    }),
    z.object({
      ...updateBase,
      mode: z.literal('patchFrontmatter'),
      target: z.string().trim().min(1).max(200),
      operation: z.enum(['append', 'prepend', 'replace', 'delete']),
      value: z.unknown().optional(),
      createTargetIfMissing: z.boolean().optional(),
    }),
  ])
  .superRefine((input, context) => {
    if (input.mode === 'patchHeading' && input.operation !== 'delete' && typeof input.content !== 'string') {
      context.addIssue({ code: 'custom', message: 'content is required for this heading operation' });
    }
    if (input.mode === 'patchFrontmatter' && input.operation !== 'delete' && input.value === undefined) {
      context.addIssue({ code: 'custom', message: 'value is required for this frontmatter operation' });
    }
  });

export type ObsidianUpdateNoteInput = z.infer<typeof obsidianUpdateNoteSchema>;

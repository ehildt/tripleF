import { z } from 'zod';

export const obsidianOpenNoteSchema = z.object({
  path: z.string().trim().min(1).max(512).describe('Exact existing Markdown path to open.'),
  newLeaf: z.boolean().optional().describe('Open a new Obsidian leaf; default false.'),
});

export type ObsidianOpenNoteInput = z.infer<typeof obsidianOpenNoteSchema>;

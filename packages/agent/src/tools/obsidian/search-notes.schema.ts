import { z } from 'zod';

export const obsidianSearchNotesSchema = z.object({
  query: z.string().trim().min(1).max(500).describe('Obsidian full-text search query.'),
  maxResults: z.number().int().min(1).max(50).optional().describe('Maximum files; default 20.'),
  maxMatchesPerFile: z.number().int().min(1).max(10).optional().describe('Maximum matches per file; default 5.'),
  contextLength: z.number().int().min(1).max(500).optional().describe('Snippet context characters; default 200.'),
});

export type ObsidianSearchNotesInput = z.infer<typeof obsidianSearchNotesSchema>;

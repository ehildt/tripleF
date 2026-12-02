import { z } from 'zod';

export const obsidianDeleteNoteSchema = z.object({
  path: z.string().trim().min(1).max(512).describe('Exact note path explicitly selected by the user.'),
  version: z.string().trim().min(1).max(512).describe('Current revision from a fresh read.'),
});

export type ObsidianDeleteNoteInput = z.infer<typeof obsidianDeleteNoteSchema>;

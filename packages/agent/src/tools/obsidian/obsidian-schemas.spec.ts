import { describe, expect, it } from 'vitest';

import { obsidianCreateNoteSchema } from './create-note.schema.js';
import { obsidianReadNoteSchema } from './read-note.schema.js';
import { obsidianSearchNotesSchema } from './search-notes.schema.js';
import { obsidianUpdateNoteSchema } from './update-note.schema.js';

describe('Obsidian tool schemas', () => {
  it('bounds search results and snippet sizes', () => {
    expect(obsidianSearchNotesSchema.safeParse({ query: 'combat', maxResults: 51 }).success).toBe(false);
    expect(obsidianSearchNotesSchema.parse({ query: 'combat', contextLength: 200 })).toEqual({
      query: 'combat',
      contextLength: 200,
    });
  });

  it('rejects ambiguous read options', () => {
    expect(
      obsidianReadNoteSchema.safeParse({
        path: 'tripleF/plan.md',
        heading: ['Mechanics'],
        includeDocumentMap: true,
      }).success,
    ).toBe(false);
  });

  it('allows an explicitly requested blank starting page', () => {
    expect(obsidianCreateNoteSchema.parse({ title: 'New topic', content: '' }).content).toBe('');
  });

  it('marks only the initial conversation root note for folder adoption', () => {
    const input = obsidianCreateNoteSchema.parse({
      title: 'Space Roguelike Overview',
      content: '## Core loop',
      folder: 'tripleF/Space Roguelike - conversation-123',
      conversationRoot: true,
    });
    expect(input.conversationRoot).toBe(true);
    expect(obsidianCreateNoteSchema.parse({ title: 'Weapons', content: '' }).conversationRoot).toBeUndefined();
  });

  it('requires heading content except for delete', () => {
    const input = {
      mode: 'patchHeading',
      path: 'tripleF/plan.md',
      version: 'v1',
      target: ['Mechanics'],
      operation: 'append',
    } as const;
    expect(obsidianUpdateNoteSchema.safeParse(input).success).toBe(false);
    expect(obsidianUpdateNoteSchema.safeParse({ ...input, content: '' }).success).toBe(true);
  });

  it('requires a frontmatter value except for delete, while allowing null', () => {
    const input = {
      mode: 'patchFrontmatter',
      path: 'tripleF/plan.md',
      version: 'v1',
      target: 'status',
      operation: 'replace',
    } as const;
    expect(obsidianUpdateNoteSchema.safeParse(input).success).toBe(false);
    expect(obsidianUpdateNoteSchema.safeParse({ ...input, value: null }).success).toBe(true);
    expect(obsidianUpdateNoteSchema.safeParse({ ...input, operation: 'delete' }).success).toBe(true);
  });
});

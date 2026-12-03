import { describe, expect, it } from 'vitest';

import { buildObsidianCurationPrompt } from './obsidian-curation.prompt.js';

describe('Obsidian curation prompt', () => {
  it('grants create/update autonomy but never autonomous delete or open', () => {
    const prompt = buildObsidianCurationPrompt({ autonomous: true });
    expect(prompt).toContain('Doing nothing is valid');
    expect(prompt).toContain('Never delete or open the Obsidian UI autonomously');
    expect(prompt).toContain('configured default folder');
  });

  it('uses the filename as the title without adding frontmatter or a duplicate H1', () => {
    const prompt = buildObsidianCurationPrompt({ autonomous: true });
    expect(prompt).toContain('filename as its inline title');
    expect(prompt).toContain('do not include frontmatter');
    expect(prompt).toContain('Use ## for section headings');
  });

  it('defaults substantial multi-part content to a linked nested hierarchy', () => {
    const prompt = buildObsidianCurationPrompt({ autonomous: true });
    expect(prompt).toContain('DEFAULT NOTE STRUCTURE');
    expect(prompt).toContain('<defaultFolder>/<Topic> - <conversationId>/<Topic> Overview.md');
    expect(prompt).toContain('<conversationFolder>/<Category>/<Subcategory>/<Subcategory> Overview.md');
    expect(prompt).toContain('Create the root note first');
    expect(prompt).toContain('## Contents');
    expect(prompt).toContain('[[tripleF/My Game - conv-123/Regions/Deserts/Deserts Overview|Deserts]]');
    expect(prompt).toContain('never a fixed taxonomy');
    expect(prompt).not.toContain('do not invent deep hierarchies');
  });

  it('establishes one fully suffixed conversation folder and reuses its persisted path', () => {
    const initial = buildObsidianCurationPrompt({
      autonomous: true,
      defaultFolder: 'tripleF',
      conversationId: 'conversation-123',
    });
    expect(initial).toContain('<Topic> - conversation-123');
    expect(initial).toContain('conversationRoot to true');
    expect(initial).toContain('Never add the identifier to notes or nested folders');

    const existing = buildObsidianCurationPrompt({
      autonomous: true,
      conversationId: 'conversation-123',
      conversationFolder: 'tripleF/Space Roguelike - conversation-123',
    });
    expect(existing).toContain('The established conversation folder is "tripleF/Space Roguelike - conversation-123"');
    expect(existing).toContain('Reuse this exact folder');
    expect(existing).toContain('never create or adopt a second conversation folder');
  });

  it('prohibits note and folder basename collisions and duplicate-note suffixes', () => {
    const prompt = buildObsidianCurationPrompt({
      autonomous: true,
      conversationId: 'conversation-123',
    });
    expect(prompt).toContain('NOTE AND FOLDER NAMES');
    expect(prompt).toContain('must never equal any folder segment');
    expect(prompt).toContain('AVOID DUPLICATE NOTES');
    expect(prompt).toContain('Search by title and topic before every create');
    expect(prompt).toContain('Never create "Copy", "Copy 2", numeric, random, or date variants');
  });

  it('honors an explicit single-note override without creating child notes', () => {
    const prompt = buildObsidianCurationPrompt({ autonomous: false });
    expect(prompt).toContain('SINGLE-NOTE OVERRIDE');
    expect(prompt).toContain('store everything in one note');
    expect(prompt).toContain('create no category or child notes');
  });

  it('supports recursive explicit creation beneath an existing category', () => {
    const prompt = buildObsidianCurationPrompt({ autonomous: false });
    expect(prompt).toContain('Create Glass Dunes under Deserts');
    expect(prompt).toContain('".../Regions/Deserts/Glass Dunes.md"');
    expect(prompt).toContain('Multiple plausible Deserts matches require clarification');
    expect(prompt).toContain('applies recursively');
    expect(prompt).toContain("read the parent's latest content");
  });

  it('uses an explicitly adopted working note without treating it as current content', () => {
    const prompt = buildObsidianCurationPrompt({
      autonomous: false,
      workingNotePath: 'tripleF/plan.md',
    });
    expect(prompt).toContain('tripleF/plan.md');
    expect(prompt).toContain('Read its latest content');
    expect(prompt).toContain('only the Obsidian operation the user requested');
  });
});

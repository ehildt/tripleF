import { describe, expect, it } from 'vitest';

import { buildObsidianNoteContent } from './build-obsidian-note-content.helper.js';
import { buildObsidianNotePath } from './build-obsidian-note-path.helper.js';
import { encodeObsidianPath } from './encode-obsidian-path.helper.js';
import { normalizeObsidianFolder } from './normalize-obsidian-folder.helper.js';
import { normalizeObsidianNotePath } from './normalize-obsidian-note-path.helper.js';
import { normalizeObsidianVersion } from './normalize-obsidian-version.helper.js';

describe('Obsidian paths and note content', () => {
  it('preserves readable Unicode paths and encodes each segment', () => {
    const path = normalizeObsidianNotePath('Plans/Résumé final.md');
    expect(path).toBe('Plans/Résumé final.md');
    expect(encodeObsidianPath(path)).toBe('Plans/R%C3%A9sum%C3%A9%20final.md');
  });

  it('requires an exact Markdown path', () => {
    for (const path of ['Plans/No extension', 'Plans/image.png']) {
      expect(() => normalizeObsidianNotePath(path)).toThrowError(expect.objectContaining({ code: 'invalid_path' }));
    }
  });

  it.each(['../secret', '/absolute.md', 'vault/.obsidian/main.md', 'a\\..\\b.md', 'a\nb.md'])(
    'rejects unsafe path %s',
    (path) => {
      expect(() => normalizeObsidianNotePath(path)).toThrowError(expect.objectContaining({ code: 'invalid_path' }));
    },
  );

  it('rejects absolute folders instead of stripping their root', () => {
    expect(() => normalizeObsidianFolder('/etc')).toThrowError(expect.objectContaining({ code: 'invalid_path' }));
  });

  it('builds a safe readable title path inside the selected folder', () => {
    expect(buildObsidianNotePath('Space: Roguelike / Design', 'tripleF')).toBe('tripleF/Space- Roguelike - Design.md');
  });

  it.each([
    ['Combat', 'tripleF/Game/Combat'],
    ['game', 'tripleF/Game/Combat'],
    ['Combat', 'tripleF/combat'],
  ])('rejects note %s when its basename matches a destination folder in %s', (title, folder) => {
    expect(() => buildObsidianNotePath(title, folder)).toThrowError(expect.objectContaining({ code: 'invalid_path' }));
  });

  it('allows overview and leaf names that differ from every folder segment', () => {
    expect(buildObsidianNotePath('Combat Overview', 'tripleF/Game/Combat')).toBe(
      'tripleF/Game/Combat/Combat Overview.md',
    );
    expect(buildObsidianNotePath('Weapons', 'tripleF/Game/Combat')).toBe('tripleF/Game/Combat/Weapons.md');
  });

  it('builds frontmatter and body without injecting a duplicate title', () => {
    expect(buildObsidianNoteContent('## Mechanics\n\nTurn-based.', ['game', 'draft'])).toBe(
      '---\ntags:\n  - "game"\n  - "draft"\n---\n\n## Mechanics\n\nTurn-based.\n',
    );
  });

  it('normalizes strong ETags and rejects header injection', () => {
    expect(normalizeObsidianVersion('"abc123"')).toBe('abc123');
    expect(() => normalizeObsidianVersion('abc\r\nInjected: true')).toThrowError(
      expect.objectContaining({ code: 'invalid_response' }),
    );
  });
});

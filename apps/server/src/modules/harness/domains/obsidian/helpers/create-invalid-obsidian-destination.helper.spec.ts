import { createInvalidObsidianDestination } from './create-invalid-obsidian-destination.helper.js';

describe('createInvalidObsidianDestination', () => {
  it('creates the typed invalid-path result with the rejected path', () => {
    expect(createInvalidObsidianDestination('Elsewhere/Note.md')).toEqual({
      ok: false,
      code: 'invalid_path',
      message:
        'Autonomous Obsidian edits must stay under the configured or established conversation folder, except for the bound working note',
      path: 'Elsewhere/Note.md',
    });
  });

  it('retains an explicitly empty path when none was supplied', () => {
    expect(createInvalidObsidianDestination().path).toBeUndefined();
  });
});

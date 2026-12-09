import { createAutonomousObsidianUpdateScope } from './create-autonomous-obsidian-update-scope.helper.js';

describe('createAutonomousObsidianUpdateScope', () => {
  it('adds a normalized working-note exception to the create scope', () => {
    expect(
      createAutonomousObsidianUpdateScope({
        autoSave: true,
        explicitToolNames: [],
        defaultFolder: ' tripleF ',
        conversationFolder: ' Archive/Design ',
        workingNotePath: ' Elsewhere/Working.md ',
      }),
    ).toEqual({
      rootFolder: 'tripleF',
      conversationFolder: 'Archive/Design',
      workingNotePath: 'Elsewhere/Working.md',
    });
  });

  it('omits an absent working-note exception', () => {
    expect(
      createAutonomousObsidianUpdateScope({
        autoSave: true,
        explicitToolNames: [],
        defaultFolder: 'tripleF',
      }),
    ).toEqual({ rootFolder: 'tripleF' });
  });
});

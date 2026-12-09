import { createAutonomousObsidianCreateScope } from './create-autonomous-obsidian-create-scope.helper.js';

describe('createAutonomousObsidianCreateScope', () => {
  it('normalizes the configured and conversation folders', () => {
    expect(
      createAutonomousObsidianCreateScope({
        autoSave: true,
        explicitToolNames: [],
        defaultFolder: ' tripleF ',
        conversationFolder: ' Archive/Design - conversation-123 ',
      }),
    ).toEqual({
      rootFolder: 'tripleF',
      conversationFolder: 'Archive/Design - conversation-123',
    });
  });

  it('omits an absent conversation folder', () => {
    expect(
      createAutonomousObsidianCreateScope({
        autoSave: true,
        explicitToolNames: [],
        defaultFolder: 'tripleF',
      }),
    ).toEqual({ rootFolder: 'tripleF' });
  });
});

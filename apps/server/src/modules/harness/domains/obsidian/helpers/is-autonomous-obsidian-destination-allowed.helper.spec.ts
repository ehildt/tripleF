import { isAutonomousObsidianDestinationAllowed } from './is-autonomous-obsidian-destination-allowed.helper.js';

describe('isAutonomousObsidianDestinationAllowed', () => {
  it('allows every destination when the configured root is empty', () => {
    expect(
      isAutonomousObsidianDestinationAllowed('Elsewhere/Note.md', {
        rootFolder: '',
      }),
    ).toBe(true);
  });

  it('allows the configured root and its descendants but not prefix siblings', () => {
    const scope = { rootFolder: 'tripleF' };

    expect(isAutonomousObsidianDestinationAllowed('tripleF', scope)).toBe(true);
    expect(
      isAutonomousObsidianDestinationAllowed('tripleF/Design/Note.md', scope),
    ).toBe(true);
    expect(
      isAutonomousObsidianDestinationAllowed('tripleF-other/Note.md', scope),
    ).toBe(false);
  });

  it('allows an established conversation folder independently of the root', () => {
    const scope = {
      rootFolder: 'tripleF',
      conversationFolder: 'Archive/Design - conversation-123',
    };

    expect(
      isAutonomousObsidianDestinationAllowed(
        'Archive/Design - conversation-123/Combat/Weapons.md',
        scope,
      ),
    ).toBe(true);
    expect(
      isAutonomousObsidianDestinationAllowed('Elsewhere/Note.md', scope),
    ).toBe(false);
  });

  it('allows only the exact working note outside both folders', () => {
    const scope = {
      rootFolder: 'tripleF',
      workingNotePath: 'Elsewhere/Working.md',
    };

    expect(
      isAutonomousObsidianDestinationAllowed('Elsewhere/Working.md', scope),
    ).toBe(true);
    expect(
      isAutonomousObsidianDestinationAllowed(
        'Elsewhere/Working.md/Child.md',
        scope,
      ),
    ).toBe(false);
  });
});

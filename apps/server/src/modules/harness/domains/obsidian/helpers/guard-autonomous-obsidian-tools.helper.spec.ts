import { describe, expect, it, vi } from 'vitest';

import { guardAutonomousObsidianTools } from './guard-autonomous-obsidian-tools.helper.js';

describe('guardAutonomousObsidianTools', () => {
  it('confines autonomous creates to the configured root or established conversation folder', async () => {
    const execute = vi.fn().mockResolvedValue({ created: true });
    const tools = guardAutonomousObsidianTools(
      { obsidianCreateNote: { execute } } as never,
      {
        autoSave: true,
        explicitToolNames: [],
        defaultFolder: 'tripleF',
        conversationFolder: 'Elsewhere/Design - conversation-123',
      },
    );
    const create = tools.obsidianCreateNote.execute!;
    expect(await create({ folder: 'Elsewhere' }, {} as never)).toMatchObject({
      ok: false,
      code: 'invalid_path',
    });
    expect(execute).not.toHaveBeenCalled();
    await create({ folder: 'tripleF/Design' }, {} as never);
    expect(execute).toHaveBeenCalledOnce();
    await create(
      { folder: 'Elsewhere/Design - conversation-123/Combat' },
      {} as never,
    );
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('allows autonomous updates in the configured root, conversation folder, or bound working note', async () => {
    const execute = vi.fn().mockResolvedValue({ updated: true });
    const tools = guardAutonomousObsidianTools(
      { obsidianUpdateNote: { execute } } as never,
      {
        autoSave: true,
        explicitToolNames: [],
        workingNotePath: 'Elsewhere/Working.md',
        conversationFolder: 'Archive/Design - conversation-123',
        defaultFolder: 'tripleF',
      },
    );
    const update = tools.obsidianUpdateNote.execute!;
    expect(
      await update({ path: 'Elsewhere/Other.md' }, {} as never),
    ).toMatchObject({
      ok: false,
      code: 'invalid_path',
    });
    await update({ path: 'Elsewhere/Working.md' }, {} as never);
    expect(execute).toHaveBeenCalledOnce();
    await update(
      { path: 'Archive/Design - conversation-123/Combat/Weapons.md' },
      {} as never,
    );
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('does not restrict an explicitly requested destination', async () => {
    const execute = vi.fn().mockResolvedValue({ created: true });
    const tools = guardAutonomousObsidianTools(
      { obsidianCreateNote: { execute } } as never,
      {
        autoSave: true,
        explicitToolNames: ['obsidianCreateNote'],
        defaultFolder: 'tripleF',
      },
    );
    await tools.obsidianCreateNote.execute!(
      { folder: 'Elsewhere' },
      {} as never,
    );
    expect(execute).toHaveBeenCalledOnce();
  });
});

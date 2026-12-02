import { describe, expect, it, vi } from 'vitest';

import { guardAutonomousObsidianTools } from './guard-autonomous-obsidian-tools.helper.js';

describe('guardAutonomousObsidianTools', () => {
  it('confines autonomous creates to the configured root', async () => {
    const execute = vi.fn().mockResolvedValue({ created: true });
    const tools = guardAutonomousObsidianTools(
      { obsidianCreateNote: { execute } } as never,
      {
        autoSave: true,
        intentTools: [],
        defaultFolder: 'tripleF',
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
  });

  it('allows autonomous updates only in root or at the bound working note', async () => {
    const execute = vi.fn().mockResolvedValue({ updated: true });
    const tools = guardAutonomousObsidianTools(
      { obsidianUpdateNote: { execute } } as never,
      {
        autoSave: true,
        intentTools: [],
        workingNotePath: 'Elsewhere/Working.md',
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
  });

  it('does not restrict an explicitly requested destination', async () => {
    const execute = vi.fn().mockResolvedValue({ created: true });
    const tools = guardAutonomousObsidianTools(
      { obsidianCreateNote: { execute } } as never,
      {
        autoSave: true,
        intentTools: ['obsidianCreateNote'],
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

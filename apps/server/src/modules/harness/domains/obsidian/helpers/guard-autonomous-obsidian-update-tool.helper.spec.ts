import { describe, expect, it, vi } from 'vitest';

import { guardAutonomousObsidianUpdateTool } from './guard-autonomous-obsidian-update-tool.helper.js';

describe('guardAutonomousObsidianUpdateTool', () => {
  it('allows the exact working note and rejects another out-of-scope update', async () => {
    const execute = vi.fn().mockResolvedValue({ updated: true });
    const tools = { obsidianUpdateNote: { execute } } as never;
    const guarded = guardAutonomousObsidianUpdateTool(
      tools,
      {
        autoSave: true,
        explicitToolNames: [],
        defaultFolder: 'tripleF',
      },
      {
        rootFolder: 'tripleF',
        workingNotePath: 'Elsewhere/Working.md',
      },
    );
    const update = guarded.obsidianUpdateNote.execute!;

    await expect(
      update({ path: 'Elsewhere/Working.md' }, {} as never),
    ).resolves.toEqual({ updated: true });
    await expect(
      update({ path: 'Elsewhere/Other.md' }, {} as never),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_path' });
    expect(execute).toHaveBeenCalledOnce();
  });

  it('preserves an explicitly granted update tool unchanged', () => {
    const execute = vi.fn();
    const tools = { obsidianUpdateNote: { execute } } as never;

    expect(
      guardAutonomousObsidianUpdateTool(
        tools,
        {
          autoSave: true,
          explicitToolNames: ['obsidianUpdateNote'],
          defaultFolder: 'tripleF',
        },
        { rootFolder: 'tripleF' },
      ),
    ).toBe(tools);
  });
});

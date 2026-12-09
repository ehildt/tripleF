import { describe, expect, it, vi } from 'vitest';

import { guardAutonomousObsidianCreateTool } from './guard-autonomous-obsidian-create-tool.helper.js';

describe('guardAutonomousObsidianCreateTool', () => {
  it('blocks an out-of-scope autonomous create without executing the tool', async () => {
    const execute = vi.fn();
    const tools = { obsidianCreateNote: { execute } } as never;
    const guarded = guardAutonomousObsidianCreateTool(
      tools,
      {
        autoSave: true,
        explicitToolNames: [],
        defaultFolder: 'tripleF',
      },
      { rootFolder: 'tripleF' },
    );

    await expect(
      guarded.obsidianCreateNote.execute!({ folder: 'Elsewhere' }, {} as never),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_path' });
    expect(execute).not.toHaveBeenCalled();
  });

  it('preserves an explicitly granted create tool unchanged', () => {
    const execute = vi.fn();
    const tools = { obsidianCreateNote: { execute } } as never;

    expect(
      guardAutonomousObsidianCreateTool(
        tools,
        {
          autoSave: true,
          explicitToolNames: ['obsidianCreateNote'],
          defaultFolder: 'tripleF',
        },
        { rootFolder: 'tripleF' },
      ),
    ).toBe(tools);
  });
});

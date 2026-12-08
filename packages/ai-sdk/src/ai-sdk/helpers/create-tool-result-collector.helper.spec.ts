import { describe, expect, it, vi } from 'vitest';

import { createToolResultCollector } from './create-tool-result-collector.helper.js';

describe('createToolResultCollector', () => {
  it('collects and forwards tool outputs in model-step order', () => {
    const onToolResult = vi.fn();
    const collector = createToolResultCollector(onToolResult);

    collector.onStepEnd({
      toolResults: [
        { toolName: 'first', output: { value: 1 } },
        { toolName: 'second', output: 'result' },
      ],
    } as never);

    expect(collector.results).toEqual([
      { toolName: 'first', result: { value: 1 } },
      { toolName: 'second', result: 'result' },
    ]);
    expect(onToolResult).toHaveBeenCalledTimes(2);
  });

  it('tolerates missing tool-result arrays', () => {
    const collector = createToolResultCollector();

    expect(() => collector.onStepEnd({} as never)).not.toThrow();
    expect(() => collector.onStepEnd({ toolResults: undefined } as never)).not.toThrow();
    expect(collector.results).toEqual([]);
  });

  it('preserves the existing falsy-output skip behavior', () => {
    const collector = createToolResultCollector();

    collector.onStepEnd({
      toolResults: [
        { toolName: 'empty', output: '' },
        { toolName: 'false', output: false },
        { toolName: 'zero', output: 0 },
        { toolName: 'valid', output: { value: 1 } },
      ],
    } as never);

    expect(collector.results).toEqual([{ toolName: 'valid', result: { value: 1 } }]);
  });
});

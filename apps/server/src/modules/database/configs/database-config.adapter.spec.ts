import { describe, expect, it } from 'vitest';

import {
  DatabaseConfigAdapter,
  DatabaseConfigSchema,
} from './database-config.adapter.js';

describe('DatabaseConfigSchema', () => {
  const validConfig = {
    ...DatabaseConfigAdapter({}),
    url: 'postgres://user:pw@host:5432/db',
  };

  it('accepts the adapter output with a postgres url', () => {
    expect(DatabaseConfigSchema.safeParse(validConfig).success).toBe(true);
  });

  it('accepts a postgresql:// scheme', () => {
    expect(
      DatabaseConfigSchema.safeParse({
        ...validConfig,
        url: 'postgresql://host/db',
      }).success,
    ).toBe(true);
  });

  it.each(['http://host/db', 'not a url', ''])('rejects url %s', (url) => {
    const result = DatabaseConfigSchema.safeParse({ ...validConfig, url });
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((i) => i.path.includes('url'))).toBe(true);
  });

  it.each(['failed', 'cleared', 'removed'] as const)(
    'rejects a missing %s stage',
    (stage) => {
      const withoutStage = { ...validConfig } as Partial<typeof validConfig>;
      delete withoutStage[stage];
      const result = DatabaseConfigSchema.safeParse(withoutStage);
      expect(result.success).toBe(false);
      expect(result.error?.issues.some((i) => i.path.includes(stage))).toBe(
        true,
      );
    },
  );

  it.each([1.5, 'abc'])(
    'rejects non-integer stage numbers %s',
    (retainAmount) => {
      const result = DatabaseConfigSchema.safeParse({
        ...validConfig,
        failed: { retainAmount, maxAgeMs: 1000 },
      });
      expect(result.success).toBe(false);
    },
  );
});

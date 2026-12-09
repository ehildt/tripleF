import type { ModelCatalogEntry } from '@triplef/ollama-api';

import { sortCatalogModels } from './sort-catalog-models.helper.js';

function createModel(
  model: string,
  origin: 'local' | 'cloud',
  capabilities: string[] = [],
): ModelCatalogEntry {
  return { model, origin, capabilities };
}

describe('sortCatalogModels', () => {
  it('sorts models and capabilities without mutating provider data', () => {
    const models = [
      createModel('z-model', 'cloud', ['tools', 'completion']),
      createModel('a-model', 'local'),
      createModel('a-model', 'cloud'),
    ];
    const original = structuredClone(models);

    expect(
      sortCatalogModels(models).map(({ model, origin }) => ({ model, origin })),
    ).toEqual([
      { model: 'a-model', origin: 'cloud' },
      { model: 'a-model', origin: 'local' },
      { model: 'z-model', origin: 'cloud' },
    ]);
    expect(sortCatalogModels(models)[2].capabilities).toEqual([
      'completion',
      'tools',
    ]);
    expect(models).toEqual(original);
  });
});

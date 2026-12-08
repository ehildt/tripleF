import type { DomainExecutionUnit } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import { orderDomainExecutionUnits } from './order-domain-execution-units.helper.js';

function createExecutionUnit(
  id: string,
  dependsOn: string[] = [],
): DomainExecutionUnit {
  return { id, domain: 'research', task: `Task for ${id}`, dependsOn };
}

describe('orderDomainExecutionUnits', () => {
  it('uses stable proposal order among ready units', () => {
    const plan = [
      createExecutionUnit('second', ['first']),
      createExecutionUnit('independent'),
      createExecutionUnit('first'),
    ];

    expect(orderDomainExecutionUnits(plan).map(({ id }) => id)).toEqual([
      'independent',
      'first',
      'second',
    ]);
    expect(plan.map(({ id }) => id)).toEqual([
      'second',
      'independent',
      'first',
    ]);
  });

  it('throws instead of looping on a cyclic direct input', () => {
    expect(() =>
      orderDomainExecutionUnits([
        createExecutionUnit('first', ['second']),
        createExecutionUnit('second', ['first']),
      ]),
    ).toThrow('dependency cycle');
  });
});

import { isDeepStrictEqual } from 'node:util';

import {
  type HarnessDomainUnitChildReceipt,
  HarnessDomainUnitChildReceiptSchema,
} from '../domain-unit-child-receipt.schema.js';

import type { IndexDomainUnitChildReceiptsParams } from './index-domain-unit-child-receipts.helper.types.js';

/** Validate and deduplicate compact child receipts by request-local unit ID. */
export function indexDomainUnitChildReceipts(
  params: IndexDomainUnitChildReceiptsParams,
): ReadonlyMap<string, HarnessDomainUnitChildReceipt> {
  const receipts = new Map<string, HarnessDomainUnitChildReceipt>();
  for (const value of params.values) {
    const parsed = HarnessDomainUnitChildReceiptSchema.safeParse(value);
    if (!parsed.success) continue;
    const receipt = parsed.data;

    if (
      receipt.requestId !== params.requestId ||
      receipt.rootJobId !== params.rootJobId
    )
      throw new Error('Domain child receipt parent identity mismatch');

    const existing = receipts.get(receipt.unitId);

    if (existing && !isDeepStrictEqual(existing, receipt))
      throw new Error(
        `Conflicting domain child receipts for ${receipt.unitId}`,
      );

    receipts.set(receipt.unitId, receipt);
  }
  return receipts;
}

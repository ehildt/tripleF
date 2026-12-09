import {
  type HarnessDomainUnitChildReceipt,
  HarnessDomainUnitChildReceiptSchema,
} from '../domain-unit-child-receipt.schema.js';

import type { CreateDomainUnitChildReceiptParams } from './create-domain-unit-child-receipt.helper.types.js';

/** Return only stable identities and references through BullMQ child results. */
export function createDomainUnitChildReceipt(
  params: CreateDomainUnitChildReceiptParams,
): HarnessDomainUnitChildReceipt {
  return HarnessDomainUnitChildReceiptSchema.parse({
    requestId: params.requestId,
    rootJobId: params.rootJobId,
    unitId: params.record.event.unitId,
    eventId: params.record.event.eventId,
    outputRef: params.record.event.outputRef,
  });
}

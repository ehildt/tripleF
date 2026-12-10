import type { Prisma } from '../../../generated/prisma/client.js';

/** Operations participating in one DLQ interactive transaction. */
export type DeadLetterTransactionOperation<Result> = (
  transaction: Prisma.TransactionClient,
) => Promise<Result>;

import type { Prisma } from '../../../../../generated/prisma/client.js';

/** Work executed against the run persistence interactive transaction client. */
export type RunTransactionOperation<Result> = (
  transaction: Prisma.TransactionClient,
) => Promise<Result>;

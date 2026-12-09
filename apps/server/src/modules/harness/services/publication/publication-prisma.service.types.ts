import type { Prisma } from '../../../../generated/prisma/client.js';

/** Work executed against Prisma's interactive transaction client. */
export type PublicationTransactionOperation<Result> = (
  transaction: Prisma.TransactionClient,
) => Promise<Result>;

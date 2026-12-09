import { z } from 'zod';

/** Originating harness request identity carried explicitly by every job kind. */
export const HarnessRequestIdSchema = z.string().trim().min(1).max(255);
/** Technical BullMQ root-job identity used to correlate child work. */
export const HarnessRootJobIdSchema = z.string().trim().min(1).max(255);
/** Stable domain-output event identity used by idempotent dispatch. */
export const HarnessDomainEventIdSchema = z.string().trim().min(1).max(512);
/** Logical reference to a durable domain handoff; never the handoff payload. */
export const HarnessOutputRefSchema = z.string().trim().min(1).max(2048);

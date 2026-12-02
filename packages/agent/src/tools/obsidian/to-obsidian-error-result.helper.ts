import { ObsidianClientError, type ObsidianErrorResult } from '@triplef/obsidian-api';

/** Normalize expected client failures without leaking upstream response bodies. */
export function toObsidianErrorResult(error: unknown, path?: string): ObsidianErrorResult {
  const normalized = ObsidianClientError.from(error, path);
  return {
    ok: false,
    code: normalized.code,
    message: normalized.message,
    path: normalized.path ?? path,
    status: normalized.status,
  };
}

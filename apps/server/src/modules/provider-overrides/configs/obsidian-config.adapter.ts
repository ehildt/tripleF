import { getBooleanEnv } from '@triplef/helpers/get-boolean-env';
import { getNumberEnv } from '@triplef/helpers/get-number-env';
import { z } from 'zod';

export const ObsidianConfigSchema = z.strictObject({
  enabled: z.boolean().default(false),
  baseUrl: z.string().max(2048).default('https://host.windows.internal:27124'),
  apiKey: z.string().optional(),
  caCertificate: z.string().optional(),
  vaultFolder: z.string().max(512).default('tripleF'),
  requestTimeoutMs: z.number().int().min(500).max(60_000).default(5000),
});

export type ObsidianConfig = z.infer<typeof ObsidianConfigSchema>;

export function ObsidianConfigAdapter(env = process.env): ObsidianConfig {
  return ObsidianConfigSchema.parse({
    enabled: getBooleanEnv(env.OBSIDIAN_ENABLED) ?? undefined,
    baseUrl: env.OBSIDIAN_BASE_URL?.trim() || undefined,
    apiKey: env.OBSIDIAN_API_KEY || undefined,
    // dotenv-friendly escaped newlines are accepted in addition to a PEM
    // supplied directly by a secrets manager.
    caCertificate: env.OBSIDIAN_CA_CERT
      ? env.OBSIDIAN_CA_CERT.replaceAll('\\n', '\n')
      : undefined,
    vaultFolder: env.OBSIDIAN_VAULT_FOLDER?.trim() || undefined,
    requestTimeoutMs:
      getNumberEnv(env.OBSIDIAN_REQUEST_TIMEOUT_MS) ?? undefined,
  });
}

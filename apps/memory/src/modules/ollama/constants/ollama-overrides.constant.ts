/** Persistence key separating memory-app Ollama overrides from the server's. */
export const OLLAMA_PROVIDER_KEY = 'memoryOllama';

/** Boot restore attempts with backoff, spanning Compose cold starts. */
export const BOOT_RESTORE_ATTEMPTS = 5;

/** Minimum pause between lazy restore attempts after a failed boot restore. */
export const LAZY_RESTORE_THROTTLE_MS = 10_000;

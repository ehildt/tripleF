/** Injection token for the Pino options supplied by the consuming application. */
export const CORE_LOGGER_OPTIONS = Symbol('CORE_LOGGER_OPTIONS');

/** Injection token for the single Pino instance shared by both logger services. */
export const CORE_LOGGER_PINO = Symbol('CORE_LOGGER_PINO');

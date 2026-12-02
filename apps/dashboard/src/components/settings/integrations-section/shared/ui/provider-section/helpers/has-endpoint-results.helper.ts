import type { EndpointConfig } from '../../../../../settings-config.model';

/** Narrow an unknown provider section value to an endpoint with result limits. */
export function hasEndpointResults(value: unknown): value is EndpointConfig {
  return (
    typeof value === 'object' &&
    value !== null &&
    'enabled' in value &&
    'results' in value &&
    typeof (value as { results: unknown }).results === 'number'
  );
}

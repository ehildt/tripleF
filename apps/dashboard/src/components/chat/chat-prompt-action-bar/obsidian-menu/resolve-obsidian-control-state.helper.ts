import type {
  ObsidianControlState,
  ResolveObsidianControlStateParams,
} from './resolve-obsidian-control-state.helper.types';

/** Show only reachable integrations without changing the saved preference. */
export function resolveObsidianControlState(
  params: ResolveObsidianControlStateParams,
): ObsidianControlState {
  const { config, status, loaded, autoSave } = params;
  if (
    !loaded ||
    !config?.enabled ||
    !config.baseUrl.trim() ||
    !config.apiKey ||
    status?.state !== 'ready'
  ) {
    return 'hidden';
  }
  return autoSave ? 'green' : 'grey';
}

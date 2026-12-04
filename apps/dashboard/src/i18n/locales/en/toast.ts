import type { ToastMessages } from '../../schemas/toast.schema';

export default {
  taxonomyRenamed: 'Label renamed',
  taxonomyRenameFailed: "Couldn't rename the label",
  taxonomyLeavesFailed: "Couldn't load the leaves",
  taxonomyMerged: 'Labels merged',
  taxonomyMergeFailed: "Couldn't merge the labels",
  taxonomyIconUpdated: 'Icon updated',
  taxonomyIconFailed: "Couldn't update the icon",
  requestError: 'The request failed (error {status}). Try again in a moment.',
  requestSent: 'Request sent',
  requestSentSocketDisconnected:
    'Request sent, but the connection dropped — the reply may not appear.',
  serverUnreachable:
    "Couldn't reach the server. Check that it's running, then try again.",
  failedCancelRequest: "Couldn't cancel the request",
  requestCancelled: 'Request cancelled',
  failedLoadModelsStatus: "Couldn't load the model list (error {status})",
  loadedModels: 'Loaded {count} model | Loaded {count} models',
  failedLoadModels: "Couldn't load the model list",
  failedLoadConfig: "Couldn't load the config",
  failedResetProviderConfig: "Couldn't reset the provider config",
  apiKeySaved: 'API key saved',
  failedSaveApiKey: "Couldn't save the API key",
  failedSaveOllamaHost: "Couldn't save the Ollama host",
  failedSaveOllamaWarmUp: "Couldn't save the Ollama warm-up preference",
  retried: 'Retried {count} job | Retried {count} jobs',
  retryFailed: "Couldn't retry the job",
  jobArchived: 'Job archived',
  archiveFailed: "Couldn't archive the job",
  markedForDeletion: 'Job marked for deletion',
  deleteFailed: "Couldn't delete the job",
  payloadUpdated: 'Payload saved',
  payloadUpdateFailed: "Couldn't save the payload",
  conversationTypeChangeFailed: "Couldn't change the conversation storage",
  conversationExtensionFailed: "Couldn't extend the conversation expiry",
  conversationPairDeleteFailed: "Couldn't delete the prompt and response",
  conversationDeleteFailed: "Couldn't delete the conversation",
  failedRemoveFile: "Couldn't remove the uploaded file",
  unsupportedFileType: "Couldn't use {name} — that file type isn't supported",
  failedReadFile: "Couldn't read {name}",
  failedUpdateSearchSource: "Couldn't update the search source",
  failedUpdateSearchEngine: "Couldn't update the search engine",
  createPlaylistFirst: 'Make a playlist before adding videos',
  playlistCreated: 'Playlist {name} created',
  playlistDeleted: 'Playlist {name} deleted',
  playlistNameExists: 'That playlist name is taken',
  playlistLoaded: 'Playlist {name} loaded',
  playlistExported: 'Playlist {name} exported',
  playlistImported: 'Playlist {name} imported',
  couldNotExportPlaylist: "Couldn't export playlist {name}",
  couldNotImportPlaylist:
    "Couldn't import {name}. Choose a valid playlist JSON file.",
  couldNotSavePlaylist: "Couldn't save playlist {name}",
  couldNotRenamePlaylist: "Couldn't rename playlist {name}",
  couldNotDeletePlaylist: "Couldn't delete playlist {name}",
  modelNoThink: "{model} doesn't support thinking. Turned it off.",
  contextClamped:
    '{model} supports up to {max} context, so it was set to {value}.',
  contextFull: 'Context is full. Increase the context size to continue.',
  modelNoImages:
    "{model} can't see images — they were left out of the request.",
  previewFailed: "Couldn't generate the preview",
  serperBrightDataRedundant:
    'Serper and Bright Data both search Google, so running both doubles your cost. Keep both and split the tools between them.',
  failedUpdateObsidian: "Couldn't update this conversation's Obsidian setting",
  obsidianUnreachable:
    'Obsidian is unreachable. Check that Obsidian and the Local REST API plugin are running and the configured host is reachable.',
  obsidianUnauthorized:
    'Obsidian rejected the API key. Check the plugin credential in Settings → Integrations.',
  obsidianTlsError:
    "Obsidian TLS validation failed. Configure the plugin's CA certificate; do not disable TLS verification.",
  obsidianUnsupported:
    'Obsidian needs Local REST API plugin 5.6.0+ and Obsidian 1.15.1+.',
  obsidianInvalidResponse:
    'The configured endpoint is not a compatible Obsidian Local REST API service.',
  modelRequired: 'Pick a model to get started',
} satisfies ToastMessages;

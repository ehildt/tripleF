import type { ChatMessages } from '../../schemas/chat.schema';

export default {
  noConversationTitle: 'No chat selected',
  selectModelFirst: 'Pick a model first',
  selectModelPlaceholder: 'Please select a model',
  createOrPickChat: 'Start a new chat or pick one',
  startTalking: 'Say hi!',
  topicDriftTitle: 'This looks like a new topic',
  topicDriftProposal: 'Suggested title: {title}',
  topicDriftRename: 'Rename',
  topicDriftFork: 'Fork',
  topicDriftIgnore: 'Ignore',
} satisfies ChatMessages;

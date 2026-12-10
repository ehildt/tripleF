import type { ChatMessages } from '../../schemas/chat.schema';

export default {
  noConversationTitle: 'Kein Chat ausgewählt',
  selectModelFirst: 'Wähle zuerst ein Modell',
  selectModelPlaceholder: 'Bitte ein Modell wählen',
  createOrPickChat: 'Starte einen neuen Chat oder wähle einen',
  startTalking: 'Sag hallo!',
  topicDriftTitle: 'Das sieht nach einem neuen Thema aus',
  topicDriftProposal: 'Vorgeschlagener Titel: {title}',
  topicDriftRename: 'Umbenennen',
  topicDriftFork: 'Abzweigen',
  topicDriftIgnore: 'Ignorieren',
} satisfies ChatMessages;

import { getApiUrl } from './api-url';

interface CopyConversationObjectsParams {
  sourceSessionId: string;
  sourceConversationId: string;
  targetSessionId: string;
  targetConversationId: string;
}

/** Copy all original and derived objects for a confirmed conversation fork. */
export async function copyConversationObjects(
  params: CopyConversationObjectsParams,
): Promise<number> {
  const res = await fetch(getApiUrl('/api/v1/object-storage/copy'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Conversation object copy failed (${res.status})`);
  }
  const data = (await res.json()) as { copied: number };
  return data.copied;
}

/** List one conversation prefix; an absent prefix is an empty listing. */
export async function listConversationObjectKeys(
  sessionId: string,
  conversationId: string,
): Promise<string[]> {
  const res = await fetch(
    getApiUrl(`/api/v1/object-storage/${sessionId}/${conversationId}`),
  );
  if (res.status === 404) return [];
  if (!res.ok) {
    throw new Error(`Conversation object listing failed (${res.status})`);
  }
  const data: unknown = await res.json();
  if (
    !Array.isArray(data) ||
    !data.every((key): key is string => typeof key === 'string')
  ) {
    throw new Error('Conversation object listing returned an invalid payload');
  }
  return data;
}

export async function checkObjectExists(
  sessionId: string,
  conversationId: string,
  hash: string,
): Promise<boolean> {
  const res = await fetch(
    getApiUrl(
      `/api/v1/object-storage/${sessionId}/${conversationId}/${hash}/exists`,
    ),
  );
  if (!res.ok) return false;
  const body = (await res.json()) as { exists?: boolean };
  return body.exists === true;
}

export async function deleteUploadedObject(
  sessionId: string,
  conversationId: string,
  hash: string,
): Promise<void> {
  const res = await fetch(
    getApiUrl(`/api/v1/object-storage/${sessionId}/${conversationId}/${hash}`),
    {
      method: 'DELETE',
    },
  );
  if (!res.ok) throw new Error('Failed to delete uploaded object');
}

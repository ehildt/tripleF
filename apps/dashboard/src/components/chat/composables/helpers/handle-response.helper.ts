import type { Socket } from 'socket.io-client';

import { i18n } from '@/i18n/i18n';

import type { ToastApi } from './handle-response.helper.types';

async function showResponseError(
  res: Response,
  toast: ToastApi,
): Promise<void> {
  const text = await res.text();
  toast.debug(`HTTP ${res.status}: ${text}`);
  toast.error(i18n.global.t('toast.requestError', { status: res.status }));
}

export function handleResponse(
  res: Response,
  socket: Socket | null | undefined,
  toast: ToastApi,
): void {
  if (!res.ok) void showResponseError(res, toast);
  else if (socket?.connected) toast.success(i18n.global.t('toast.requestSent'));
  else toast.warning(i18n.global.t('toast.requestSentSocketDisconnected'));
}

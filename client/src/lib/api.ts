import type { EventAnalytics, EventConfig, ShowSnapshot } from '@pitstop/shared';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listEvents: () => requestJson<{ events: EventConfig[] }>('/api/events'),
  getEvent: (code: string) =>
    requestJson<{ event: EventConfig; snapshot: ShowSnapshot }>(`/api/events/${encodeURIComponent(code)}`),
  createEvent: (payload: Partial<EventConfig>) =>
    requestJson<{ event: EventConfig }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateEvent: (code: string, payload: Partial<EventConfig>) =>
    requestJson<{ event: EventConfig }>(`/api/events/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getQr: (code: string) =>
    requestJson<{ joinUrl: string; qrDataUrl: string; lanIp: string }>(
      `/api/events/${encodeURIComponent(code)}/qr`,
    ),
  getAnalytics: (code: string) =>
    requestJson<{ analytics: EventAnalytics }>(
      `/api/events/${encodeURIComponent(code)}/analytics`,
    ),
  resetEvent: (code: string, clearLeads = false) =>
    requestJson<{ ok: boolean; snapshot: ShowSnapshot }>(
      `/api/events/${encodeURIComponent(code)}/reset`,
      { method: 'POST', body: JSON.stringify({ clearLeads }) },
    ),
  leadsCsvUrl: (code: string) => `/api/events/${encodeURIComponent(code)}/leads.csv`,
};

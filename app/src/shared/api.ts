import type { SharedRoom, SharedRoomResponse, SharedRules } from './types';

const API_URL = (process.env.EXPO_PUBLIC_AWHILE_API_URL ?? 'http://localhost:8080').replace(
  /\/$/,
  ''
);

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status})`);
  return body;
}

export function createRoom(clientId: string, rules: SharedRules): Promise<SharedRoomResponse> {
  return request('/v1/rooms', {
    method: 'POST',
    body: JSON.stringify({ clientId, rules }),
  });
}

export function joinRoom(token: string, clientId: string): Promise<SharedRoom> {
  return request(`/v1/rooms/${encodeURIComponent(token)}/join`, {
    method: 'POST',
    body: JSON.stringify({ clientId }),
  });
}

export function getRoom(token: string): Promise<SharedRoom> {
  return request(`/v1/rooms/${encodeURIComponent(token)}`);
}

export function startRoom(token: string, clientId: string): Promise<SharedRoom> {
  return request(`/v1/rooms/${encodeURIComponent(token)}/start`, {
    method: 'POST',
    body: JSON.stringify({ clientId }),
  });
}

export function extractRoomToken(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split('/').filter(Boolean);
    return parts.at(-1) ?? null;
  } catch {
    return trimmed;
  }
}

export function roomShareUrl(token: string): string {
  const base = (
    process.env.EXPO_PUBLIC_AWHILE_JOIN_URL ?? 'https://awhile.arinji.com/join'
  ).replace(/\/$/, '');
  return `${base}/${token}`;
}

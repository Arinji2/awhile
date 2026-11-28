export interface SharedRules {
  plannedMs: number;
  extensionMs: number;
  extensionLevel: 'standard' | 'intense' | 'extreme';
  protocol: number;
}

export interface SharedRoom {
  id: string;
  status: 'waiting' | 'running' | 'finished';
  rules: SharedRules;
  startedAt: number | null;
  endsAt: number | null;
  version: number;
  participantCount: number;
  serverNow: number;
}

export interface SharedRoomResponse {
  token: string;
  room: SharedRoom;
}

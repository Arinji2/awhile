import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import type { Prefs } from '@/core/types';

const CHIME_SOURCE = require('../../assets/sounds/chime.wav') as number;

let player: AudioPlayer | null = null;
let modeConfigured = false;

async function configure(): Promise<void> {
  if (modeConfigured) return;
  await setAudioModeAsync({
    playsInSilentMode: true,
    interruptionMode: 'mixWithOthers',
    shouldPlayInBackground: false,
    allowsRecording: false,
  });
  modeConfigured = true;
}

export async function playChime(prefs: Prefs): Promise<void> {
  if (!prefs.sound) return;
  try {
    await configure();
    if (player === null) player = createAudioPlayer(CHIME_SOURCE);
    await player.seekTo(0);
    player.play();
  } catch {
    // Audio cues never interrupt a focus transition.
  }
}

/** Cut the tune short and rewind it so it never overlaps a new block. */
export function stopChime(): void {
  if (player === null) return;
  player.pause();
  void player.seekTo(0).catch(() => undefined);
}

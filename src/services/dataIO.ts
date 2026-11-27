import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { SCHEMA_VERSION } from '@/core/constants';
import { parseExport } from '@/core/schema';
import type { ExportFile } from '@/core/types';
import type { AppState } from '@/store/useAppStore';

export interface ImportSummary {
  sessions: number;
  blocks: number;
  breaks: number;
}

export type ImportSelection =
  | {
      ok: true;
      data: ExportFile;
      summary: ImportSummary;
      droppedBlocks: number;
    }
  | { ok: false; canceled: true; error: string }
  | { ok: false; canceled: false; error: string };

function exportPayload(state: AppState): ExportFile {
  return {
    app: 'awhile',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    prefs: state.prefs,
    profile: state.profile,
    sessions: state.sessions,
    blocks: state.blocks,
    breaks: state.breaks,
  };
}

/** Returns null on success, or a short message suitable for a Banner. */
export async function exportData(state: AppState): Promise<string | null> {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      return 'Sharing is not available on this device.';
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const file = new File(Paths.cache, `awhile-export-${stamp}.json`);
    if (file.exists) file.delete();
    file.create({ overwrite: true });
    file.write(JSON.stringify(exportPayload(state)));
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Awhile data',
      UTI: 'public.json',
    });
    return null;
  } catch {
    return 'Could not export your data. Please try again.';
  }
}

export async function pickImportFile(): Promise<ImportSelection> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/*', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled) {
      return { ok: false, canceled: true, error: 'Import cancelled.' };
    }
    const asset = result.assets[0];
    if (asset === undefined) {
      return { ok: false, canceled: false, error: 'No file was selected.' };
    }
    const raw: unknown = JSON.parse(await new File(asset.uri).text());
    const parsed = parseExport(raw);
    if (!parsed.ok) {
      return { ok: false, canceled: false, error: parsed.error };
    }
    return {
      ok: true,
      data: parsed.data,
      droppedBlocks: parsed.droppedBlocks,
      summary: {
        sessions: parsed.data.sessions.length,
        blocks: parsed.data.blocks.length,
        breaks: parsed.data.breaks.length,
      },
    };
  } catch {
    return { ok: false, canceled: false, error: 'This file could not be read.' };
  }
}

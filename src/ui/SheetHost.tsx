import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBackHandler } from '@/app/useBackHandler';
import { BreakSheet } from '@/features/focus/BreakSheet';
import { CustomDurationSheet } from '@/features/focus/CustomDurationSheet';
import { ExtensionInfoSheet } from '@/features/focus/ExtensionInfoSheet';
import { FinishSheet } from '@/features/focus/FinishSheet';
import { LabelSheet } from '@/features/focus/LabelSheet';
import { ConfirmSheet } from '@/features/settings/ConfirmSheet';
import { HardStopSheet } from '@/features/settings/HardStopSheet';
import { ImportSheet } from '@/features/settings/ImportSheet';
import { useSheetStore } from '@/store/sheetStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export function SheetHost() {
  const { t } = useTheme();
  const sheet = useSheetStore((state) => state.sheet);
  const closing = useSheetStore((state) => state.closing);
  const close = useSheetStore((state) => state.close);
  const finishClose = useSheetStore((state) => state.finishClose);

  const handleBack = useCallback(() => {
    close();
    return true;
  }, [close]);
  useBackHandler(sheet !== null && !closing, handleBack);

  if (sheet === null) return null;

  let title: string | undefined;
  let centered = false;
  let headerIcon = null;
  let content;

  switch (sheet.id) {
    case 'customDuration':
      title = 'Custom duration';
      content = (
        <CustomDurationSheet
          key={sheet.nonce}
          value={sheet.props.value}
          onSet={(minutes) => {
            sheet.props.onSet(minutes);
            close();
          }}
          onSetStart={(minutes) => {
            sheet.props.onSetStart(minutes);
            close();
          }}
        />
      );
      break;
    case 'extensionInfo':
      title = 'Surprise Extension';
      headerIcon = (
        <View
          className="h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: t.accentSoft }}>
          <Icon name="star" size={20} color={t.accentSecondary} />
        </View>
      );
      content = <ExtensionInfoSheet onClose={close} />;
      break;
    case 'break':
      title = 'Take a break';
      content = (
        <BreakSheet
          key={sheet.nonce}
          onSelect={(minutes) => {
            sheet.props.onSelect(minutes);
            close();
          }}
        />
      );
      break;
    case 'finish':
      centered = true;
      content = (
        <FinishSheet
          key={sheet.nonce}
          onClose={close}
          onConfirm={() => {
            sheet.props.onConfirm();
            close();
          }}
        />
      );
      break;
    case 'label':
      title = 'Session label';
      content = (
        <LabelSheet
          key={sheet.nonce}
          value={sheet.props.value}
          onSave={(label) => {
            sheet.props.onSave(label);
            close();
          }}
        />
      );
      break;
    case 'hardStop':
      title = 'Hard stop';
      content = (
        <HardStopSheet
          key={sheet.nonce}
          hardStop={sheet.props.hardStop}
          onApply={(hardStop) => {
            sheet.props.onApply(hardStop);
            close();
          }}
        />
      );
      break;
    case 'confirm':
      title = sheet.props.title;
      content = (
        <ConfirmSheet
          key={sheet.nonce}
          message={sheet.props.message}
          confirmLabel={sheet.props.confirmLabel}
          destructive={sheet.props.destructive}
          onClose={close}
          onConfirm={() => {
            sheet.props.onConfirm();
            close();
          }}
        />
      );
      break;
    case 'import':
      title = 'Import data';
      content = (
        <ImportSheet
          key={sheet.nonce}
          summary={sheet.props.summary}
          droppedBlocks={sheet.props.droppedBlocks}
          onClose={close}
          onMerge={() => {
            sheet.props.onMerge();
            close();
          }}
          onReplace={() => {
            sheet.props.onReplace();
            close();
          }}
        />
      );
      break;
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Sheet
        visible={!closing}
        onClose={close}
        onClosed={finishClose}
        nonce={sheet.nonce}
        title={title}
        centered={centered}
        headerIcon={headerIcon}>
        {content}
      </Sheet>
    </View>
  );
}

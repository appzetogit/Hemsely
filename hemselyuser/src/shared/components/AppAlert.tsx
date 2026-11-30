import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useThemeColors } from '../../theme/useStyles';

type AlertButton = {
  text?: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
};
type AlertData = { title: string; message?: string; buttons: AlertButton[] };

let push: ((a: AlertData) => void) | null = null;

/** Drop-in replacement for Alert.alert with app-styled UI. Needs <AlertHost /> mounted once. */
export const AppAlert = {
  alert(title: string, message?: string, buttons?: AlertButton[], _options?: unknown) {
    if (!push) return Alert.alert(title, message, buttons);
    push({ title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] });
  },
};

export const AlertHost: React.FC = () => {
  const c = useThemeColors();
  const [queue, setQueue] = useState<AlertData[]>([]);

  useEffect(() => {
    push = (a) => setQueue((q) => [...q, a]);
    return () => {
      push = null;
    };
  }, []);

  const current = queue[0];
  const close = () => setQueue((q) => q.slice(1));
  const press = (b?: AlertButton) => {
    close();
    b?.onPress?.();
  };
  const cancelBtn = current?.buttons.find((b) => b.style === 'cancel');
  const dismiss = () => (cancelBtn || current?.buttons.length === 1 ? press(cancelBtn) : undefined);

  // Cancel goes last when buttons are stacked vertically (like native).
  const buttons = current ? [...current.buttons] : [];
  const stacked = buttons.length > 2;
  if (stacked && cancelBtn) buttons.push(...buttons.splice(buttons.indexOf(cancelBtn), 1));

  return (
    <Modal visible={!!current} transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <Pressable style={styles.overlay} onPress={dismiss}>
        <Pressable style={[styles.card, { backgroundColor: c.white, borderColor: c.border }]}>
          <Text style={[styles.title, { color: c.text }]}>{current?.title}</Text>
          {!!current?.message && (
            <Text style={[styles.message, { color: c.textSecondary }]}>{current.message}</Text>
          )}
          <View style={[styles.actions, stacked ? styles.stacked : styles.row]}>
            {buttons.map((b, i) => {
              const isCancel = b.style === 'cancel';
              const bg = isCancel ? c.surface : b.style === 'destructive' ? c.error : c.primary;
              return (
                <TouchableOpacity
                  key={`${b.text}-${i}`}
                  activeOpacity={0.85}
                  onPress={() => press(b)}
                  style={[
                    styles.btn,
                    !stacked && styles.flex,
                    { backgroundColor: bg, borderColor: isCancel ? c.border : bg },
                  ]}
                >
                  <Text style={[styles.btnText, { color: isCancel ? c.text : '#FFFFFF' }]} numberOfLines={1}>
                    {b.text || 'OK'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 18,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  message: { fontSize: 14.5, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  actions: { marginTop: 22, gap: 10 },
  row: { flexDirection: 'row' },
  stacked: { flexDirection: 'column' },
  flex: { flex: 1 },
  btn: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  btnText: { fontSize: 15, fontWeight: '600' },
});

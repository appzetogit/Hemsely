import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

export type Option = { value: string; label: string };

interface Props {
  visible: boolean;
  title: string;
  options: Option[];
  selected: string[];
  multi?: boolean;
  onClose: () => void;
  onDone: (values: string[]) => void;
}

export const OptionPickerModal: React.FC<Props> = ({
  visible,
  title,
  options,
  selected,
  multi,
  onClose,
  onDone,
}) => {
  const [picked, setPicked] = useState<string[]>(selected);

  useEffect(() => {
    if (visible) setPicked(selected);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (v: string) => {
    if (!multi) {
      setPicked([v]);
      return onDone([v]); // single-select saves on tap; parent decides what opens next
    }
    const next = picked.includes(v) ? picked.filter((x) => x !== v) : [...picked, v];
    setPicked(next);
    onDone(next); // multi-select also saves on every tap
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={{ width: 50 }} />
          <Text style={styles.title}>{title}</Text>
          <View style={{ width: 50 }} />
        </View>
        {multi && <Text style={styles.hint}>Select all that apply</Text>}

        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {options.map((o) => {
            const on = picked.includes(o.value);
            return (
              <TouchableOpacity
                key={o.value}
                activeOpacity={0.8}
                style={[styles.row, on && styles.rowOn]}
                onPress={() => toggle(o.value)}
              >
                <Text style={[styles.rowText, on && styles.rowTextOn]}>{o.label}</Text>
                <View style={[multi ? styles.box : styles.radio, on && styles.markOn]}>
                  {on && <Text style={styles.tick}>✓</Text>}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FCFCFD' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  cancel: { fontSize: 16, color: '#64748B' },
  hint: { paddingHorizontal: 20, color: '#64748B', fontSize: 13, marginBottom: 4 },
  list: { padding: 20, gap: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  rowOn: { borderColor: '#DCCBF5', backgroundColor: '#F3EEFB' },
  rowText: { fontSize: 16, color: '#334155' },
  rowTextOn: { color: colors.primary, fontWeight: '600' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  tick: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});

import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

const ITEM_H = 60;
const VISIBLE = 5; // must be odd so one row sits in the center
// 3'0" .. 8'0" as total inches
const HEIGHTS = Array.from({ length: 8 * 12 - 3 * 12 + 1 }, (_, i) => 36 + i);
export const inchesLabel = (inches: number) => `${Math.floor(inches / 12)}'${inches % 12}`;
// Stored as { value: decimal feet, unit: 'ft' } (or cm) -> total inches
export const heightToInches = (h?: { value?: number | null; unit?: string } | null) =>
  h?.value ? Math.round(h.unit === 'cm' ? h.value / 2.54 : h.value * 12) : null;
export const formatHeight = (h?: { value?: number | null; unit?: string } | null) => {
  const inches = heightToInches(h);
  return inches ? inchesLabel(inches) : null;
};

interface Props {
  visible: boolean;
  inches: number | null;
  onClose: () => void;
  onSelect: (inches: number) => void;
}

export const HeightPickerModal: React.FC<Props> = ({ visible, inches, onClose, onSelect }) => {
  const startIndex = Math.max(0, HEIGHTS.indexOf(inches ?? 68)); // default 5'8"
  const [index, setIndex] = useState(startIndex);
  const listRef = useRef<FlatList<number>>(null);

  useEffect(() => {
    if (visible) setIndex(startIndex);
  }, [visible, startIndex]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
    const clamped = Math.min(HEIGHTS.length - 1, Math.max(0, i));
    if (clamped !== index) setIndex(clamped);
  };

  // Auto-save once the wheel settles (no Done button)
  const commit = (y: number) => {
    const i = Math.min(HEIGHTS.length - 1, Math.max(0, Math.round(y / ITEM_H)));
    if (HEIGHTS[i] !== inches) onSelect(HEIGHTS[i]);
  };

  const pad = ITEM_H * Math.floor(VISIBLE / 2);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={{ width: 50 }} />
          <Text style={styles.title}>Height</Text>
          <View style={{ width: 50 }} />
        </View>

        <View style={styles.center}>
          <View style={{ height: ITEM_H * VISIBLE, width: '100%' }}>
            <View pointerEvents="none" style={[styles.highlight, { top: pad, height: ITEM_H }]} />
            <FlatList
              ref={listRef}
              data={HEIGHTS}
              keyExtractor={(h) => String(h)}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_H}
              decelerationRate="fast"
              initialScrollIndex={startIndex}
              getItemLayout={(_, i) => ({ length: ITEM_H, offset: ITEM_H * i, index: i })}
              contentContainerStyle={{ paddingVertical: pad }}
              onScroll={onScroll}
              onMomentumScrollEnd={(e) => commit(e.nativeEvent.contentOffset.y)}
              scrollEventThrottle={16}
              renderItem={({ item, index: i }) => {
                const d = Math.abs(i - index);
                return (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles.item}
                    onPress={() => {
                      listRef.current?.scrollToOffset({ offset: i * ITEM_H, animated: true });
                      commit(i * ITEM_H);
                    }}
                  >
                    <Text
                      style={[
                        styles.itemText,
                        d === 0 && styles.itemTextSelected,
                        { opacity: d === 0 ? 1 : d === 1 ? 0.5 : 0.15 },
                      ]}
                    >
                      {inchesLabel(item)}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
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
  center: { flex: 1, justifyContent: 'center' },
  highlight: {
    position: 'absolute',
    left: '16%',
    right: '16%',
    borderRadius: 30,
    borderWidth: 1,
    borderColor: '#DCCBF5',
    backgroundColor: '#F3EEFB',
  },
  item: { height: ITEM_H, justifyContent: 'center', alignItems: 'center' },
  itemText: { fontSize: 30, color: colors.primary },
  itemTextSelected: { fontSize: 36, fontWeight: '500' },
});

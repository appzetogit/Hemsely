import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { BackButton } from '../../components/BackButton';

interface UnitToggleProps {
  label: string;
  option1: string;
  option2: string;
  current: string;
  onChange: (val: string) => void;
}

const UnitToggle: React.FC<UnitToggleProps> = ({
  label,
  option1,
  option2,
  current,
  onChange,
}) => {
  const isOption1 = current === option1;

  return (
    <View style={styles.toggleCard}>
      <Text style={styles.toggleLabel}>{label}</Text>

      <TouchableOpacity
        style={styles.pillTrack}
        activeOpacity={0.8}
        onPress={() => onChange(isOption1 ? option2 : option1)}
      >
        <View
          style={[
            styles.pillThumb,
            isOption1 ? styles.pillThumbLeft : styles.pillThumbRight,
          ]}
        >
          <Text style={styles.thumbText}>{current}</Text>
        </View>

        <Text style={[styles.inactiveOptionText, isOption1 && { opacity: 0 }]}>
          {option1}
        </Text>
        <Text style={[styles.inactiveOptionText, !isOption1 && { opacity: 0 }]}>
          {option2}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export const MeasurementUnitsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [distanceUnit, setDistanceUnit] = useState<'MI' | 'KM'>('KM');
  const [heightUnit, setHeightUnit] = useState<'FT' | 'CM'>('FT');

  const handleDone = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Settings');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton variant="header" fallbackRoute="Settings" />
        <Text style={styles.pageTitle}>Unit of measurement</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.content}>
        <UnitToggle
          label="Distance"
          option1="MI"
          option2="KM"
          current={distanceUnit}
          onChange={(val) => setDistanceUnit(val as 'MI' | 'KM')}
        />
        <UnitToggle
          label="Height"
          option1="FT"
          option2="CM"
          current={heightUnit}
          onChange={(val) => setHeightUnit(val as 'FT' | 'CM')}
        />
      </View>

      {/* Floating Done Button */}
      <TouchableOpacity
        style={styles.floatingDoneBtn}
        activeOpacity={0.85}
        onPress={handleDone}
      >
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Path
            d="M9 18L15 12L9 6"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FCFCFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FCFCFC',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
  },
  content: {
    padding: 20,
    gap: 16,
  },
  toggleCard: {
    width: '100%',
    height: 62,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000000',
  },
  pillTrack: {
    width: 76,
    height: 38,
    backgroundColor: '#E9E9E9',
    borderRadius: 19,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    position: 'relative',
  },
  pillThumb: {
    position: 'absolute',
    width: 36,
    height: 32,
    backgroundColor: '#6F3BCE',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  pillThumbLeft: {
    left: 3,
  },
  pillThumbRight: {
    right: 3,
  },
  thumbText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  inactiveOptionText: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '600',
  },
  floatingDoneBtn: {
    position: 'absolute',
    right: 25,
    bottom: 40,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#6F3BCE',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6F3BCE',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
});

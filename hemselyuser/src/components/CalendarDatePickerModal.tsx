import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface CalendarDatePickerModalProps {
  visible: boolean;
  value?: string; // YYYY-MM-DD
  onClose: () => void;
  onSelect: (dateString: string) => void;
  minAge?: number;
  maxAge?: number;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const CalendarDatePickerModal: React.FC<CalendarDatePickerModalProps> = ({
  visible,
  value,
  onClose,
  onSelect,
  minAge = 18,
  maxAge = 100,
}) => {
  const today = useMemo(() => new Date(), []);
  const maxYear = today.getFullYear() - minAge;
  const minYear = today.getFullYear() - maxAge;

  const maxAllowedDate = useMemo(
    () => new Date(today.getFullYear() - minAge, today.getMonth(), today.getDate()),
    [today, minAge]
  );
  const minAllowedDate = useMemo(
    () => new Date(today.getFullYear() - maxAge, today.getMonth(), today.getDate()),
    [today, maxAge]
  );

  // Parse initial date
  const parseInitialDate = () => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const parts = value.split('-');
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      return { year: y, month: m, day: d };
    }
    // Default to ~22 years ago
    const defaultYear = Math.max(minYear, today.getFullYear() - 22);
    return { year: defaultYear, month: 0, day: 1 };
  };

  const [viewMode, setViewMode] = useState<'calendar' | 'year' | 'month'>('calendar');
  const [viewYear, setViewYear] = useState<number>(() => parseInitialDate().year);
  const [viewMonth, setViewMonth] = useState<number>(() => parseInitialDate().month);
  const [selectedYear, setSelectedYear] = useState<number | null>(() =>
    value ? parseInitialDate().year : null
  );
  const [selectedMonth, setSelectedMonth] = useState<number | null>(() =>
    value ? parseInitialDate().month : null
  );
  const [selectedDay, setSelectedDay] = useState<number | null>(() =>
    value ? parseInitialDate().day : null
  );

  useEffect(() => {
    if (visible) {
      const parsed = parseInitialDate();
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
      if (value) {
        setSelectedYear(parsed.year);
        setSelectedMonth(parsed.month);
        setSelectedDay(parsed.day);
      }
      setViewMode('calendar');
    }
  }, [visible, value]);

  // Year list array from maxYear down to minYear
  const yearList = useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y--) {
      list.push(y);
    }
    return list;
  }, [maxYear, minYear]);

  // Calendar calculations
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();

  // Navigation handlers
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      if (viewYear > minYear) {
        setViewYear((prev) => prev - 1);
        setViewMonth(11);
      }
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      if (viewYear < maxYear) {
        setViewYear((prev) => prev + 1);
        setViewMonth(0);
      }
    } else {
      // Check if next month exceeds maxAllowedDate
      const nextMonthDate = new Date(viewYear, viewMonth + 1, 1);
      if (nextMonthDate <= maxAllowedDate) {
        setViewMonth((prev) => prev + 1);
      }
    }
  };

  const handleSelectDay = (day: number) => {
    const date = new Date(viewYear, viewMonth, day);
    if (date > maxAllowedDate || date < minAllowedDate) {
      return;
    }
    setSelectedYear(viewYear);
    setSelectedMonth(viewMonth);
    setSelectedDay(day);
  };

  const handleConfirm = () => {
    if (selectedYear !== null && selectedMonth !== null && selectedDay !== null) {
      const formattedMonth = String(selectedMonth + 1).padStart(2, '0');
      const formattedDay = String(selectedDay).padStart(2, '0');
      const formatted = `${selectedYear}-${formattedMonth}-${formattedDay}`;
      onSelect(formatted);
      onClose();
    }
  };

  // Calculate age if a day is selected
  const calculatedAge = useMemo(() => {
    if (selectedYear === null || selectedMonth === null || selectedDay === null) {
      return null;
    }
    const birthDate = new Date(selectedYear, selectedMonth, selectedDay);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }, [selectedYear, selectedMonth, selectedDay, today]);

  const canGoPrev = viewYear > minYear || viewMonth > 0;
  const canGoNext =
    viewYear < maxYear ||
    (viewYear === maxYear && viewMonth < maxAllowedDate.getMonth());

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalContent}>
              {/* Top Title Bar */}
              <View style={styles.headerBar}>
                <Text style={styles.modalHeading}>Select Date of Birth</Text>
                <Text style={styles.modalSubheading}>
                  You must be at least 18 years old
                </Text>
              </View>

              {/* View Mode: CALENDAR */}
              {viewMode === 'calendar' && (
                <>
                  {/* Month & Year Navigation Row */}
                  <View style={styles.navRow}>
                    <TouchableOpacity
                      onPress={handlePrevMonth}
                      disabled={!canGoPrev}
                      style={[styles.navArrow, !canGoPrev && styles.navArrowDisabled]}
                      activeOpacity={0.7}
                    >
                      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M15 18L9 12L15 6"
                          stroke={canGoPrev ? '#111827' : '#D1D5DB'}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </TouchableOpacity>

                    {/* Month & Year Selector Buttons */}
                    <View style={styles.selectorPillsContainer}>
                      <TouchableOpacity
                        style={styles.selectorPill}
                        onPress={() => setViewMode('month')}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.selectorPillText}>
                          {MONTH_NAMES[viewMonth]}
                        </Text>
                        <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M6 9L12 15L18 9"
                            stroke="#6E36E4"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.selectorPill}
                        onPress={() => setViewMode('year')}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.selectorPillText}>{viewYear}</Text>
                        <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M6 9L12 15L18 9"
                            stroke="#6E36E4"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      onPress={handleNextMonth}
                      disabled={!canGoNext}
                      style={[styles.navArrow, !canGoNext && styles.navArrowDisabled]}
                      activeOpacity={0.7}
                    >
                      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M9 18L15 12L9 6"
                          stroke={canGoNext ? '#111827' : '#D1D5DB'}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </TouchableOpacity>
                  </View>

                  {/* Weekday Names Header */}
                  <View style={styles.weekdayRow}>
                    {WEEKDAYS.map((wd) => (
                      <View key={wd} style={styles.weekdayCell}>
                        <Text style={styles.weekdayText}>{wd}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Days Grid */}
                  <View style={styles.daysGrid}>
                    {/* Empty slots before day 1 */}
                    {Array.from({ length: firstDayOfWeek }).map((_, index) => (
                      <View key={`empty-${index}`} style={styles.dayCell} />
                    ))}

                    {/* Day numbers */}
                    {Array.from({ length: daysInMonth }).map((_, index) => {
                      const day = index + 1;
                      const date = new Date(viewYear, viewMonth, day);
                      const isDisabled =
                        date > maxAllowedDate || date < minAllowedDate;
                      const isSelected =
                        selectedYear === viewYear &&
                        selectedMonth === viewMonth &&
                        selectedDay === day;

                      return (
                        <TouchableOpacity
                          key={`day-${day}`}
                          style={[
                            styles.dayCell,
                            isSelected && styles.dayCellSelected,
                          ]}
                          disabled={isDisabled}
                          onPress={() => handleSelectDay(day)}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.dayText,
                              isDisabled && styles.dayTextDisabled,
                              isSelected && styles.dayTextSelected,
                            ]}
                          >
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}

              {/* View Mode: YEAR SELECTOR */}
              {viewMode === 'year' && (
                <View style={styles.selectorViewContainer}>
                  <View style={styles.selectorHeader}>
                    <Text style={styles.selectorTitle}>Select Birth Year</Text>
                    <TouchableOpacity
                      onPress={() => setViewMode('calendar')}
                      style={styles.selectorBackBtn}
                    >
                      <Text style={styles.selectorBackText}>Done</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    style={styles.yearScrollView}
                    showsVerticalScrollIndicator={true}
                    contentContainerStyle={styles.yearGrid}
                  >
                    {yearList.map((y) => {
                      const isCurrentView = viewYear === y;
                      return (
                        <TouchableOpacity
                          key={y}
                          style={[
                            styles.yearGridItem,
                            isCurrentView && styles.yearGridItemSelected,
                          ]}
                          onPress={() => {
                            setViewYear(y);
                            setViewMode('calendar');
                          }}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.yearGridItemText,
                              isCurrentView && styles.yearGridItemTextSelected,
                            ]}
                          >
                            {y}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* View Mode: MONTH SELECTOR */}
              {viewMode === 'month' && (
                <View style={styles.selectorViewContainer}>
                  <View style={styles.selectorHeader}>
                    <Text style={styles.selectorTitle}>Select Birth Month</Text>
                    <TouchableOpacity
                      onPress={() => setViewMode('calendar')}
                      style={styles.selectorBackBtn}
                    >
                      <Text style={styles.selectorBackText}>Done</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.monthGrid}>
                    {MONTH_NAMES_SHORT.map((mName, idx) => {
                      const isCurrentView = viewMonth === idx;
                      // Check if month in viewYear exceeds maxAllowedDate
                      const monthStart = new Date(viewYear, idx, 1);
                      const isFutureMonth =
                        viewYear === maxYear &&
                        monthStart > maxAllowedDate;

                      return (
                        <TouchableOpacity
                          key={mName}
                          disabled={isFutureMonth}
                          style={[
                            styles.monthGridItem,
                            isCurrentView && styles.monthGridItemSelected,
                            isFutureMonth && styles.monthGridItemDisabled,
                          ]}
                          onPress={() => {
                            setViewMonth(idx);
                            setViewMode('calendar');
                          }}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.monthGridItemText,
                              isCurrentView && styles.monthGridItemTextSelected,
                              isFutureMonth && styles.monthGridItemTextDisabled,
                            ]}
                          >
                            {mName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Selected Date Summary & Age Badge */}
              <View style={styles.summaryContainer}>
                {selectedYear !== null &&
                selectedMonth !== null &&
                selectedDay !== null ? (
                  <View style={styles.summaryBadge}>
                    <Text style={styles.summaryDateText}>
                      {MONTH_NAMES_SHORT[selectedMonth]} {selectedDay}, {selectedYear}
                    </Text>
                    {calculatedAge !== null && (
                      <View style={styles.agePill}>
                        <Text style={styles.agePillText}>{calculatedAge} yrs</Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <Text style={styles.noSelectionText}>
                    Please tap a date to select
                  </Text>
                )}
              </View>

              {/* Action Buttons */}
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={onClose}
                  activeOpacity={0.8}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.confirmBtn,
                    (!selectedDay || calculatedAge === null || calculatedAge < minAge) &&
                      styles.confirmBtnDisabled,
                  ]}
                  disabled={
                    !selectedDay || calculatedAge === null || calculatedAge < minAge
                  }
                  onPress={handleConfirm}
                  activeOpacity={0.85}
                >
                  <Text style={styles.confirmBtnText}>Confirm Date</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContent: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 20,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  headerBar: {
    alignItems: 'center',
    marginBottom: 14,
  },
  modalHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.2,
  },
  modalSubheading: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
    fontWeight: '500',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  navArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navArrowDisabled: {
    opacity: 0.35,
  },
  selectorPillsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  selectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E9D5FF',
    gap: 4,
  },
  selectorPillText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6E36E4',
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginBottom: 6,
  },
  weekdayCell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 1,
  },
  dayCellSelected: {
    backgroundColor: '#6E36E4',
    borderRadius: 19,
  },
  dayText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  dayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  dayTextDisabled: {
    color: '#D1D5DB',
  },
  selectorViewContainer: {
    height: 250,
  },
  selectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginBottom: 8,
  },
  selectorTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  selectorBackBtn: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    backgroundColor: '#6E36E4',
    borderRadius: 12,
  },
  selectorBackText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  yearScrollView: {
    flex: 1,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  yearGridItem: {
    width: '22%',
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearGridItemSelected: {
    backgroundColor: '#6E36E4',
  },
  yearGridItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  yearGridItemTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    paddingVertical: 10,
  },
  monthGridItem: {
    width: '30%',
    height: 48,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthGridItemSelected: {
    backgroundColor: '#6E36E4',
  },
  monthGridItemDisabled: {
    opacity: 0.3,
  },
  monthGridItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  monthGridItemTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  monthGridItemTextDisabled: {
    color: '#9CA3AF',
  },
  summaryContainer: {
    marginTop: 14,
    marginBottom: 16,
    alignItems: 'center',
    minHeight: 28,
    justifyContent: 'center',
  },
  summaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E9D5FF',
  },
  summaryDateText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6E36E4',
  },
  agePill: {
    backgroundColor: '#6E36E4',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  agePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  noSelectionText: {
    fontSize: 12,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4B5563',
  },
  confirmBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#6E36E4',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6E36E4',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  confirmBtnDisabled: {
    opacity: 0.45,
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});


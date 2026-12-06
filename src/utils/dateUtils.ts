import {
  addMonths,
  addYears,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
  startOfDay,
} from 'date-fns';
import type {
  CalibrationFrequencyUnit,
  CalibrationRecord,
  Instrument,
  MeasurementParameter,
  UrgencyInfo,
} from '../types/instrument';

/**
 * Returns today's local date formatted as ISO YYYY-MM-DD.
 */
export function getTodayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

/**
 * Formats an ISO date string into unambiguous shop-floor format: DD-MMM-YYYY (e.g., 06-Dec-2026).
 */
export function formatDisplayDate(isoDate: string | undefined | null): string {
  if (!isoDate) return '—';
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return '—';
  return format(parsed, 'dd-MMM-yyyy');
}

/**
 * Auto-calculates nextDueCalibrationDate from lastCalibrationDate + frequency (Months or Years).
 */
export function calculateNextDueDate(
  lastCalibrationDate: string,
  frequencyValue: number,
  frequencyUnit: CalibrationFrequencyUnit
): string {
  if (!lastCalibrationDate || !Number.isFinite(frequencyValue) || frequencyValue < 1) {
    return '';
  }
  const parsed = parseISO(lastCalibrationDate);
  if (!isValid(parsed)) return '';

  const wholeValue = Math.floor(frequencyValue);
  const nextDate =
    frequencyUnit === 'Years'
      ? addYears(parsed, wholeValue)
      : addMonths(parsed, wholeValue);

  return format(nextDate, 'yyyy-MM-dd');
}

/**
 * Returns the latest calibration record for an instrument (newest by date, preserving prepend order for same-day entries).
 */
export function getLatestCalibrationRecord(
  history: CalibrationRecord[]
): CalibrationRecord | undefined {
  if (!history || history.length === 0) return undefined;
  return history[0];
}

/**
 * Computes urgency status from a target nextDueCalibrationDate relative to referenceDate (default: today).
 */
export function getDateUrgency(
  nextDueCalibrationDate: string,
  referenceDate: Date = new Date()
): UrgencyInfo {
  const today = startOfDay(referenceDate);
  const parsedDue = parseISO(nextDueCalibrationDate);

  if (!nextDueCalibrationDate || !isValid(parsedDue)) {
    return {
      status: 'overdue',
      daysDelta: -1,
      label: 'Invalid Date',
      shortLabel: 'Invalid',
      isActionRequired: true,
      sortRank: 1,
    };
  }

  const dueStart = startOfDay(parsedDue);
  const daysDelta = differenceInCalendarDays(dueStart, today);

  if (daysDelta < 0) {
    const overdueDays = Math.abs(daysDelta);
    return {
      status: 'overdue',
      daysDelta,
      label: `${overdueDays} ${overdueDays === 1 ? 'day' : 'days'} overdue`,
      shortLabel: `${overdueDays}d overdue`,
      isActionRequired: true,
      sortRank: 1,
    };
  }

  if (daysDelta === 0) {
    return {
      status: 'due_today',
      daysDelta: 0,
      label: 'Due Today',
      shortLabel: 'Due Today',
      isActionRequired: true,
      sortRank: 2,
    };
  }

  if (daysDelta <= 7) {
    return {
      status: 'due_this_week',
      daysDelta,
      label: `In ${daysDelta} ${daysDelta === 1 ? 'day' : 'days'}`,
      shortLabel: `In ${daysDelta}d`,
      isActionRequired: true,
      sortRank: 3,
    };
  }

  return {
    status: 'valid',
    daysDelta,
    label: 'Valid / Active',
    shortLabel: `${daysDelta}d left`,
    isActionRequired: false,
    sortRank: 4,
  };
}

/**
 * Computes live operational status for an instrument.
 * If the latest calibration record is "Fail / Out of Service", the instrument stays flagged
 * as Out of Service until a subsequent passing calibration is logged.
 */
export function getInstrumentUrgency(
  instrument: Pick<Instrument, 'nextDueCalibrationDate' | 'calibrationHistory'>,
  referenceDate: Date = new Date()
): UrgencyInfo {
  const dateUrgency = getDateUrgency(instrument.nextDueCalibrationDate, referenceDate);
  const latestRecord = getLatestCalibrationRecord(instrument.calibrationHistory);

  if (latestRecord && latestRecord.status === 'Fail / Out of Service') {
    return {
      status: 'out_of_service',
      daysDelta: dateUrgency.daysDelta,
      label: 'Out of Service',
      shortLabel: 'Out of Service',
      isActionRequired: true,
      sortRank: 0,
    };
  }

  return dateUrgency;
}

/**
 * Formats measurement parameter and unit cleanly for tables and printouts.
 */
export function formatMeasurementParameter(param: MeasurementParameter): string {
  const unitLabel =
    param.unit === 'Custom' ? (param.customUnit?.trim() || '') : param.unit;
  if (!param.rangeOrSpec.trim()) return unitLabel || '—';
  return unitLabel ? `${param.rangeOrSpec.trim()} ${unitLabel}` : param.rangeOrSpec.trim();
}

/**
 * Formats calibration frequency (e.g., "6 Months", "1 Year").
 */
export function formatFrequency(
  value: number,
  unit: CalibrationFrequencyUnit
): string {
  const singular = unit === 'Years' ? 'Year' : 'Month';
  return `${value} ${value === 1 ? singular : unit}`;
}

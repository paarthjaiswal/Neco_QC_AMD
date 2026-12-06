export type InstrumentCategory =
  | 'Gauges'
  | 'Instruments'
  | 'Hydraulic Pressure Gauge'
  | 'R & R';

export const INSTRUMENT_CATEGORIES: readonly InstrumentCategory[] = [
  'Gauges',
  'Instruments',
  'Hydraulic Pressure Gauge',
  'R & R',
] as const;

export const DEFAULT_SUB_CATEGORIES: Record<InstrumentCategory, string[]> = {
  Gauges: [
    'Plug Gauge',
    'Ring Gauge',
    'Thread Gauge',
    'Snap Gauge',
    'Pin Gauge',
    'Feeler Gauge',
    'Radius Gauge',
    'Bore Gauge',
  ],
  Instruments: [
    'Vernier Caliper',
    'Outside Micrometer',
    'Inside Micrometer',
    'Dial Indicator',
    'Height Gauge',
    'Depth Gauge',
    'Surface Roughness Tester',
    'Weighing Scale',
  ],
  'Hydraulic Pressure Gauge': [
    'Analog Bourdon Pressure Gauge',
    'Digital Pressure Gauge',
    'Differential Pressure Gauge',
    'Vacuum Pressure Gauge',
    'High-Pressure Manifold Gauge',
  ],
  'R & R': [
    'Variable Gage R&R Kit',
    'Attribute R&R Master Set',
    'Fixture Repeatability Rig',
    'Master Calibration Block',
    'CMM Reference Artifact',
  ],
};

export type MeasurementUnit =
  | 'mm'
  | 'cm'
  | 'm'
  | 'µm'
  | 'kg'
  | 'g'
  | 'bar'
  | 'psi'
  | 'kg/cm²'
  | 'N·m'
  | '°C'
  | 'Custom';

export const MEASUREMENT_UNITS: readonly MeasurementUnit[] = [
  'mm',
  'cm',
  'm',
  'µm',
  'kg',
  'g',
  'bar',
  'psi',
  'kg/cm²',
  'N·m',
  '°C',
  'Custom',
] as const;

export type CalibrationFrequencyUnit = 'Months' | 'Years';

export type CalibrationLogStatus =
  | 'Pass'
  | 'Adjusted & Pass'
  | 'Fail / Out of Service';

export const CALIBRATION_LOG_STATUSES: readonly CalibrationLogStatus[] = [
  'Pass',
  'Adjusted & Pass',
  'Fail / Out of Service',
] as const;

export interface CalibrationRecord {
  id: string;
  date: string; // ISO YYYY-MM-DD
  status: CalibrationLogStatus;
  calibratedBy: string;
  remarks: string;
}

export interface MeasurementParameter {
  rangeOrSpec: string;
  unit: MeasurementUnit;
  customUnit?: string;
}

export interface Instrument {
  id: string;
  instrumentId: string;
  category: InstrumentCategory;
  subCategory: string;
  itemOrMachine: string;
  measurementParameter: MeasurementParameter;
  issuedDate: string; // ISO YYYY-MM-DD
  calibrationFrequencyValue: number;
  calibrationFrequencyUnit: CalibrationFrequencyUnit;
  lastCalibrationDate: string; // ISO YYYY-MM-DD
  nextDueCalibrationDate: string; // Auto-calculated ISO YYYY-MM-DD
  calibrationHistory: CalibrationRecord[];
}

export interface InstrumentInput {
  instrumentId: string;
  category: InstrumentCategory;
  subCategory: string;
  itemOrMachine: string;
  measurementParameter: MeasurementParameter;
  issuedDate: string;
  calibrationFrequencyValue: number;
  calibrationFrequencyUnit: CalibrationFrequencyUnit;
  lastCalibrationDate: string;
}

export type SubCategoryMap = Record<InstrumentCategory, string[]>;

export type UrgencyStatus =
  | 'out_of_service'
  | 'overdue'
  | 'due_today'
  | 'due_this_week'
  | 'valid';

export interface UrgencyInfo {
  status: UrgencyStatus;
  daysDelta: number;
  label: string;
  shortLabel: string;
  isActionRequired: boolean;
  sortRank: number;
}

export type DashboardUrgencyTab =
  | 'all_due'
  | 'overdue'
  | 'due_today'
  | 'due_this_week';

export type AppRoute = 'dashboard' | 'register' | 'registry';

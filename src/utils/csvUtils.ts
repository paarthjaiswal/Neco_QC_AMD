import { format, isValid, parse, parseISO } from 'date-fns';
import {
  INSTRUMENT_CATEGORIES,
  MEASUREMENT_UNITS,
  type CalibrationFrequencyUnit,
  type Instrument,
  type InstrumentCategory,
  type InstrumentInput,
  type MeasurementUnit,
} from '../types/instrument';
import {
  formatDisplayDate,
  formatMeasurementParameter,
  getInstrumentUrgency,
  getTodayIso,
} from './dateUtils';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportInstrumentsToCsv(
  instruments: Instrument[],
  filenamePrefix = 'calibtrack-qc-registry'
): void {
  const headers = [
    'Instrument ID',
    'Category',
    'Sub-Category',
    'Item / Machine',
    'Range / Spec',
    'Unit',
    'Measurement Spec',
    'Issued Date',
    'Frequency Value',
    'Frequency Unit',
    'Last Calibration Date',
    'Next Due Date',
    'Current Status',
    'History Entries',
  ];

  const rows = instruments.map((inst) => {
    const urgency = getInstrumentUrgency(inst);
    const unitText =
      inst.measurementParameter.unit === 'Custom'
        ? inst.measurementParameter.customUnit || 'Custom'
        : inst.measurementParameter.unit;

    return [
      inst.instrumentId,
      inst.category,
      inst.subCategory,
      inst.itemOrMachine,
      inst.measurementParameter.rangeOrSpec,
      unitText,
      formatMeasurementParameter(inst.measurementParameter),
      formatDisplayDate(inst.issuedDate),
      inst.calibrationFrequencyValue,
      inst.calibrationFrequencyUnit,
      formatDisplayDate(inst.lastCalibrationDate),
      formatDisplayDate(inst.nextDueCalibrationDate),
      urgency.label,
      inst.calibrationHistory.length,
    ].map(escapeCsvCell);
  });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join(
    '\r\n'
  );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}-${getTodayIso()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadSampleCsvTemplate(): void {
  const headers = [
    'Instrument ID',
    'Category',
    'Sub-Category',
    'Item / Machine',
    'Range / Spec',
    'Unit',
    'Issued Date',
    'Frequency Value',
    'Frequency Unit',
    'Last Calibration Date',
  ];

  const today = getTodayIso();
  const sampleRows = [
    [
      'G-PLG-501',
      'Gauges',
      'Plug Gauge',
      'CNC Lathe #04 - Crankshaft',
      '25.00 H7',
      'mm',
      '2025-01-15',
      '6',
      'Months',
      today,
    ],
    [
      'HPG-502',
      'Hydraulic Pressure Gauge',
      'Analog Bourdon Pressure Gauge',
      'Hydraulic Press #2 - Stamping Line',
      '0-400',
      'bar',
      '2024-06-01',
      '1',
      'Years',
      today,
    ],
    [
      'INS-VC-503',
      'Instruments',
      'Vernier Caliper',
      'CNC VMC #02 - Cylinder Head',
      '0-300',
      'mm',
      '2025-03-10',
      '6',
      'Months',
      today,
    ],
  ];

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...sampleRows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'calibtrack-qc-import-template.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * RFC-4180 aware CSV line parser handling quoted commas and escaped quotes.
 */
function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const normalized = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function normalizeDateInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = parseISO(trimmed);
    return isValid(parsed) ? format(parsed, 'yyyy-MM-dd') : null;
  }

  // Try DD-MMM-YYYY, DD/MM/YYYY, MM/DD/YYYY
  const candidateFormats = ['dd-MMM-yyyy', 'd-MMM-yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy'];
  for (const fmt of candidateFormats) {
    const parsed = parse(trimmed, fmt, new Date());
    if (isValid(parsed) && parsed.getFullYear() > 1980 && parsed.getFullYear() < 2100) {
      return format(parsed, 'yyyy-MM-dd');
    }
  }

  return null;
}

function matchCategory(raw: string): InstrumentCategory | null {
  const lower = raw.trim().toLowerCase();
  const found = INSTRUMENT_CATEGORIES.find((cat) => cat.toLowerCase() === lower);
  if (found) return found;
  if (lower === 'r&r' || lower === 'r and r') return 'R & R';
  if (lower.includes('hydraulic') || lower.includes('pressure')) {
    return 'Hydraulic Pressure Gauge';
  }
  return null;
}

function matchFrequencyUnit(raw: string): CalibrationFrequencyUnit | null {
  const lower = raw.trim().toLowerCase();
  if (lower === 'month' || lower === 'months' || lower === 'm' || lower === 'mo') {
    return 'Months';
  }
  if (lower === 'year' || lower === 'years' || lower === 'y' || lower === 'yr' || lower === 'yrs') {
    return 'Years';
  }
  return null;
}

function matchUnit(raw: string): { unit: MeasurementUnit; customUnit?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { unit: 'mm' };
  const exact = MEASUREMENT_UNITS.find(
    (u) => u.toLowerCase() === trimmed.toLowerCase() && u !== 'Custom'
  );
  if (exact) return { unit: exact };
  if (trimmed.toLowerCase() === 'um') return { unit: 'µm' };
  if (trimmed.toLowerCase() === 'nm' || trimmed.toLowerCase() === 'n-m') return { unit: 'N·m' };
  if (trimmed.toLowerCase() === 'c' || trimmed.toLowerCase() === 'deg c') return { unit: '°C' };
  return { unit: 'Custom', customUnit: trimmed };
}

export interface CsvImportError {
  rowNumber: number;
  instrumentId: string;
  reason: string;
}

export interface CsvImportParseResult {
  validRows: InstrumentInput[];
  errors: CsvImportError[];
}

export function parseInstrumentsCsv(
  csvText: string,
  existingInstrumentIds: Set<string>
): CsvImportParseResult {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          instrumentId: '—',
          reason: 'CSV file must contain a header row and at least one data row.',
        },
      ],
    };
  }

  const headerRow = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findColumn = (aliases: string[]): number =>
    headerRow.findIndex((h) => aliases.includes(h));

  const idxId = findColumn(['instrumentid', 'id', 'tag', 'serial', 'serialno']);
  const idxCategory = findColumn(['category', 'maincategory']);
  const idxSubCategory = findColumn(['subcategory', 'type', 'instrumenttype']);
  const idxItem = findColumn(['itemormachine', 'itemmachine', 'machine', 'item', 'equipment']);
  const idxRange = findColumn(['rangeorspec', 'rangespec', 'range', 'spec', 'measurementrange']);
  const idxUnit = findColumn(['unit', 'measurementunit']);
  const idxIssued = findColumn(['issueddate', 'issued', 'madedate', 'dateissued']);
  const idxFreqVal = findColumn(['frequencyvalue', 'calibrationfrequencyvalue', 'frequency', 'interval']);
  const idxFreqUnit = findColumn(['frequencyunit', 'calibrationfrequencyunit', 'intervalunit']);
  const idxLastCal = findColumn(['lastcalibrationdate', 'lastcalibrated', 'lastcaldate']);

  if (idxId === -1 || idxCategory === -1 || idxSubCategory === -1 || idxItem === -1) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          instrumentId: '—',
          reason:
            'Missing required column headers. Download the sample CSV template to match expected headers.',
        },
      ],
    };
  }

  const validRows: InstrumentInput[] = [];
  const errors: CsvImportError[] = [];
  const seenIds = new Set<string>(
    Array.from(existingInstrumentIds).map((id) => id.trim().toLowerCase())
  );

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 1;
    const rawId = (row[idxId] ?? '').trim();

    if (!rawId) {
      errors.push({ rowNumber, instrumentId: '—', reason: 'Instrument ID is required.' });
      continue;
    }

    const normalizedId = rawId.toLowerCase();
    if (seenIds.has(normalizedId)) {
      errors.push({
        rowNumber,
        instrumentId: rawId,
        reason: 'Duplicate Instrument ID (already exists in registry or file).',
      });
      continue;
    }

    const category = matchCategory(row[idxCategory] ?? '');
    if (!category) {
      errors.push({
        rowNumber,
        instrumentId: rawId,
        reason: `Invalid category "${row[idxCategory] ?? ''}". Must be Gauges, Instruments, Hydraulic Pressure Gauge, or R & R.`,
      });
      continue;
    }

    const subCategory = (row[idxSubCategory] ?? '').trim();
    if (!subCategory) {
      errors.push({ rowNumber, instrumentId: rawId, reason: 'Sub-Category is required.' });
      continue;
    }

    const itemOrMachine = (row[idxItem] ?? '').trim();
    if (!itemOrMachine) {
      errors.push({ rowNumber, instrumentId: rawId, reason: 'Item / Machine is required.' });
      continue;
    }

    const rangeOrSpec = idxRange >= 0 ? (row[idxRange] ?? '').trim() || 'Standard' : 'Standard';
    const unitParsed = idxUnit >= 0 ? matchUnit(row[idxUnit] ?? '') : { unit: 'mm' as MeasurementUnit };

    const rawFreqVal = idxFreqVal >= 0 ? parseInt(row[idxFreqVal] ?? '', 10) : 6;
    if (!Number.isFinite(rawFreqVal) || rawFreqVal < 1) {
      errors.push({
        rowNumber,
        instrumentId: rawId,
        reason: 'Frequency Value must be a positive integer.',
      });
      continue;
    }

    const freqUnit =
      idxFreqUnit >= 0
        ? matchFrequencyUnit(row[idxFreqUnit] ?? '')
        : ('Months' as CalibrationFrequencyUnit);
    if (!freqUnit) {
      errors.push({
        rowNumber,
        instrumentId: rawId,
        reason: `Invalid Frequency Unit "${row[idxFreqUnit] ?? ''}". Must be strictly Months or Years.`,
      });
      continue;
    }

    const today = getTodayIso();
    const parsedIssued =
      idxIssued >= 0 && row[idxIssued]
        ? normalizeDateInput(row[idxIssued])
        : today;
    if (!parsedIssued) {
      errors.push({
        rowNumber,
        instrumentId: rawId,
        reason: `Invalid Issued Date "${row[idxIssued]}". Use YYYY-MM-DD or DD-MMM-YYYY.`,
      });
      continue;
    }

    const parsedLastCal =
      idxLastCal >= 0 && row[idxLastCal]
        ? normalizeDateInput(row[idxLastCal])
        : parsedIssued;
    if (!parsedLastCal) {
      errors.push({
        rowNumber,
        instrumentId: rawId,
        reason: `Invalid Last Calibration Date "${row[idxLastCal]}". Use YYYY-MM-DD or DD-MMM-YYYY.`,
      });
      continue;
    }

    seenIds.add(normalizedId);
    validRows.push({
      instrumentId: rawId,
      category,
      subCategory,
      itemOrMachine,
      measurementParameter: {
        rangeOrSpec,
        unit: unitParsed.unit,
        customUnit: unitParsed.customUnit,
      },
      issuedDate: parsedIssued,
      calibrationFrequencyValue: rawFreqVal,
      calibrationFrequencyUnit: freqUnit,
      lastCalibrationDate: parsedLastCal,
    });
  }

  return { validRows, errors };
}

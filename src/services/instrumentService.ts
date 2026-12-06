import { addDays, format, startOfDay, subMonths, subYears } from 'date-fns';
import {
  DEFAULT_SUB_CATEGORIES,
  INSTRUMENT_CATEGORIES,
  type CalibrationFrequencyUnit,
  type CalibrationRecord,
  type Instrument,
  type InstrumentCategory,
  type InstrumentInput,
  type MeasurementUnit,
  type SubCategoryMap,
} from '../types/instrument';
import { calculateNextDueDate } from '../utils/dateUtils';

const INSTRUMENTS_STORAGE_KEY = 'calibtrack_qc_instruments_v1';
const SUBCATEGORIES_STORAGE_KEY = 'calibtrack_qc_subcategories_v1';

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ct-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface SeedBlueprint {
  instrumentId: string;
  category: InstrumentCategory;
  subCategory: string;
  itemOrMachine: string;
  rangeOrSpec: string;
  unit: MeasurementUnit;
  freqValue: number;
  freqUnit: CalibrationFrequencyUnit;
  dueOffsetDays: number; // negative = overdue, 0 = today, 1..7 = this week, >7 = valid
  cyclesCompleted: number;
  technician: string;
  lastRemarks: string;
  lastStatus?: 'Pass' | 'Adjusted & Pass' | 'Fail / Out of Service';
}

function buildSeedInstruments(): Instrument[] {
  const today = startOfDay(new Date());

  const blueprints: SeedBlueprint[] = [
    // --- OVERDUE (4 instruments across all 4 categories) ---
    {
      instrumentId: 'G-PLG-042',
      category: 'Gauges',
      subCategory: 'Plug Gauge',
      itemOrMachine: 'CNC Lathe #04 - Crankshaft',
      rangeOrSpec: '28.00 H7 (Go/No-Go)',
      unit: 'mm',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: -12,
      cyclesCompleted: 3,
      technician: 'R. Kulkarni',
      lastRemarks: 'Go/No-Go wear limits verified on optical comparator.',
    },
    {
      instrumentId: 'HPG-109',
      category: 'Hydraulic Pressure Gauge',
      subCategory: 'Analog Bourdon Pressure Gauge',
      itemOrMachine: 'Hydraulic Press #2 - Stamping Line',
      rangeOrSpec: '0-400',
      unit: 'bar',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: -6,
      cyclesCompleted: 2,
      technician: 'S. Deshmukh',
      lastRemarks: 'Checked at 100, 200, 300, 400 bar against deadweight tester.',
    },
    {
      instrumentId: 'INS-OM-203',
      category: 'Instruments',
      subCategory: 'Outside Micrometer',
      itemOrMachine: 'CNC VMC #02 - Cylinder Head',
      rangeOrSpec: '25-50 (0.001 res)',
      unit: 'mm',
      freqValue: 1,
      freqUnit: 'Years',
      dueOffsetDays: -3,
      cyclesCompleted: 2,
      technician: 'M. Patel',
      lastRemarks: 'Spindle zero adjusted and verified with Grade 0 slip gauges.',
      lastStatus: 'Adjusted & Pass',
    },
    {
      instrumentId: 'RR-FIX-019',
      category: 'R & R',
      subCategory: 'Fixture Repeatability Rig',
      itemOrMachine: 'Die Casting Cell #3 - Valve Body',
      rangeOrSpec: '±0.005 Repeatability',
      unit: 'mm',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: -1,
      cyclesCompleted: 2,
      technician: 'A. Sharma',
      lastRemarks: '10-part x 3-operator study %GRR measured at 6.4% (acceptable).',
    },

    // --- DUE TODAY (3 instruments) ---
    {
      instrumentId: 'G-THR-118',
      category: 'Gauges',
      subCategory: 'Thread Gauge',
      itemOrMachine: 'CNC Lathe #04 - Crankshaft',
      rangeOrSpec: 'M14 × 1.5 - 6H',
      unit: 'mm',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: 0,
      cyclesCompleted: 2,
      technician: 'R. Kulkarni',
      lastRemarks: 'Pitch diameter checked via 3-wire method; within tolerance.',
    },
    {
      instrumentId: 'HPG-214',
      category: 'Hydraulic Pressure Gauge',
      subCategory: 'Digital Pressure Gauge',
      itemOrMachine: 'Injection Molding #05 - Housing',
      rangeOrSpec: '0-250',
      unit: 'bar',
      freqValue: 3,
      freqUnit: 'Months',
      dueOffsetDays: 0,
      cyclesCompleted: 3,
      technician: 'S. Deshmukh',
      lastRemarks: 'Zero drift trimmed; full-scale linearity within ±0.25%.',
      lastStatus: 'Adjusted & Pass',
    },
    {
      instrumentId: 'INS-VC-014',
      category: 'Instruments',
      subCategory: 'Vernier Caliper',
      itemOrMachine: 'Gear Hobbing Line #1 - Drive Pinion',
      rangeOrSpec: '0-150',
      unit: 'mm',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: 0,
      cyclesCompleted: 3,
      technician: 'M. Patel',
      lastRemarks: 'External, internal, and depth jaws verified on master ring & blocks.',
    },

    // --- DUE THIS WEEK (Next 1-7 Days, 4 instruments across all 4 categories) ---
    {
      instrumentId: 'INS-DI-088',
      category: 'Instruments',
      subCategory: 'Dial Indicator',
      itemOrMachine: 'CNC VMC #02 - Cylinder Head',
      rangeOrSpec: '0-10 (0.01 div)',
      unit: 'mm',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: 1,
      cyclesCompleted: 2,
      technician: 'M. Patel',
      lastRemarks: 'Hysteresis and plunger return verified across full stroke.',
    },
    {
      instrumentId: 'G-BOR-064',
      category: 'Gauges',
      subCategory: 'Bore Gauge',
      itemOrMachine: 'Die Casting Cell #3 - Valve Body',
      rangeOrSpec: '35-60',
      unit: 'mm',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: 3,
      cyclesCompleted: 2,
      technician: 'R. Kulkarni',
      lastRemarks: 'Setting ring check passed at 40mm and 55mm reference points.',
    },
    {
      instrumentId: 'HPG-302',
      category: 'Hydraulic Pressure Gauge',
      subCategory: 'High-Pressure Manifold Gauge',
      itemOrMachine: 'Hydraulic Press #2 - Stamping Line',
      rangeOrSpec: '0-6000',
      unit: 'psi',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: 5,
      cyclesCompleted: 2,
      technician: 'S. Deshmukh',
      lastRemarks: 'Glycerin fill inspected; pointer zero return clean.',
    },
    {
      instrumentId: 'RR-VAR-005',
      category: 'R & R',
      subCategory: 'Variable Gage R&R Kit',
      itemOrMachine: 'Final QC Metrology Room',
      rangeOrSpec: '10-Piece Master Set',
      unit: 'µm',
      freqValue: 1,
      freqUnit: 'Years',
      dueOffsetDays: 6,
      cyclesCompleted: 2,
      technician: 'A. Sharma',
      lastRemarks: 'Master reference artifacts certified on Zeiss CMM; ndc = 12.',
    },

    // --- VALID / UP-TO-DATE (> 7 Days away, 7 instruments across all 4 categories) ---
    {
      instrumentId: 'G-RNG-027',
      category: 'Gauges',
      subCategory: 'Ring Gauge',
      itemOrMachine: 'Gear Hobbing Line #1 - Drive Pinion',
      rangeOrSpec: '42.00 g6',
      unit: 'mm',
      freqValue: 1,
      freqUnit: 'Years',
      dueOffsetDays: 24,
      cyclesCompleted: 2,
      technician: 'R. Kulkarni',
      lastRemarks: 'Roundness and diameter within 0.002 mm of nominal.',
    },
    {
      instrumentId: 'INS-HG-031',
      category: 'Instruments',
      subCategory: 'Height Gauge',
      itemOrMachine: 'Final QC Metrology Room',
      rangeOrSpec: '0-600',
      unit: 'mm',
      freqValue: 1,
      freqUnit: 'Years',
      dueOffsetDays: 48,
      cyclesCompleted: 2,
      technician: 'M. Patel',
      lastRemarks: 'Verified against check master on granite surface plate.',
    },
    {
      instrumentId: 'HPG-418',
      category: 'Hydraulic Pressure Gauge',
      subCategory: 'Differential Pressure Gauge',
      itemOrMachine: 'Cleanroom Paint Booth #1',
      rangeOrSpec: '0-25',
      unit: 'kg/cm²',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: 72,
      cyclesCompleted: 1,
      technician: 'S. Deshmukh',
      lastRemarks: 'Initial commissioning calibration completed and sealed.',
    },
    {
      instrumentId: 'INS-SR-009',
      category: 'Instruments',
      subCategory: 'Surface Roughness Tester',
      itemOrMachine: 'CNC Lathe #04 - Crankshaft',
      rangeOrSpec: 'Ra 0.05-10.0',
      unit: 'µm',
      freqValue: 1,
      freqUnit: 'Years',
      dueOffsetDays: 115,
      cyclesCompleted: 2,
      technician: 'A. Sharma',
      lastRemarks: 'Diamond stylus verified on 2.97 µm Ra reference specimen.',
    },
    {
      instrumentId: 'RR-ATT-012',
      category: 'R & R',
      subCategory: 'Attribute R&R Master Set',
      itemOrMachine: 'Injection Molding #05 - Housing',
      rangeOrSpec: '30-Sample Kappa Set',
      unit: 'mm',
      freqValue: 1,
      freqUnit: 'Years',
      dueOffsetDays: 148,
      cyclesCompleted: 1,
      technician: 'A. Sharma',
      lastRemarks: 'Cross-inspector Kappa agreement score 0.94 across 3 shifts.',
    },
    {
      instrumentId: 'G-SNP-091',
      category: 'Gauges',
      subCategory: 'Snap Gauge',
      itemOrMachine: 'Assembly Torque Station #4',
      rangeOrSpec: '18.50 ±0.03',
      unit: 'mm',
      freqValue: 6,
      freqUnit: 'Months',
      dueOffsetDays: 162,
      cyclesCompleted: 2,
      technician: 'R. Kulkarni',
      lastRemarks: 'Carbide anvils lapped and sealed after gap adjustment.',
      lastStatus: 'Adjusted & Pass',
    },
    {
      instrumentId: 'RR-CMM-003',
      category: 'R & R',
      subCategory: 'CMM Reference Artifact',
      itemOrMachine: 'Final QC Metrology Room',
      rangeOrSpec: '300mm Step Gauge',
      unit: 'mm',
      freqValue: 2,
      freqUnit: 'Years',
      dueOffsetDays: 285,
      cyclesCompleted: 1,
      technician: 'NABL External Lab',
      lastRemarks: 'Traceable master artifact verified at 20.0 °C ±0.2 °C.',
    },
  ];

  return blueprints.map((bp) => {
    const targetDueDate = addDays(today, bp.dueOffsetDays);
    const lastCalDateObj =
      bp.freqUnit === 'Years'
        ? subYears(targetDueDate, bp.freqValue)
        : subMonths(targetDueDate, bp.freqValue);

    const lastCalibrationDate = format(lastCalDateObj, 'yyyy-MM-dd');
    // Compute exact nextDueCalibrationDate using the canonical formula
    const nextDueCalibrationDate = calculateNextDueDate(
      lastCalibrationDate,
      bp.freqValue,
      bp.freqUnit
    );

    const issuedDateObj =
      bp.freqUnit === 'Years'
        ? subYears(lastCalDateObj, Math.max(1, bp.cyclesCompleted - 1) * bp.freqValue)
        : subMonths(lastCalDateObj, Math.max(1, bp.cyclesCompleted - 1) * bp.freqValue);
    const issuedDate = format(issuedDateObj, 'yyyy-MM-dd');

    const history: CalibrationRecord[] = [
      {
        id: createUuid(),
        date: lastCalibrationDate,
        status: bp.lastStatus ?? 'Pass',
        calibratedBy: bp.technician,
        remarks: bp.lastRemarks,
      },
    ];

    if (bp.cyclesCompleted >= 2) {
      const prevCalObj =
        bp.freqUnit === 'Years'
          ? subYears(lastCalDateObj, bp.freqValue)
          : subMonths(lastCalDateObj, bp.freqValue);
      history.push({
        id: createUuid(),
        date: format(prevCalObj, 'yyyy-MM-dd'),
        status: 'Pass',
        calibratedBy: bp.technician,
        remarks: 'Scheduled periodic calibration verified within specification.',
      });
    }

    if (bp.cyclesCompleted >= 3) {
      const firstCalObj =
        bp.freqUnit === 'Years'
          ? subYears(lastCalDateObj, bp.freqValue * 2)
          : subMonths(lastCalDateObj, bp.freqValue * 2);
      history.push({
        id: createUuid(),
        date: format(firstCalObj, 'yyyy-MM-dd'),
        status: 'Pass',
        calibratedBy: 'QC Receiving Lab',
        remarks: 'Initial baseline calibration prior to shop-floor issue.',
      });
    }

    return {
      id: createUuid(),
      instrumentId: bp.instrumentId,
      category: bp.category,
      subCategory: bp.subCategory,
      itemOrMachine: bp.itemOrMachine,
      measurementParameter: {
        rangeOrSpec: bp.rangeOrSpec,
        unit: bp.unit,
      },
      issuedDate,
      calibrationFrequencyValue: bp.freqValue,
      calibrationFrequencyUnit: bp.freqUnit,
      lastCalibrationDate,
      nextDueCalibrationDate,
      calibrationHistory: history,
    };
  });
}

function readInstrumentsRaw(): Instrument[] | null {
  try {
    const raw = localStorage.getItem(INSTRUMENTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed as Instrument[];
  } catch {
    return null;
  }
}

function writeInstruments(instruments: Instrument[]): void {
  localStorage.setItem(INSTRUMENTS_STORAGE_KEY, JSON.stringify(instruments));
}

function readSubCategoriesRaw(): SubCategoryMap | null {
  try {
    const raw = localStorage.getItem(SUBCATEGORIES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SubCategoryMap>;
    const merged = {} as SubCategoryMap;
    for (const cat of INSTRUMENT_CATEGORIES) {
      const defaults = DEFAULT_SUB_CATEGORIES[cat];
      const stored = Array.isArray(parsed[cat]) ? parsed[cat]! : [];
      const unique = Array.from(new Set([...defaults, ...stored]));
      merged[cat] = unique;
    }
    return merged;
  } catch {
    return null;
  }
}

function writeSubCategories(map: SubCategoryMap): void {
  localStorage.setItem(SUBCATEGORIES_STORAGE_KEY, JSON.stringify(map));
}

/**
 * Isolated persistence service for CalibTrack QC.
 * Backed by localStorage today; designed so methods can be swapped to REST/PostgreSQL API calls
 * without rewriting UI components.
 */
export const instrumentService = {
  getAllInstruments(): Instrument[] {
    const existing = readInstrumentsRaw();
    if (existing !== null) {
      return existing;
    }
    const seeded = buildSeedInstruments();
    writeInstruments(seeded);
    return seeded;
  },

  getSubCategories(): SubCategoryMap {
    const existing = readSubCategoriesRaw();
    if (existing !== null) {
      return existing;
    }
    const initial: SubCategoryMap = {
      Gauges: [...DEFAULT_SUB_CATEGORIES.Gauges],
      Instruments: [...DEFAULT_SUB_CATEGORIES.Instruments],
      'Hydraulic Pressure Gauge': [...DEFAULT_SUB_CATEGORIES['Hydraulic Pressure Gauge']],
      'R & R': [...DEFAULT_SUB_CATEGORIES['R & R']],
    };
    writeSubCategories(initial);
    return initial;
  },

  addCustomSubCategory(category: InstrumentCategory, subCategory: string): SubCategoryMap {
    const trimmed = subCategory.trim();
    const current = this.getSubCategories();
    if (!trimmed) return current;

    const alreadyExists = current[category].some(
      (item) => item.toLowerCase() === trimmed.toLowerCase()
    );
    if (!alreadyExists) {
      const updated: SubCategoryMap = {
        ...current,
        [category]: [...current[category], trimmed],
      };
      writeSubCategories(updated);
      return updated;
    }
    return current;
  },

  isInstrumentIdDuplicate(instrumentId: string, excludeId?: string): boolean {
    const normalized = instrumentId.trim().toLowerCase();
    if (!normalized) return false;
    const all = this.getAllInstruments();
    return all.some(
      (inst) =>
        inst.id !== excludeId && inst.instrumentId.trim().toLowerCase() === normalized
    );
  },

  createInstrument(input: InstrumentInput): Instrument {
    const all = this.getAllInstruments();
    const trimmedId = input.instrumentId.trim();
    if (
      all.some((inst) => inst.instrumentId.trim().toLowerCase() === trimmedId.toLowerCase())
    ) {
      throw new Error(`Instrument ID "${trimmedId}" already exists in the register.`);
    }

    // Ensure custom sub-category is also persisted if new
    this.addCustomSubCategory(input.category, input.subCategory);

    const nextDueCalibrationDate = calculateNextDueDate(
      input.lastCalibrationDate,
      input.calibrationFrequencyValue,
      input.calibrationFrequencyUnit
    );

    const newInstrument: Instrument = {
      id: createUuid(),
      instrumentId: trimmedId,
      category: input.category,
      subCategory: input.subCategory.trim(),
      itemOrMachine: input.itemOrMachine.trim(),
      measurementParameter: {
        rangeOrSpec: input.measurementParameter.rangeOrSpec.trim(),
        unit: input.measurementParameter.unit,
        customUnit:
          input.measurementParameter.unit === 'Custom'
            ? input.measurementParameter.customUnit?.trim()
            : undefined,
      },
      issuedDate: input.issuedDate,
      calibrationFrequencyValue: Math.max(1, Math.floor(input.calibrationFrequencyValue)),
      calibrationFrequencyUnit: input.calibrationFrequencyUnit,
      lastCalibrationDate: input.lastCalibrationDate,
      nextDueCalibrationDate,
      calibrationHistory: [
        {
          id: createUuid(),
          date: input.lastCalibrationDate,
          status: 'Pass',
          calibratedBy: 'Initial Registration',
          remarks: 'Baseline calibration date recorded during instrument registration.',
        },
      ],
    };

    writeInstruments([newInstrument, ...all]);
    return newInstrument;
  },

  updateInstrument(id: string, input: InstrumentInput): Instrument {
    const all = this.getAllInstruments();
    const idx = all.findIndex((inst) => inst.id === id);
    if (idx === -1) {
      throw new Error('Instrument not found.');
    }

    const trimmedId = input.instrumentId.trim();
    if (
      all.some(
        (inst) =>
          inst.id !== id && inst.instrumentId.trim().toLowerCase() === trimmedId.toLowerCase()
      )
    ) {
      throw new Error(`Instrument ID "${trimmedId}" is already assigned to another instrument.`);
    }

    this.addCustomSubCategory(input.category, input.subCategory);

    const existing = all[idx];
    const nextDueCalibrationDate = calculateNextDueDate(
      input.lastCalibrationDate,
      input.calibrationFrequencyValue,
      input.calibrationFrequencyUnit
    );

    const updated: Instrument = {
      ...existing,
      instrumentId: trimmedId,
      category: input.category,
      subCategory: input.subCategory.trim(),
      itemOrMachine: input.itemOrMachine.trim(),
      measurementParameter: {
        rangeOrSpec: input.measurementParameter.rangeOrSpec.trim(),
        unit: input.measurementParameter.unit,
        customUnit:
          input.measurementParameter.unit === 'Custom'
            ? input.measurementParameter.customUnit?.trim()
            : undefined,
      },
      issuedDate: input.issuedDate,
      calibrationFrequencyValue: Math.max(1, Math.floor(input.calibrationFrequencyValue)),
      calibrationFrequencyUnit: input.calibrationFrequencyUnit,
      lastCalibrationDate: input.lastCalibrationDate,
      nextDueCalibrationDate,
    };

    const nextList = [...all];
    nextList[idx] = updated;
    writeInstruments(nextList);
    return updated;
  },

  deleteInstrument(id: string): void {
    const all = this.getAllInstruments();
    writeInstruments(all.filter((inst) => inst.id !== id));
  },

  logCalibration(
    id: string,
    entry: Omit<CalibrationRecord, 'id'>
  ): Instrument {
    const all = this.getAllInstruments();
    const idx = all.findIndex((inst) => inst.id === id);
    if (idx === -1) {
      throw new Error('Instrument not found.');
    }

    const existing = all[idx];
    const newRecord: CalibrationRecord = {
      id: createUuid(),
      date: entry.date,
      status: entry.status,
      calibratedBy: entry.calibratedBy.trim(),
      remarks: entry.remarks.trim(),
    };

    // Keep instrument flagged as Out of Service (do not advance schedule into valid future)
    // until a subsequent Pass or Adjusted & Pass calibration is logged.
    const nextDueCalibrationDate =
      entry.status === 'Fail / Out of Service'
        ? existing.nextDueCalibrationDate
        : calculateNextDueDate(
            entry.date,
            existing.calibrationFrequencyValue,
            existing.calibrationFrequencyUnit
          );

    const updated: Instrument = {
      ...existing,
      lastCalibrationDate: entry.date,
      nextDueCalibrationDate,
      calibrationHistory: [newRecord, ...existing.calibrationHistory],
    };

    const nextList = [...all];
    nextList[idx] = updated;
    writeInstruments(nextList);
    return updated;
  },

  bulkCreateInstruments(inputs: InstrumentInput[]): Instrument[] {
    const all = this.getAllInstruments();
    const existingIds = new Set(all.map((i) => i.instrumentId.trim().toLowerCase()));
    const created: Instrument[] = [];

    for (const input of inputs) {
      const trimmedId = input.instrumentId.trim();
      if (!trimmedId || existingIds.has(trimmedId.toLowerCase())) continue;

      this.addCustomSubCategory(input.category, input.subCategory);
      existingIds.add(trimmedId.toLowerCase());

      const nextDueCalibrationDate = calculateNextDueDate(
        input.lastCalibrationDate,
        input.calibrationFrequencyValue,
        input.calibrationFrequencyUnit
      );

      created.push({
        id: createUuid(),
        instrumentId: trimmedId,
        category: input.category,
        subCategory: input.subCategory.trim(),
        itemOrMachine: input.itemOrMachine.trim(),
        measurementParameter: {
          rangeOrSpec: input.measurementParameter.rangeOrSpec.trim(),
          unit: input.measurementParameter.unit,
          customUnit:
            input.measurementParameter.unit === 'Custom'
              ? input.measurementParameter.customUnit?.trim()
              : undefined,
        },
        issuedDate: input.issuedDate,
        calibrationFrequencyValue: Math.max(1, Math.floor(input.calibrationFrequencyValue)),
        calibrationFrequencyUnit: input.calibrationFrequencyUnit,
        lastCalibrationDate: input.lastCalibrationDate,
        nextDueCalibrationDate,
        calibrationHistory: [
          {
            id: createUuid(),
            date: input.lastCalibrationDate,
            status: 'Pass',
            calibratedBy: 'CSV Bulk Import',
            remarks: 'Imported into CalibTrack QC registry.',
          },
        ],
      });
    }

    if (created.length > 0) {
      writeInstruments([...created, ...all]);
    }
    return created;
  },
};

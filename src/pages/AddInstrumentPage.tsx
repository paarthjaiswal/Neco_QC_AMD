import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  Layers,
  Plus,
  Save,
} from 'lucide-react';
import {
  INSTRUMENT_CATEGORIES,
  MEASUREMENT_UNITS,
  type CalibrationFrequencyUnit,
  type InstrumentCategory,
  type InstrumentInput,
  type MeasurementUnit,
  type SubCategoryMap,
} from '../types/instrument';
import {
  calculateNextDueDate,
  formatDisplayDate,
  formatFrequency,
  formatMeasurementParameter,
  getDateUrgency,
  getTodayIso,
} from '../utils/dateUtils';
import { UrgencyBadge } from '../components/UrgencyBadge';

interface AddInstrumentPageProps {
  subCategories: SubCategoryMap;
  existingItemsOrMachines: string[];
  isDuplicateId: (instrumentId: string) => boolean;
  onAddCustomSubCategory: (category: InstrumentCategory, subCategory: string) => void;
  onCreateInstrument: (input: InstrumentInput, addAnother: boolean) => void;
}

export function AddInstrumentPage({
  subCategories,
  existingItemsOrMachines,
  isDuplicateId,
  onAddCustomSubCategory,
  onCreateInstrument,
}: AddInstrumentPageProps) {
  const idInputRef = useRef<HTMLInputElement>(null);
  const today = getTodayIso();

  const [instrumentId, setInstrumentId] = useState('');
  const [category, setCategory] = useState<InstrumentCategory>('Gauges');
  const [subCategory, setSubCategory] = useState<string>(
    subCategories.Gauges[0] ?? 'Plug Gauge'
  );
  const [addingCustomSub, setAddingCustomSub] = useState(false);
  const [customSubInput, setCustomSubInput] = useState('');

  const [itemOrMachine, setItemOrMachine] = useState('');
  const [showMachineDropdown, setShowMachineDropdown] = useState(false);

  const [rangeOrSpec, setRangeOrSpec] = useState('');
  const [unit, setUnit] = useState<MeasurementUnit>('mm');
  const [customUnit, setCustomUnit] = useState('');

  const [issuedDate, setIssuedDate] = useState(today);
  const [lastCalManuallyEdited, setLastCalManuallyEdited] = useState(false);
  const [lastCalibrationDate, setLastCalibrationDate] = useState(today);

  const [frequencyValue, setFrequencyValue] = useState<number>(6);
  const [frequencyUnit, setFrequencyUnit] = useState<CalibrationFrequencyUnit>('Months');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [batchCount, setBatchCount] = useState(0);

  const duplicateIdWarning = useMemo(
    () => isDuplicateId(instrumentId),
    [instrumentId, isDuplicateId]
  );

  const availableSubs = subCategories[category] ?? [];

  const machineSuggestions = useMemo(() => {
    const q = itemOrMachine.trim().toLowerCase();
    if (!q) return existingItemsOrMachines.slice(0, 8);
    return existingItemsOrMachines
      .filter((m) => m.toLowerCase().includes(q) && m.toLowerCase() !== q)
      .slice(0, 8);
  }, [existingItemsOrMachines, itemOrMachine]);

  const nextDueDate = useMemo(
    () => calculateNextDueDate(lastCalibrationDate, frequencyValue, frequencyUnit),
    [lastCalibrationDate, frequencyValue, frequencyUnit]
  );

  const previewUrgency = useMemo(
    () => getDateUrgency(nextDueDate),
    [nextDueDate]
  );

  const handleCategoryChange = (nextCategory: InstrumentCategory) => {
    setCategory(nextCategory);
    const nextSubs = subCategories[nextCategory] ?? [];
    setSubCategory(nextSubs[0] ?? '');
    setAddingCustomSub(false);
    setCustomSubInput('');
  };

  const handleIssuedDateChange = (nextDate: string) => {
    setIssuedDate(nextDate);
    if (!lastCalManuallyEdited) {
      setLastCalibrationDate(nextDate);
    }
  };

  const handleConfirmCustomSub = () => {
    const trimmed = customSubInput.trim();
    if (!trimmed) return;
    onAddCustomSubCategory(category, trimmed);
    setSubCategory(trimmed);
    setCustomSubInput('');
    setAddingCustomSub(false);
    setErrors((prev) => ({ ...prev, subCategory: '' }));
  };

  const validateAndBuildInput = (): InstrumentInput | null => {
    const nextErrors: Record<string, string> = {};

    if (!instrumentId.trim()) {
      nextErrors.instrumentId = 'Instrument ID is required.';
    } else if (duplicateIdWarning) {
      nextErrors.instrumentId = `Instrument ID "${instrumentId.trim()}" already exists in the register.`;
    }

    if (!subCategory.trim() || addingCustomSub) {
      nextErrors.subCategory = 'Select a sub-category or save your new custom sub-category.';
    }

    if (!itemOrMachine.trim()) {
      nextErrors.itemOrMachine = 'Enter the Item or Machine line inspected.';
    }

    if (!rangeOrSpec.trim()) {
      nextErrors.rangeOrSpec = 'Measurement range or specification is required.';
    }

    if (unit === 'Custom' && !customUnit.trim()) {
      nextErrors.customUnit = 'Specify a custom measurement unit.';
    }

    if (!issuedDate) {
      nextErrors.issuedDate = 'Issued date is required.';
    }

    if (!lastCalibrationDate) {
      nextErrors.lastCalibrationDate = 'Last calibration date is required.';
    }

    if (!Number.isFinite(frequencyValue) || frequencyValue < 1) {
      nextErrors.frequencyValue = 'Calibration frequency must be a positive whole number.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return null;

    return {
      instrumentId: instrumentId.trim(),
      category,
      subCategory: subCategory.trim(),
      itemOrMachine: itemOrMachine.trim(),
      measurementParameter: {
        rangeOrSpec: rangeOrSpec.trim(),
        unit,
        customUnit: unit === 'Custom' ? customUnit.trim() : undefined,
      },
      issuedDate,
      calibrationFrequencyValue: Math.floor(frequencyValue),
      calibrationFrequencyUnit: frequencyUnit,
      lastCalibrationDate,
    };
  };

  const handleSubmit = (addAnother: boolean) => (e: FormEvent) => {
    e.preventDefault();
    const payload = validateAndBuildInput();
    if (!payload) return;

    onCreateInstrument(payload, addAnother);

    if (addAnother) {
      // Keep Category, Sub-Category, and Item/Machine selected for rapid batch registration
      setInstrumentId('');
      setRangeOrSpec('');
      setErrors({});
      setBatchCount((c) => c + 1);
      setTimeout(() => {
        idInputRef.current?.focus();
      }, 20);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Structured Registration Form */}
      <form
        onSubmit={handleSubmit(false)}
        noValidate
        className="lg:col-span-8 rounded-lg border border-slate-200 bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Register New Inspection Instrument
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              All fields marked with * are required. Next calibration due date computes automatically.
            </p>
          </div>
          {batchCount > 0 && (
            <span className="font-mono text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1 tabular-nums">
              {batchCount} logged this session
            </span>
          )}
        </div>

        <div className="space-y-6 p-6">
          {/* Section 1: Identification & Classification */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
              1. Identification &amp; Classification
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Instrument ID */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="reg-instrument-id"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Instrument ID / Factory Serial Tag <span className="text-red-600">*</span>
                </label>
                <input
                  ref={idInputRef}
                  id="reg-instrument-id"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g., G-PLG-043, HPG-110, INS-VC-015"
                  value={instrumentId}
                  onChange={(e) => {
                    setInstrumentId(e.target.value);
                    if (errors.instrumentId) {
                      setErrors((prev) => ({ ...prev, instrumentId: '' }));
                    }
                  }}
                  aria-invalid={Boolean(errors.instrumentId || duplicateIdWarning)}
                  className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono text-sm placeholder:font-sans placeholder:text-slate-400 ${
                    duplicateIdWarning || errors.instrumentId
                      ? 'border-red-400 bg-red-50/40 text-red-900'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                />
                {duplicateIdWarning && (
                  <p
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Warning: Instrument ID &ldquo;{instrumentId.trim()}&rdquo; is already registered.
                    </span>
                  </p>
                )}
                {!duplicateIdWarning && errors.instrumentId && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                    {errors.instrumentId}
                  </p>
                )}
              </div>

              {/* Category */}
              <div>
                <label
                  htmlFor="reg-category"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Category <span className="text-red-600">*</span>
                </label>
                <select
                  id="reg-category"
                  value={category}
                  onChange={(e) =>
                    handleCategoryChange(e.target.value as InstrumentCategory)
                  }
                  className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {INSTRUMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cascading Sub-Category */}
              <div>
                <label
                  htmlFor="reg-subcategory"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Sub-Category <span className="text-red-600">*</span>
                </label>
                <select
                  id="reg-subcategory"
                  value={addingCustomSub ? '__add_new__' : subCategory}
                  onChange={(e) => {
                    if (e.target.value === '__add_new__') {
                      setAddingCustomSub(true);
                    } else {
                      setAddingCustomSub(false);
                      setSubCategory(e.target.value);
                      setErrors((prev) => ({ ...prev, subCategory: '' }));
                    }
                  }}
                  className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {availableSubs.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  <option value="__add_new__">+ Add new sub-category</option>
                </select>

                {errors.subCategory && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                    {errors.subCategory}
                  </p>
                )}
              </div>

              {/* Inline Custom Sub-Category Creator */}
              {addingCustomSub && (
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2 rounded-md border border-[#0F294A]/25 bg-[#EEF4FA]/60 p-3">
                  <input
                    type="text"
                    aria-label="New sub-category name"
                    placeholder={`Enter new sub-category for ${category}...`}
                    value={customSubInput}
                    onChange={(e) => setCustomSubInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmCustomSub();
                      }
                    }}
                    className="flex-1 min-w-[200px] rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmCustomSub}
                    className="inline-flex items-center gap-1 rounded-md bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163761]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Save Sub-Category</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCustomSub(false);
                      setCustomSubInput('');
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Item / Machine Used On with Live Autocomplete */}
              <div className="sm:col-span-2 relative">
                <label
                  htmlFor="reg-item-machine"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Item / Machine Used On <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-item-machine"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g., CNC Lathe #04 - Crankshaft or Hydraulic Press #2"
                  value={itemOrMachine}
                  onFocus={() => setShowMachineDropdown(true)}
                  onBlur={() => {
                    // Allow click selection before closing dropdown
                    setTimeout(() => setShowMachineDropdown(false), 140);
                  }}
                  onChange={(e) => {
                    setItemOrMachine(e.target.value);
                    setShowMachineDropdown(true);
                    if (errors.itemOrMachine) {
                      setErrors((prev) => ({ ...prev, itemOrMachine: '' }));
                    }
                  }}
                  aria-invalid={Boolean(errors.itemOrMachine)}
                  className={`mt-1.5 block w-full rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 ${
                    errors.itemOrMachine ? 'border-red-400' : 'border-slate-300 bg-white'
                  }`}
                />
                {showMachineDropdown && machineSuggestions.length > 0 && (
                  <ul
                    role="listbox"
                    aria-label="Existing items and machines"
                    className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
                  >
                    <li className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                      Existing Items / Machines (click to match)
                    </li>
                    {machineSuggestions.map((suggestion) => (
                      <li key={suggestion}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setItemOrMachine(suggestion);
                            setShowMachineDropdown(false);
                            setErrors((prev) => ({ ...prev, itemOrMachine: '' }));
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-slate-700 hover:bg-[#EEF4FA] hover:text-[#0F294A]"
                        >
                          <span>{suggestion}</span>
                          {itemOrMachine === suggestion && (
                            <Check className="h-3.5 w-3.5 text-[#0F294A]" />
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {errors.itemOrMachine && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                    {errors.itemOrMachine}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Measurement Parameter */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
              2. Measurement Parameter
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="reg-range"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Range / Specification <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-range"
                  type="text"
                  placeholder="e.g., 0-150, 0-400, 28.00 H7 (Go/No-Go)"
                  value={rangeOrSpec}
                  onChange={(e) => {
                    setRangeOrSpec(e.target.value);
                    if (errors.rangeOrSpec) {
                      setErrors((prev) => ({ ...prev, rangeOrSpec: '' }));
                    }
                  }}
                  aria-invalid={Boolean(errors.rangeOrSpec)}
                  className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono text-sm placeholder:font-sans placeholder:text-slate-400 ${
                    errors.rangeOrSpec ? 'border-red-400' : 'border-slate-300 bg-white'
                  }`}
                />
                {errors.rangeOrSpec && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                    {errors.rangeOrSpec}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-unit"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Unit <span className="text-red-600">*</span>
                </label>
                <select
                  id="reg-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as MeasurementUnit)}
                  className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {MEASUREMENT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              {unit === 'Custom' && (
                <div className="sm:col-span-3">
                  <label
                    htmlFor="reg-custom-unit"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Custom Unit Label <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-custom-unit"
                    type="text"
                    placeholder="e.g., HRC, MPa, rpm, Shore A"
                    value={customUnit}
                    onChange={(e) => {
                      setCustomUnit(e.target.value);
                      if (errors.customUnit) {
                        setErrors((prev) => ({ ...prev, customUnit: '' }));
                      }
                    }}
                    className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                  {errors.customUnit && (
                    <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                      {errors.customUnit}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Calibration Schedule */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
              3. Calibration Schedule &amp; Dates
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Issued Date */}
              <div>
                <label
                  htmlFor="reg-issued-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Issued / Made Date <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-issued-date"
                  type="date"
                  value={issuedDate}
                  onChange={(e) => handleIssuedDateChange(e.target.value)}
                  className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                />
                <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                  {formatDisplayDate(issuedDate)}
                </p>
              </div>

              {/* Last Calibration Date */}
              <div>
                <label
                  htmlFor="reg-last-cal-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Last Calibration Date <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-last-cal-date"
                  type="date"
                  value={lastCalibrationDate}
                  onChange={(e) => {
                    setLastCalManuallyEdited(true);
                    setLastCalibrationDate(e.target.value);
                  }}
                  className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                />
                <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                  {formatDisplayDate(lastCalibrationDate)}
                  {!lastCalManuallyEdited && (
                    <span className="font-sans text-slate-400"> · synced with Issued Date</span>
                  )}
                </p>
              </div>

              {/* Calibration Frequency (Strictly Months or Years) */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="reg-freq-value"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Calibration Frequency <span className="text-red-600">*</span>
                </label>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <input
                    id="reg-freq-value"
                    type="number"
                    min={1}
                    max={60}
                    step={1}
                    value={frequencyValue}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setFrequencyValue(Number.isNaN(val) ? 1 : Math.max(1, val));
                      if (errors.frequencyValue) {
                        setErrors((prev) => ({ ...prev, frequencyValue: '' }));
                      }
                    }}
                    className="w-28 rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
                  />

                  <div
                    role="group"
                    aria-label="Calibration frequency unit"
                    className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5"
                  >
                    {(['Months', 'Years'] as CalibrationFrequencyUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setFrequencyUnit(u)}
                        aria-pressed={frequencyUnit === u}
                        className={`rounded px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          frequencyUnit === u
                            ? 'bg-[#0F294A] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>

                  {/* Quick shop-floor interval presets */}
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <span>Presets:</span>
                    {[
                      { v: 3, u: 'Months' as const, label: '3M' },
                      { v: 6, u: 'Months' as const, label: '6M' },
                      { v: 1, u: 'Years' as const, label: '1Y' },
                      { v: 2, u: 'Years' as const, label: '2Y' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setFrequencyValue(preset.v);
                          setFrequencyUnit(preset.u);
                        }}
                        className={`rounded border px-2 py-1 font-mono text-xs transition-colors ${
                          frequencyValue === preset.v && frequencyUnit === preset.u
                            ? 'border-[#0F294A] bg-[#EEF4FA] font-semibold text-[#0F294A]'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                {errors.frequencyValue && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                    {errors.frequencyValue}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Form Action Footer */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 rounded-b-lg">
          <button
            type="button"
            onClick={handleSubmit(true)}
            disabled={duplicateIdWarning}
            className="inline-flex items-center gap-2 rounded-md border border-[#0F294A] bg-white px-4 py-2 text-sm font-semibold text-[#0F294A] hover:bg-[#EEF4FA] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Save &amp; Add Another</span>
          </button>

          <button
            type="submit"
            disabled={duplicateIdWarning}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#163761] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Instrument</span>
          </button>
        </div>
      </form>

      {/* Right Column: Live Auto-Calculation Preview Card */}
      <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Live Calibration Schedule Preview
          </h2>
          <CalendarCheck className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
        </div>

        <div className="p-5 space-y-5">
          {/* Calculated Next Due Highlight */}
          <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-medium text-slate-500">
              Auto-Calculated Next Due Date
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[#0F294A] tabular-nums">
              {formatDisplayDate(nextDueDate)}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <UrgencyBadge urgency={previewUrgency} />
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                + {formatFrequency(frequencyValue, frequencyUnit)}
              </span>
            </div>
          </div>

          {/* Formula Breakdown */}
          <dl className="space-y-3 text-xs border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Instrument ID</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {instrumentId.trim() || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Classification</dt>
              <dd className="text-right font-medium text-slate-800">
                {category} · {addingCustomSub ? customSubInput.trim() || 'New' : subCategory || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Item / Machine</dt>
              <dd className="text-right font-medium text-slate-800 truncate max-w-[180px]">
                {itemOrMachine.trim() || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Measurement Spec</dt>
              <dd className="font-mono font-medium text-slate-900 tabular-nums">
                {rangeOrSpec.trim()
                  ? formatMeasurementParameter({ rangeOrSpec, unit, customUnit })
                  : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Last Calibrated</dt>
              <dd className="font-mono text-slate-800 tabular-nums">
                {formatDisplayDate(lastCalibrationDate)}
              </dd>
            </div>
          </dl>

          {/* Batch Entry Tip */}
          <div className="rounded-md border border-slate-200 bg-[#EEF4FA]/50 p-3.5 text-xs text-slate-700 leading-relaxed">
            <div className="flex items-center gap-1.5 font-semibold text-[#0F294A]">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rapid Paper-Log Migration</span>
            </div>
            <p className="mt-1">
              Use <strong>Save &amp; Add Another</strong> to keep Category, Sub-Category, and
              Item / Machine locked while entering dozens of gauges for the same line.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

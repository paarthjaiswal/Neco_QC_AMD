import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  ClipboardCheck,
  Edit3,
  History,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  INSTRUMENT_CATEGORIES,
  MEASUREMENT_UNITS,
  type CalibrationFrequencyUnit,
  type Instrument,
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
  getInstrumentUrgency,
} from '../utils/dateUtils';
import { CalibrationResultBadge, UrgencyBadge } from './UrgencyBadge';

interface InstrumentDetailDrawerProps {
  instrument: Instrument | null;
  subCategories: SubCategoryMap;
  existingItemsOrMachines: string[];
  isDuplicateId: (instrumentId: string, excludeId?: string) => boolean;
  onAddCustomSubCategory: (category: InstrumentCategory, subCategory: string) => void;
  onClose: () => void;
  onLogCalibration: (instrument: Instrument) => void;
  onUpdate: (id: string, input: InstrumentInput) => void;
  onDelete: (id: string) => void;
}

export function InstrumentDetailDrawer({
  instrument,
  subCategories,
  existingItemsOrMachines,
  isDuplicateId,
  onAddCustomSubCategory,
  onClose,
  onLogCalibration,
  onUpdate,
  onDelete,
}: InstrumentDetailDrawerProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Edit form fields
  const [instrumentId, setInstrumentId] = useState('');
  const [category, setCategory] = useState<InstrumentCategory>('Gauges');
  const [subCategory, setSubCategory] = useState('');
  const [itemOrMachine, setItemOrMachine] = useState('');
  const [rangeOrSpec, setRangeOrSpec] = useState('');
  const [unit, setUnit] = useState<MeasurementUnit>('mm');
  const [customUnit, setCustomUnit] = useState('');
  const [issuedDate, setIssuedDate] = useState('');
  const [frequencyValue, setFrequencyValue] = useState(6);
  const [frequencyUnit, setFrequencyUnit] = useState<CalibrationFrequencyUnit>('Months');
  const [lastCalibrationDate, setLastCalibrationDate] = useState('');
  const [addingCustomSub, setAddingCustomSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (instrument) {
      setIsEditing(false);
      setConfirmDelete(false);
      setAddingCustomSub(false);
      setNewSubName('');
      setFormError('');
      setInstrumentId(instrument.instrumentId);
      setCategory(instrument.category);
      setSubCategory(instrument.subCategory);
      setItemOrMachine(instrument.itemOrMachine);
      setRangeOrSpec(instrument.measurementParameter.rangeOrSpec);
      setUnit(instrument.measurementParameter.unit);
      setCustomUnit(instrument.measurementParameter.customUnit ?? '');
      setIssuedDate(instrument.issuedDate);
      setFrequencyValue(instrument.calibrationFrequencyValue);
      setFrequencyUnit(instrument.calibrationFrequencyUnit);
      setLastCalibrationDate(instrument.lastCalibrationDate);
    }
  }, [instrument]);

  useEffect(() => {
    if (!instrument) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [instrument, onClose]);

  if (!instrument) return null;

  const urgency = getInstrumentUrgency(instrument);
  const duplicateWarning =
    isEditing && isDuplicateId(instrumentId, instrument.id);
  const previewNextDue = calculateNextDueDate(
    lastCalibrationDate,
    frequencyValue,
    frequencyUnit
  );

  const handleCategoryChange = (nextCat: InstrumentCategory) => {
    setCategory(nextCat);
    const list = subCategories[nextCat] ?? [];
    if (!list.includes(subCategory)) {
      setSubCategory(list[0] ?? '');
    }
    setAddingCustomSub(false);
  };

  const handleSaveCustomSub = () => {
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    onAddCustomSubCategory(category, trimmed);
    setSubCategory(trimmed);
    setNewSubName('');
    setAddingCustomSub(false);
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!instrumentId.trim()) {
      setFormError('Instrument ID is required.');
      return;
    }
    if (duplicateWarning) {
      setFormError(`Instrument ID "${instrumentId.trim()}" is already in use.`);
      return;
    }
    if (!subCategory.trim()) {
      setFormError('Sub-Category is required.');
      return;
    }
    if (!itemOrMachine.trim()) {
      setFormError('Item / Machine is required.');
      return;
    }
    if (!rangeOrSpec.trim()) {
      setFormError('Measurement Range / Spec is required.');
      return;
    }
    if (unit === 'Custom' && !customUnit.trim()) {
      setFormError('Please enter a custom unit.');
      return;
    }
    if (!Number.isFinite(frequencyValue) || frequencyValue < 1) {
      setFormError('Calibration frequency must be at least 1.');
      return;
    }

    onUpdate(instrument.id, {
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
    });
    setIsEditing(false);
    setFormError('');
  };

  const availableSubs = subCategories[category] ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-instrument-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="drawer-instrument-title"
                className="font-mono text-lg font-bold text-[#0F172A]"
              >
                {instrument.instrumentId}
              </h2>
              <UrgencyBadge urgency={urgency} />
            </div>
            <p className="mt-1 text-xs text-slate-600">
              <span>{instrument.category}</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{instrument.subCategory}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close instrument details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={() => onLogCalibration(instrument)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163761] transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            <span>Log Calibration</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsEditing((prev) => !prev);
                setConfirmDelete(false);
                setFormError('');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isEditing
                  ? 'border-[#0F294A] bg-[#EEF4FA] text-[#0F294A]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEditing ? 'Cancel Edit' : 'Edit'}</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:border-red-300 hover:bg-red-50 transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-2.5 py-1">
                <span className="text-xs font-medium text-red-800">Confirm?</span>
                <button
                  type="button"
                  onClick={() => onDelete(instrument.id)}
                  className="rounded bg-red-700 px-2 py-0.5 text-xs font-semibold text-white hover:bg-red-800"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded px-1.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-white"
                >
                  No
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {isEditing ? (
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0F172A]">Edit Instrument Metadata</h3>
                <span className="text-xs text-slate-500">
                  Next Due recalculates automatically
                </span>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="edit-instrument-id"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Instrument ID
                </label>
                <input
                  id="edit-instrument-id"
                  type="text"
                  required
                  value={instrumentId}
                  onChange={(e) => setInstrumentId(e.target.value)}
                  className={`mt-1 block w-full rounded-md border px-3 py-2 font-mono text-sm ${
                    duplicateWarning
                      ? 'border-red-400 bg-red-50/40 text-red-900'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                />
                {duplicateWarning && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Duplicate Instrument ID already exists.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-category"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Category
                  </label>
                  <select
                    id="edit-category"
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as InstrumentCategory)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {INSTRUMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-sub-category"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Sub-Category
                  </label>
                  <select
                    id="edit-sub-category"
                    value={addingCustomSub ? '__add_new__' : subCategory}
                    onChange={(e) => {
                      if (e.target.value === '__add_new__') {
                        setAddingCustomSub(true);
                      } else {
                        setAddingCustomSub(false);
                        setSubCategory(e.target.value);
                      }
                    }}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {availableSubs.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                    <option value="__add_new__">+ Add new sub-category</option>
                  </select>
                </div>
              </div>

              {addingCustomSub && (
                <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5">
                  <input
                    type="text"
                    placeholder={`New sub-category for ${category}`}
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCustomSub}
                    className="inline-flex items-center gap-1 rounded bg-[#0F294A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#163761]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              )}

              <div>
                <label
                  htmlFor="edit-item-machine"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Item / Machine Used On
                </label>
                <input
                  id="edit-item-machine"
                  type="text"
                  required
                  list="drawer-machine-suggestions"
                  value={itemOrMachine}
                  onChange={(e) => setItemOrMachine(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <datalist id="drawer-machine-suggestions">
                  {existingItemsOrMachines.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-range"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Range / Spec
                  </label>
                  <input
                    id="edit-range"
                    type="text"
                    required
                    value={rangeOrSpec}
                    onChange={(e) => setRangeOrSpec(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-unit"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Unit
                  </label>
                  <select
                    id="edit-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as MeasurementUnit)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {MEASUREMENT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {unit === 'Custom' && (
                <div>
                  <label
                    htmlFor="edit-custom-unit"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Custom Unit Label
                  </label>
                  <input
                    id="edit-custom-unit"
                    type="text"
                    required
                    placeholder="e.g., HRC, MPa, rpm"
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-issued-date"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Issued Date
                  </label>
                  <input
                    id="edit-issued-date"
                    type="date"
                    required
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-last-cal"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Last Calibration Date
                  </label>
                  <input
                    id="edit-last-cal"
                    type="date"
                    required
                    value={lastCalibrationDate}
                    onChange={(e) => setLastCalibrationDate(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-freq-val"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Calibration Frequency
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    id="edit-freq-val"
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={frequencyValue}
                    onChange={(e) => setFrequencyValue(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-24 rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                  />
                  <div className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
                    {(['Months', 'Years'] as CalibrationFrequencyUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setFrequencyUnit(u)}
                        className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                          frequencyUnit === u
                            ? 'bg-[#0F294A] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <span className="font-medium text-slate-700">Recalculated Next Due Date</span>
                <span className="font-mono text-sm font-semibold text-[#0F294A] tabular-nums">
                  {formatDisplayDate(previewNextDue)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={duplicateWarning}
                  className="rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163761] disabled:opacity-50"
                >
                  Save Changes
                </button>
              </div>
            </form>
          ) : (
            /* Read-Only Metadata Summary Grid */
            <section aria-label="Instrument specifications">
              <h3 className="text-xs font-semibold text-slate-500 mb-3">
                Instrument Specifications
              </h3>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 border-t border-b border-slate-200 py-4 text-sm">
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Item / Machine Used On</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {instrument.itemOrMachine}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-slate-500">Measurement Parameter</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                    {formatMeasurementParameter(instrument.measurementParameter)}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-slate-500">Calibration Frequency</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                    Every {formatFrequency(instrument.calibrationFrequencyValue, instrument.calibrationFrequencyUnit)}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-slate-500">Issued Date</dt>
                  <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
                    {formatDisplayDate(instrument.issuedDate)}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-slate-500">Last Calibrated</dt>
                  <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
                    {formatDisplayDate(instrument.lastCalibrationDate)}
                  </dd>
                </div>

                <div className="sm:col-span-2 flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Calendar className="h-4 w-4 text-slate-500" />
                    <span>Next Due Calibration Date</span>
                  </span>
                  <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                    {formatDisplayDate(instrument.nextDueCalibrationDate)}
                  </span>
                </div>
              </dl>
            </section>
          )}

          {/* Calibration History Log */}
          <section aria-label="Calibration history log">
            <div className="flex items-center justify-between mb-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                <History className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>Calibration History Log</span>
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {instrument.calibrationHistory.length}{' '}
                {instrument.calibrationHistory.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            {instrument.calibrationHistory.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                No calibration records logged yet.
              </div>
            ) : (
              <ol className="divide-y divide-slate-200 border border-slate-200 rounded-md bg-white">
                {instrument.calibrationHistory.map((record) => (
                  <li key={record.id} className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatDisplayDate(record.date)}
                      </span>
                      <CalibrationResultBadge status={record.status} />
                    </div>
                    <div className="mt-1.5 text-xs text-slate-600">
                      <span className="text-slate-500">Calibrated by: </span>
                      <span className="font-medium text-slate-800">
                        {record.calibratedBy}
                      </span>
                    </div>
                    {record.remarks && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {record.remarks}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

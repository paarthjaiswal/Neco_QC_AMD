import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CalendarCheck, X } from 'lucide-react';
import {
  CALIBRATION_LOG_STATUSES,
  type CalibrationLogStatus,
  type Instrument,
} from '../types/instrument';
import {
  calculateNextDueDate,
  formatDisplayDate,
  formatFrequency,
  formatMeasurementParameter,
  getTodayIso,
} from '../utils/dateUtils';

interface LogCalibrationModalProps {
  instrument: Instrument | null;
  technicianSuggestions: string[];
  onClose: () => void;
  onSubmit: (
    instrumentId: string,
    payload: {
      date: string;
      status: CalibrationLogStatus;
      calibratedBy: string;
      remarks: string;
    }
  ) => void;
}

export function LogCalibrationModal({
  instrument,
  technicianSuggestions,
  onClose,
  onSubmit,
}: LogCalibrationModalProps) {
  const [date, setDate] = useState(getTodayIso());
  const [status, setStatus] = useState<CalibrationLogStatus>('Pass');
  const [calibratedBy, setCalibratedBy] = useState('');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (instrument) {
      setDate(getTodayIso());
      setStatus('Pass');
      setCalibratedBy('');
      setRemarks('');
      setError('');
    }
  }, [instrument]);

  useEffect(() => {
    if (!instrument) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [instrument, onClose]);

  if (!instrument) return null;

  const calculatedNextDue =
    status === 'Fail / Out of Service'
      ? instrument.nextDueCalibrationDate
      : calculateNextDueDate(
          date,
          instrument.calibrationFrequencyValue,
          instrument.calibrationFrequencyUnit
        );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!date) {
      setError('Calibration date is required.');
      return;
    }
    if (!calibratedBy.trim()) {
      setError('Technician name (Calibrated By) is required.');
      return;
    }

    onSubmit(instrument.id, {
      date,
      status,
      calibratedBy: calibratedBy.trim(),
      remarks: remarks.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-calibration-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="log-calibration-title"
              className="text-base font-bold text-[#0F172A]"
            >
              Log Calibration Result
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              <span className="font-mono font-semibold text-[#0F294A]">
                {instrument.instrumentId}
              </span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{instrument.category}</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                /
              </span>
              <span>{instrument.subCategory}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Instrument Context Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3 text-xs text-slate-600">
          <div>
            <span className="text-slate-500">Item / Machine: </span>
            <span className="font-medium text-slate-900">{instrument.itemOrMachine}</span>
          </div>
          <div className="font-mono tabular-nums text-slate-700">
            {formatMeasurementParameter(instrument.measurementParameter)}
            <span className="mx-1.5 text-slate-300">|</span>
            Every {formatFrequency(instrument.calibrationFrequencyValue, instrument.calibrationFrequencyUnit)}
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* Field 1: Calibration Date */}
          <div>
            <label
              htmlFor="cal-date"
              className="block text-xs font-semibold text-slate-700"
            >
              Calibration Date <span className="text-red-600">*</span>
            </label>
            <div className="mt-1.5 flex items-center gap-3">
              <input
                id="cal-date"
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setError('');
                }}
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0F294A]"
              />
              <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
                {formatDisplayDate(date)}
              </span>
            </div>
          </div>

          {/* Field 2: Calibration Status */}
          <fieldset>
            <legend className="block text-xs font-semibold text-slate-700">
              Calibration Status <span className="text-red-600">*</span>
            </legend>
            <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
              {CALIBRATION_LOG_STATUSES.map((option) => {
                const selected = status === option;
                let activeClass =
                  'border-[#0F294A] bg-[#EEF4FA] text-[#0F294A] font-semibold';
                if (selected && option === 'Pass') {
                  activeClass =
                    'border-emerald-600 bg-emerald-50 text-emerald-900 font-semibold';
                } else if (selected && option === 'Adjusted & Pass') {
                  activeClass =
                    'border-amber-600 bg-amber-50 text-amber-900 font-semibold';
                } else if (selected && option === 'Fail / Out of Service') {
                  activeClass =
                    'border-red-600 bg-red-50 text-red-900 font-semibold';
                }

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setStatus(option)}
                    aria-pressed={selected}
                    className={`rounded-md border px-3 py-2 text-xs text-center transition-colors ${
                      selected
                        ? activeClass
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Field 3: Calibrated By */}
          <div>
            <label
              htmlFor="cal-by"
              className="block text-xs font-semibold text-slate-700"
            >
              Calibrated By (Technician / Lab) <span className="text-red-600">*</span>
            </label>
            <input
              id="cal-by"
              type="text"
              required
              list="technician-suggestions"
              placeholder="e.g., R. Kulkarni or NABL External Lab"
              value={calibratedBy}
              onChange={(e) => {
                setCalibratedBy(e.target.value);
                setError('');
              }}
              className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A]"
            />
            <datalist id="technician-suggestions">
              {technicianSuggestions.map((tech) => (
                <option key={tech} value={tech} />
              ))}
            </datalist>
          </div>

          {/* Field 4: Remarks */}
          <div>
            <label
              htmlFor="cal-remarks"
              className="block text-xs font-semibold text-slate-700"
            >
              Remarks
            </label>
            <textarea
              id="cal-remarks"
              rows={3}
              placeholder="Observed readings, adjustments performed, or reason for rejection..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A]"
            />
          </div>

          {/* Live Next-Due Schedule Impact Callout */}
          {status === 'Fail / Out of Service' ? (
            <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <div>
                <span className="font-semibold">Out-of-Service Hold: </span>
                This instrument will remain flagged as <strong>Out of Service</strong> on the
                Calibration Due Dashboard until a passing re-calibration is logged.
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-2 font-medium text-slate-700">
                <CalendarCheck className="h-4 w-4 text-[#0F294A]" />
                <span>Auto-Calculated Next Due Date</span>
              </span>
              <span className="font-mono text-sm font-semibold text-[#0F294A] tabular-nums">
                {formatDisplayDate(calculatedNextDue)}
              </span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163761] transition-colors"
            >
              Record Calibration
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { InstrumentInput } from '../types/instrument';
import {
  downloadSampleCsvTemplate,
  parseInstrumentsCsv,
  type CsvImportParseResult,
} from '../utils/csvUtils';

interface CsvImportModalProps {
  open: boolean;
  existingInstrumentIds: Set<string>;
  onClose: () => void;
  onImport: (rows: InstrumentInput[]) => void;
}

export function CsvImportModal({
  open,
  existingInstrumentIds,
  onClose,
  onImport,
}: CsvImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [parseResult, setParseResult] = useState<CsvImportParseResult | null>(null);

  useEffect(() => {
    if (open) {
      setFileName('');
      setParseResult(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseInstrumentsCsv(content, existingInstrumentIds);
      setParseResult(parsed);
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!parseResult || parseResult.validRows.length === 0) return;
    onImport(parseResult.validRows);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="csv-import-title" className="text-base font-bold text-[#0F172A]">
              Bulk Import Instruments via CSV
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Migrate existing calibration logs from spreadsheets with automatic due-date calculation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close import modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          {/* Step 1: Template Download */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-700">
              <FileSpreadsheet className="h-4 w-4 text-[#0F294A] shrink-0" />
              <span>
                Need the expected column layout? Download the sample CSV template first.
              </span>
            </div>
            <button
              type="button"
              onClick={downloadSampleCsvTemplate}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Sample Template</span>
            </button>
          </div>

          {/* Step 2: File Upload */}
          <div>
            <input
              ref={fileInputRef}
              id="csv-file-upload"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="sr-only"
            />
            <label
              htmlFor="csv-file-upload"
              className="flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed border-slate-300 bg-white px-6 py-7 text-center hover:border-[#0F294A] hover:bg-slate-50 transition-colors"
            >
              <Upload className="h-6 w-6 text-slate-500" />
              <span className="mt-2 text-sm font-semibold text-slate-800">
                {fileName ? fileName : 'Choose a .csv file to validate'}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Required columns: Instrument ID, Category, Sub-Category, Item / Machine, Frequency Value, Frequency Unit (Months / Years)
              </span>
            </label>
          </div>

          {/* Step 3: Validation Preview */}
          {parseResult && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Ready to Import</span>
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-emerald-900 tabular-nums">
                    {parseResult.validRows.length}
                  </div>
                </div>

                <div
                  className={`rounded-md border px-4 py-3 ${
                    parseResult.errors.length > 0
                      ? 'border-red-200 bg-red-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div
                    className={`flex items-center gap-1.5 text-xs font-semibold ${
                      parseResult.errors.length > 0 ? 'text-red-800' : 'text-slate-600'
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4" />
                    <span>Skipped / Errors</span>
                  </div>
                  <div
                    className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                      parseResult.errors.length > 0 ? 'text-red-900' : 'text-slate-800'
                    }`}
                  >
                    {parseResult.errors.length}
                  </div>
                </div>
              </div>

              {parseResult.errors.length > 0 && (
                <div className="max-h-40 overflow-y-auto rounded-md border border-red-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-red-50 text-red-900 border-b border-red-200">
                      <tr>
                        <th className="px-3 py-2 font-semibold w-16">Row</th>
                        <th className="px-3 py-2 font-semibold w-32">Instrument ID</th>
                        <th className="px-3 py-2 font-semibold">Validation Issue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parseResult.errors.map((err, idx) => (
                        <tr key={`${err.rowNumber}-${idx}`}>
                          <td className="px-3 py-2 font-mono text-slate-600">
                            {err.rowNumber}
                          </td>
                          <td className="px-3 py-2 font-mono font-medium text-slate-900">
                            {err.instrumentId}
                          </td>
                          <td className="px-3 py-2 text-red-700">{err.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!parseResult || parseResult.validRows.length === 0}
            onClick={handleConfirmImport}
            className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163761] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Import {parseResult ? parseResult.validRows.length : 0} Instruments
          </button>
        </div>
      </div>
    </div>
  );
}

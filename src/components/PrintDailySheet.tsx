import type { Instrument } from '../types/instrument';
import {
  formatDisplayDate,
  formatMeasurementParameter,
  getInstrumentUrgency,
  getTodayIso,
} from '../utils/dateUtils';

interface PrintDailySheetProps {
  instruments: Instrument[];
  scopeLabel: string;
}

export function PrintDailySheet({ instruments, scopeLabel }: PrintDailySheetProps) {
  const todayFormatted = formatDisplayDate(getTodayIso());

  return (
    <section className="print-only text-black bg-white">
      {/* Print Header */}
      <div className="border-b-2 border-black pb-3 mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            CalibTrack QC — Shop-Floor Calibration Checklist
          </h1>
          <p className="text-xs mt-1">
            Scope: <span className="font-semibold">{scopeLabel}</span>
            <span className="mx-2">|</span>
            Instruments Listed:{' '}
            <span className="font-mono font-semibold">{instruments.length}</span>
          </p>
        </div>
        <div className="text-right text-xs">
          <div>
            Print Date: <span className="font-mono font-semibold">{todayFormatted}</span>
          </div>
          <div className="mt-1">QC Supervisor Sign: _______________________</div>
        </div>
      </div>

      {/* Compact Checklist Table with Technician Sign-Off Columns */}
      <table className="w-full border border-black text-left text-[11px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1.5 w-8 text-center">#</th>
            <th className="border border-black px-2 py-1.5 w-28">Instrument ID</th>
            <th className="border border-black px-2 py-1.5">Category / Sub-Category</th>
            <th className="border border-black px-2 py-1.5">Item / Machine</th>
            <th className="border border-black px-2 py-1.5 w-28">Range &amp; Unit</th>
            <th className="border border-black px-2 py-1.5 w-28">Next Due / Status</th>
            <th className="border border-black px-2 py-1.5 w-28">Result (P / Adj / F)</th>
            <th className="border border-black px-2 py-1.5 w-24">Tech Sign</th>
            <th className="border border-black px-2 py-1.5 w-36">Remarks</th>
          </tr>
        </thead>
        <tbody>
          {instruments.length === 0 ? (
            <tr>
              <td
                colSpan={9}
                className="border border-black px-3 py-6 text-center text-xs"
              >
                No instruments due under current filter selection.
              </td>
            </tr>
          ) : (
            instruments.map((inst, index) => {
              const urgency = getInstrumentUrgency(inst);
              return (
                <tr key={inst.id}>
                  <td className="border border-black px-2 py-2 text-center font-mono">
                    {index + 1}
                  </td>
                  <td className="border border-black px-2 py-2 font-mono font-semibold">
                    {inst.instrumentId}
                  </td>
                  <td className="border border-black px-2 py-2">
                    <div className="font-semibold">{inst.subCategory}</div>
                    <div className="text-[10px] text-slate-700">{inst.category}</div>
                  </td>
                  <td className="border border-black px-2 py-2">{inst.itemOrMachine}</td>
                  <td className="border border-black px-2 py-2 font-mono">
                    {formatMeasurementParameter(inst.measurementParameter)}
                  </td>
                  <td className="border border-black px-2 py-2">
                    <div className="font-mono font-semibold">
                      {formatDisplayDate(inst.nextDueCalibrationDate)}
                    </div>
                    <div className="text-[10px] font-semibold">{urgency.label}</div>
                  </td>
                  <td className="border border-black px-2 py-2 text-[10px] text-slate-600">
                    [ ] P &nbsp;[ ] Adj &nbsp;[ ] F
                  </td>
                  <td className="border border-black px-2 py-2" />
                  <td className="border border-black px-2 py-2" />
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      <div className="mt-4 flex items-center justify-between text-[10px] text-slate-700">
        <span>
          Legend: P = Pass, Adj = Adjusted &amp; Pass, F = Fail / Out of Service (Quarantine immediately)
        </span>
        <span>CalibTrack QC Digital Register Printout</span>
      </div>
    </section>
  );
}

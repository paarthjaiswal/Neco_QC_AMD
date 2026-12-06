import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Database,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  INSTRUMENT_CATEGORIES,
  type Instrument,
  type InstrumentCategory,
  type UrgencyStatus,
} from '../types/instrument';
import {
  formatDisplayDate,
  formatFrequency,
  formatMeasurementParameter,
  getInstrumentUrgency,
} from '../utils/dateUtils';
import { UrgencyBadge } from '../components/UrgencyBadge';

type SortField =
  | 'nextDueCalibrationDate'
  | 'instrumentId'
  | 'category'
  | 'itemOrMachine';
type SortDirection = 'asc' | 'desc';

interface AllInstrumentsRegistryPageProps {
  instruments: Instrument[];
  onSelectInstrument: (instrument: Instrument) => void;
  onLogCalibration: (instrument: Instrument) => void;
  onFilteredInstrumentsChange: (filtered: Instrument[]) => void;
  onNavigateToAdd: () => void;
}

export function AllInstrumentsRegistryPage({
  instruments,
  onSelectInstrument,
  onLogCalibration,
  onFilteredInstrumentsChange,
  onNavigateToAdd,
}: AllInstrumentsRegistryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<InstrumentCategory | 'ALL'>('ALL');
  const [machineFilter, setMachineFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<UrgencyStatus | 'ALL'>('ALL');
  const [sortField, setSortField] = useState<SortField>('nextDueCalibrationDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const uniqueMachines = useMemo(() => {
    const set = new Set<string>();
    for (const inst of instruments) {
      if (inst.itemOrMachine.trim()) set.add(inst.itemOrMachine.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [instruments]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = instruments
      .map((instrument) => ({
        instrument,
        urgency: getInstrumentUrgency(instrument),
      }))
      .filter(({ instrument, urgency }) => {
        if (categoryFilter !== 'ALL' && instrument.category !== categoryFilter) {
          return false;
        }
        if (machineFilter !== 'ALL' && instrument.itemOrMachine !== machineFilter) {
          return false;
        }
        if (statusFilter !== 'ALL' && urgency.status !== statusFilter) {
          return false;
        }
        if (q) {
          const hay = `${instrument.instrumentId} ${instrument.category} ${instrument.subCategory} ${instrument.itemOrMachine} ${instrument.measurementParameter.rangeOrSpec}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    matched.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'nextDueCalibrationDate') {
        cmp = a.instrument.nextDueCalibrationDate.localeCompare(
          b.instrument.nextDueCalibrationDate
        );
      } else if (sortField === 'instrumentId') {
        cmp = a.instrument.instrumentId.localeCompare(b.instrument.instrumentId);
      } else if (sortField === 'category') {
        cmp =
          a.instrument.category.localeCompare(b.instrument.category) ||
          a.instrument.subCategory.localeCompare(b.instrument.subCategory);
      } else if (sortField === 'itemOrMachine') {
        cmp = a.instrument.itemOrMachine.localeCompare(b.instrument.itemOrMachine);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return matched;
  }, [
    instruments,
    searchQuery,
    categoryFilter,
    machineFilter,
    statusFilter,
    sortField,
    sortDirection,
  ]);

  // Keep parent informed so Header "Export CSV" exports the exact filtered view
  useEffect(() => {
    onFilteredInstrumentsChange(filteredAndSorted.map((item) => item.instrument));
  }, [filteredAndSorted, onFilteredInstrumentsChange]);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
  }, [searchQuery, categoryFilter, machineFilter, statusFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedRows = filteredAndSorted.slice(startIdx, startIdx + pageSize);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#0F294A]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#0F294A]" aria-hidden="true" />
    );
  };

  const hasFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'ALL' ||
    machineFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setMachineFilter('ALL');
    setStatusFilter('ALL');
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      {/* Multi-Column Filter Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-5">
        <div className="relative flex-1 min-w-[230px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search master instrument registry"
            placeholder="Search Instrument ID, Sub-Category, Spec, or Machine..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as InstrumentCategory | 'ALL')
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            <option value="ALL">All Categories</option>
            {INSTRUMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by item or machine"
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="max-w-[240px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            <option value="ALL">All Items / Machines</option>
            {uniqueMachines.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by calibration status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as UrgencyStatus | 'ALL')}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            <option value="ALL">All Statuses</option>
            <option value="out_of_service">Out of Service</option>
            <option value="overdue">Overdue</option>
            <option value="due_today">Due Today</option>
            <option value="due_this_week">Due This Week</option>
            <option value="valid">Valid / Active</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Master Sortable Table */}
      {filteredAndSorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 border border-slate-200">
            <Database className="h-6 w-6" aria-hidden="true" />
          </span>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            {instruments.length === 0
              ? 'No instruments registered yet'
              : 'No instruments match your filters'}
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            {instruments.length === 0
              ? 'Add your first inspection instrument or import a CSV spreadsheet to populate the master directory.'
              : 'Reset or widen your filters to view instruments in the master directory.'}
          </p>
          {instruments.length === 0 ? (
            <button
              type="button"
              onClick={onNavigateToAdd}
              className="mt-4 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163761]"
            >
              Register First Instrument
            </button>
          ) : (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('instrumentId')}
                      className="inline-flex items-center gap-1.5 hover:text-[#0F294A]"
                    >
                      <span>Instrument ID</span>
                      {renderSortIcon('instrumentId')}
                    </button>
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="inline-flex items-center gap-1.5 hover:text-[#0F294A]"
                    >
                      <span>Category &amp; Sub-Category</span>
                      {renderSortIcon('category')}
                    </button>
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('itemOrMachine')}
                      className="inline-flex items-center gap-1.5 hover:text-[#0F294A]"
                    >
                      <span>Item / Machine</span>
                      {renderSortIcon('itemOrMachine')}
                    </button>
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">Spec &amp; Unit</th>
                  <th className="px-4 py-3 whitespace-nowrap">Interval</th>
                  <th className="px-4 py-3 whitespace-nowrap">Last Calibrated</th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('nextDueCalibrationDate')}
                      className="inline-flex items-center gap-1.5 hover:text-[#0F294A]"
                    >
                      <span>Next Due Date</span>
                      {renderSortIcon('nextDueCalibrationDate')}
                    </button>
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedRows.map(({ instrument, urgency }) => (
                  <tr
                    key={instrument.id}
                    onClick={() => onSelectInstrument(instrument)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectInstrument(instrument);
                      }
                    }}
                    className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                  >
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-sm font-semibold text-[#0F294A]">
                      {instrument.instrumentId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {instrument.subCategory}
                      </div>
                      <div className="text-xs text-slate-500">{instrument.category}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-800 max-w-[230px]">
                      <div className="truncate" title={instrument.itemOrMachine}>
                        {instrument.itemOrMachine}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {formatMeasurementParameter(instrument.measurementParameter)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatFrequency(
                        instrument.calibrationFrequencyValue,
                        instrument.calibrationFrequencyUnit
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDisplayDate(instrument.lastCalibrationDate)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {formatDisplayDate(instrument.nextDueCalibrationDate)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <UrgencyBadge urgency={urgency} />
                    </td>
                    <td
                      className="px-4 py-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onLogCalibration(instrument)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0F294A] hover:text-[#0F294A] transition-colors whitespace-nowrap"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Log</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-5 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-3">
              <span className="tabular-nums">
                Showing{' '}
                <strong className="text-slate-900">
                  {startIdx + 1}–{Math.min(startIdx + pageSize, filteredAndSorted.length)}
                </strong>{' '}
                of <strong className="text-slate-900">{filteredAndSorted.length}</strong>{' '}
                instruments
              </span>

              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
              >
                <option value={15}>15 / page</option>
                <option value={30}>30 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="px-2 font-mono tabular-nums">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

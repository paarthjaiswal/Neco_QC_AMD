import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  INSTRUMENT_CATEGORIES,
  type DashboardUrgencyTab,
  type Instrument,
  type InstrumentCategory,
} from '../types/instrument';
import {
  formatDisplayDate,
  formatMeasurementParameter,
  getInstrumentUrgency,
} from '../utils/dateUtils';
import { PrintDailySheet } from '../components/PrintDailySheet';
import { UrgencyBadge } from '../components/UrgencyBadge';

interface CalibrationDueDashboardProps {
  instruments: Instrument[];
  onLogCalibration: (instrument: Instrument) => void;
  onInspectInstrument: (instrument: Instrument) => void;
  onNavigateToRegistry: () => void;
}

export function CalibrationDueDashboard({
  instruments,
  onLogCalibration,
  onInspectInstrument,
  onNavigateToRegistry,
}: CalibrationDueDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardUrgencyTab>('all_due');
  const [categoryFilter, setCategoryFilter] = useState<InstrumentCategory | 'ALL'>('ALL');
  const [machineFilter, setMachineFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Enrich instruments with live urgency
  const enriched = useMemo(() => {
    return instruments.map((instrument) => ({
      instrument,
      urgency: getInstrumentUrgency(instrument),
    }));
  }, [instruments]);

  // KPI metrics across the full dataset
  const metrics = useMemo(() => {
    let overdue = 0;
    let outOfService = 0;
    let dueToday = 0;
    let dueThisWeek = 0;

    for (const item of enriched) {
      if (item.urgency.status === 'out_of_service') {
        outOfService++;
        overdue++;
      } else if (item.urgency.status === 'overdue') {
        overdue++;
      } else if (item.urgency.status === 'due_today') {
        dueToday++;
      } else if (item.urgency.status === 'due_this_week') {
        dueThisWeek++;
      }
    }

    return {
      overdue,
      outOfService,
      dueToday,
      dueThisWeek,
      allDue: overdue + dueToday + dueThisWeek,
      total: instruments.length,
    };
  }, [enriched, instruments.length]);

  // Unique Item/Machine dropdown options
  const uniqueMachines = useMemo(() => {
    const set = new Set<string>();
    for (const inst of instruments) {
      if (inst.itemOrMachine.trim()) set.add(inst.itemOrMachine.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [instruments]);

  // Apply urgency tab, category, machine, and search filters
  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return enriched
      .filter(({ instrument, urgency }) => {
        // Urgency filter
        if (activeTab === 'all_due' && !urgency.isActionRequired) return false;
        if (
          activeTab === 'overdue' &&
          urgency.status !== 'overdue' &&
          urgency.status !== 'out_of_service'
        ) {
          return false;
        }
        if (activeTab === 'due_today' && urgency.status !== 'due_today') return false;
        if (activeTab === 'due_this_week' && urgency.status !== 'due_this_week') return false;

        // Category filter
        if (categoryFilter !== 'ALL' && instrument.category !== categoryFilter) {
          return false;
        }

        // Item / Machine filter
        if (machineFilter !== 'ALL' && instrument.itemOrMachine !== machineFilter) {
          return false;
        }

        // Search box
        if (query) {
          const hay = `${instrument.instrumentId} ${instrument.subCategory} ${instrument.itemOrMachine} ${instrument.category}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (a.urgency.sortRank !== b.urgency.sortRank) {
          return a.urgency.sortRank - b.urgency.sortRank;
        }
        if (a.urgency.daysDelta !== b.urgency.daysDelta) {
          return a.urgency.daysDelta - b.urgency.daysDelta;
        }
        return a.instrument.instrumentId.localeCompare(b.instrument.instrumentId);
      });
  }, [enriched, activeTab, categoryFilter, machineFilter, searchQuery]);

  const hasSecondaryFilters =
    categoryFilter !== 'ALL' || machineFilter !== 'ALL' || searchQuery.trim() !== '';

  const resetFilters = () => {
    setCategoryFilter('ALL');
    setMachineFilter('ALL');
    setSearchQuery('');
  };

  const tabLabels: Record<DashboardUrgencyTab, string> = {
    all_due: 'All Due (Overdue + Today + This Week)',
    overdue: 'Overdue / Out of Service',
    due_today: 'Due Today',
    due_this_week: 'Due This Week (Next 7 Days)',
  };

  const printScopeLabel = [
    tabLabels[activeTab],
    categoryFilter !== 'ALL' ? `Category: ${categoryFilter}` : null,
    machineFilter !== 'ALL' ? `Machine: ${machineFilter}` : null,
    searchQuery.trim() ? `Search: "${searchQuery.trim()}"` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const emptyMessageMap: Record<DashboardUrgencyTab, string> = {
    all_due: 'All caught up! No instruments are overdue or due within the next 7 days.',
    overdue: 'All caught up! Zero overdue or out-of-service instruments.',
    due_today: 'All caught up! No instruments due today.',
    due_this_week: 'No instruments scheduled for calibration over the next 7 days.',
  };

  return (
    <>
      <div className="space-y-6 no-print">
        {/* Top KPI Summary Strip — 4 Clickable Cards */}
        <section aria-label="Calibration status summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Overdue */}
          <button
            type="button"
            onClick={() => setActiveTab('overdue')}
            className={`group rounded-lg border bg-white p-5 text-left transition-colors ${
              activeTab === 'overdue'
                ? 'border-red-600 ring-1 ring-red-600'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Overdue{metrics.outOfService > 0 ? ' / Hold' : ''}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-red-50 text-red-700">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 font-mono text-3xl font-bold tracking-tight text-red-700 tabular-nums">
              {metrics.overdue}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {metrics.outOfService > 0
                ? `Includes ${metrics.outOfService} Out of Service`
                : 'Immediate calibration required'}
            </p>
          </button>

          {/* Card 2: Due Today */}
          <button
            type="button"
            onClick={() => setActiveTab('due_today')}
            className={`group rounded-lg border bg-white p-5 text-left transition-colors ${
              activeTab === 'due_today'
                ? 'border-orange-600 ring-1 ring-orange-600'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">Due Today</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-50 text-orange-700">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 font-mono text-3xl font-bold tracking-tight text-orange-700 tabular-nums">
              {metrics.dueToday}
            </div>
            <p className="mt-1 text-xs text-slate-500">Scheduled before end of shift</p>
          </button>

          {/* Card 3: Due This Week */}
          <button
            type="button"
            onClick={() => setActiveTab('due_this_week')}
            className={`group rounded-lg border bg-white p-5 text-left transition-colors ${
              activeTab === 'due_this_week'
                ? 'border-amber-600 ring-1 ring-amber-600'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">Due This Week</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-50 text-amber-700">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 font-mono text-3xl font-bold tracking-tight text-amber-800 tabular-nums">
              {metrics.dueThisWeek}
            </div>
            <p className="mt-1 text-xs text-slate-500">Upcoming within next 7 days</p>
          </button>

          {/* Card 4: Total Instruments Logged */}
          <button
            type="button"
            onClick={onNavigateToRegistry}
            className="group rounded-lg border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#0F294A]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Total Instruments Logged
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#EEF4FA] text-[#0F294A]">
                <Database className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 font-mono text-3xl font-bold tracking-tight text-[#0F172A] tabular-nums">
              {metrics.total}
            </div>
            <p className="mt-1 text-xs text-slate-500 group-hover:text-[#0F294A]">
              View full master registry →
            </p>
          </button>
        </section>

        {/* Actionable Due Panel (Filter Bar + Table) */}
        <section className="rounded-lg border border-slate-200 bg-white">
          {/* Quick Urgency Tabs */}
          <div className="border-b border-slate-200 px-4 pt-3 sm:px-5">
            <div
              role="tablist"
              aria-label="Calibration urgency filters"
              className="flex flex-wrap items-center gap-1"
            >
              {(
                [
                  { id: 'all_due', label: 'All Due', count: metrics.allDue },
                  { id: 'overdue', label: 'Overdue', count: metrics.overdue },
                  { id: 'due_today', label: 'Due Today', count: metrics.dueToday },
                  { id: 'due_this_week', label: 'Due This Week', count: metrics.dueThisWeek },
                ] as const
              ).map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-[#0F294A] text-[#0F294A] font-semibold'
                        : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-xs tabular-nums ${
                        isSelected
                          ? 'bg-[#EEF4FA] text-[#0F294A] font-semibold'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search & Dropdown Filters */}
          <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-5">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search due instruments"
                placeholder="Search by Instrument ID, Sub-Category, or Machine..."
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
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#0F294A]"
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
                className="max-w-[260px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#0F294A]"
              >
                <option value="ALL">All Items / Machines</option>
                {uniqueMachines.map((machine) => (
                  <option key={machine} value={machine}>
                    {machine}
                  </option>
                ))}
              </select>

              {hasSecondaryFilters && (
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

          {/* Actionable Due Table */}
          {filteredRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                {hasSecondaryFilters
                  ? 'No matching due instruments'
                  : emptyMessageMap[activeTab]}
              </h3>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                {hasSecondaryFilters
                  ? 'Try adjusting your category, machine, or search filter criteria.'
                  : 'Every instrument in this window is current. Use the tabs above or inspect the full master registry.'}
              </p>
              {hasSecondaryFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear Active Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 whitespace-nowrap">Instrument ID</th>
                    <th className="px-4 py-3 whitespace-nowrap">Category &amp; Sub-Category</th>
                    <th className="px-4 py-3 whitespace-nowrap">Item / Machine</th>
                    <th className="px-4 py-3 whitespace-nowrap">Spec &amp; Unit</th>
                    <th className="px-4 py-3 whitespace-nowrap">Last Calibrated</th>
                    <th className="px-4 py-3 whitespace-nowrap">Next Due Date</th>
                    <th className="px-4 py-3 whitespace-nowrap">Urgency Status</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRows.map(({ instrument, urgency }) => (
                    <tr
                      key={instrument.id}
                      className="hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectInstrument(instrument)}
                          className="font-mono text-sm font-semibold text-[#0F294A] hover:underline text-left"
                        >
                          {instrument.instrumentId}
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {instrument.subCategory}
                        </div>
                        <div className="text-xs text-slate-500">
                          {instrument.category}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-800 max-w-[240px]">
                        <div className="truncate" title={instrument.itemOrMachine}>
                          {instrument.itemOrMachine}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                        {formatMeasurementParameter(instrument.measurementParameter)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDisplayDate(instrument.lastCalibrationDate)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {formatDisplayDate(instrument.nextDueCalibrationDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <UrgencyBadge urgency={urgency} />
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onLogCalibration(instrument)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163761] transition-colors whitespace-nowrap"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Log Calibration</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Subtle Footer Count */}
          {filteredRows.length > 0 && (
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/50 px-5 py-2.5 text-xs text-slate-500">
              <span className="tabular-nums">
                Showing <strong className="text-slate-700">{filteredRows.length}</strong>{' '}
                {filteredRows.length === 1 ? 'instrument' : 'instruments'} requiring action
              </span>
              <span>Click any Instrument ID to view calibration history</span>
            </div>
          )}
        </section>
      </div>

      {/* Print-only shop-floor checklist reflecting current filtered due rows */}
      <PrintDailySheet
        instruments={filteredRows.map((row) => row.instrument)}
        scopeLabel={printScopeLabel}
      />
    </>
  );
}

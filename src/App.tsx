import { useCallback, useMemo, useState } from 'react';
import { Download, PlusCircle, Printer, Upload } from 'lucide-react';
import type {
  AppRoute,
  CalibrationLogStatus,
  Instrument,
  InstrumentCategory,
  InstrumentInput,
  SubCategoryMap,
} from './types/instrument';
import { instrumentService } from './services/instrumentService';
import { formatDisplayDate, getInstrumentUrgency } from './utils/dateUtils';
import { exportInstrumentsToCsv } from './utils/csvUtils';
import { SidebarLayout } from './components/SidebarLayout';
import { LogCalibrationModal } from './components/LogCalibrationModal';
import { InstrumentDetailDrawer } from './components/InstrumentDetailDrawer';
import { CsvImportModal } from './components/CsvImportModal';
import { ToastContainer, type ToastMessage } from './components/ToastContainer';
import { CalibrationDueDashboard } from './pages/CalibrationDueDashboard';
import { AddInstrumentPage } from './pages/AddInstrumentPage';
import { AllInstrumentsRegistryPage } from './pages/AllInstrumentsRegistryPage';

export default function App() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');
  const [instruments, setInstruments] = useState<Instrument[]>(() =>
    instrumentService.getAllInstruments()
  );
  const [subCategories, setSubCategories] = useState<SubCategoryMap>(() =>
    instrumentService.getSubCategories()
  );

  // Active overlays
  const [logModalInstrumentId, setLogModalInstrumentId] = useState<string | null>(null);
  const [drawerInstrumentId, setDrawerInstrumentId] = useState<string | null>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  // Filtered registry rows for CSV export
  const [registryFiltered, setRegistryFiltered] = useState<Instrument[]>(instruments);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshData = useCallback(() => {
    setInstruments(instrumentService.getAllInstruments());
    setSubCategories(instrumentService.getSubCategories());
  }, []);

  // Derived sidebar counts
  const { dueCount, overdueCount } = useMemo(() => {
    let due = 0;
    let overdue = 0;
    for (const inst of instruments) {
      const u = getInstrumentUrgency(inst);
      if (u.isActionRequired) due++;
      if (u.status === 'overdue' || u.status === 'out_of_service') overdue++;
    }
    return { dueCount: due, overdueCount: overdue };
  }, [instruments]);

  // Existing machine/item suggestions & technician suggestions
  const existingItemsOrMachines = useMemo(() => {
    const set = new Set<string>();
    for (const inst of instruments) {
      if (inst.itemOrMachine.trim()) set.add(inst.itemOrMachine.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [instruments]);

  const technicianSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const inst of instruments) {
      for (const rec of inst.calibrationHistory) {
        const name = rec.calibratedBy.trim();
        if (
          name &&
          name !== 'Initial Registration' &&
          name !== 'CSV Bulk Import'
        ) {
          set.add(name);
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [instruments]);

  const existingIdSet = useMemo(
    () => new Set(instruments.map((inst) => inst.instrumentId)),
    [instruments]
  );

  const isDuplicateId = useCallback(
    (instrumentId: string, excludeId?: string) =>
      instrumentService.isInstrumentIdDuplicate(instrumentId, excludeId),
    // Re-evaluate whenever instruments list changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [instruments]
  );

  const logModalInstrument = useMemo(
    () => instruments.find((i) => i.id === logModalInstrumentId) ?? null,
    [instruments, logModalInstrumentId]
  );

  const drawerInstrument = useMemo(
    () => instruments.find((i) => i.id === drawerInstrumentId) ?? null,
    [instruments, drawerInstrumentId]
  );

  // Handlers
  const handleAddCustomSubCategory = useCallback(
    (category: InstrumentCategory, subCategory: string) => {
      const updated = instrumentService.addCustomSubCategory(category, subCategory);
      setSubCategories(updated);
      pushToast(
        'info',
        'Sub-category saved',
        `Added "${subCategory}" under ${category}.`
      );
    },
    [pushToast]
  );

  const handleCreateInstrument = useCallback(
    (input: InstrumentInput, addAnother: boolean) => {
      try {
        const created = instrumentService.createInstrument(input);
        refreshData();
        pushToast(
          'success',
          `Registered ${created.instrumentId}`,
          `Next due: ${formatDisplayDate(created.nextDueCalibrationDate)}`
        );
        if (!addAnother) {
          setActiveRoute('registry');
        }
      } catch (err) {
        pushToast(
          'error',
          'Could not register instrument',
          err instanceof Error ? err.message : 'Please check form fields.'
        );
      }
    },
    [pushToast, refreshData]
  );

  const handleUpdateInstrument = useCallback(
    (id: string, input: InstrumentInput) => {
      try {
        const updated = instrumentService.updateInstrument(id, input);
        refreshData();
        pushToast(
          'success',
          `Updated ${updated.instrumentId}`,
          `Next due recalculated to ${formatDisplayDate(updated.nextDueCalibrationDate)}.`
        );
      } catch (err) {
        pushToast(
          'error',
          'Update failed',
          err instanceof Error ? err.message : 'Unable to save changes.'
        );
      }
    },
    [pushToast, refreshData]
  );

  const handleDeleteInstrument = useCallback(
    (id: string) => {
      const target = instruments.find((i) => i.id === id);
      instrumentService.deleteInstrument(id);
      setDrawerInstrumentId(null);
      refreshData();
      pushToast(
        'info',
        `Deleted ${target?.instrumentId ?? 'instrument'}`,
        'Removed permanently from the calibration register.'
      );
    },
    [instruments, pushToast, refreshData]
  );

  const handleLogCalibrationSubmit = useCallback(
    (
      id: string,
      payload: {
        date: string;
        status: CalibrationLogStatus;
        calibratedBy: string;
        remarks: string;
      }
    ) => {
      try {
        const updated = instrumentService.logCalibration(id, payload);
        setLogModalInstrumentId(null);
        refreshData();

        if (payload.status === 'Fail / Out of Service') {
          pushToast(
            'error',
            `${updated.instrumentId} flagged Out of Service`,
            'Remains in the Overdue / Action Required queue until passing re-calibration.'
          );
        } else {
          pushToast(
            'success',
            `Calibration logged for ${updated.instrumentId}`,
            `Status: ${payload.status} · Next due: ${formatDisplayDate(updated.nextDueCalibrationDate)}`
          );
        }
      } catch (err) {
        pushToast(
          'error',
          'Calibration log failed',
          err instanceof Error ? err.message : 'Unable to save calibration log.'
        );
      }
    },
    [pushToast, refreshData]
  );

  const handleBulkCsvImport = useCallback(
    (rows: InstrumentInput[]) => {
      const created = instrumentService.bulkCreateInstruments(rows);
      refreshData();
      pushToast(
        'success',
        `Imported ${created.length} instruments`,
        'Due dates calculated and added to the master registry.'
      );
    },
    [pushToast, refreshData]
  );

  const handleExportCsv = useCallback(() => {
    exportInstrumentsToCsv(registryFiltered);
    pushToast(
      'info',
      'CSV Export downloaded',
      `Exported ${registryFiltered.length} ${registryFiltered.length === 1 ? 'instrument' : 'instruments'}.`
    );
  }, [registryFiltered, pushToast]);

  // Page header metadata & contextual actions
  const headerConfig = useMemo(() => {
    if (activeRoute === 'dashboard') {
      return {
        title: 'Calibration Due Dashboard',
        subtitle: 'Immediate visibility into overdue, due-today, and upcoming 7-day calibrations',
        actions: (
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Print Daily Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('register')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163761] transition-colors whitespace-nowrap shrink-0"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Add Instrument</span>
            </button>
          </>
        ),
      };
    }

    if (activeRoute === 'register') {
      return {
        title: 'Add / Register Instrument',
        subtitle: 'Fast shop-floor intake with duplicate protection and live due-date calculation',
        actions: (
          <button
            type="button"
            onClick={() => setActiveRoute('registry')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <span>All Instruments ({instruments.length})</span>
          </button>
        ),
      };
    }

    return {
      title: 'All Instruments Registry',
      subtitle: 'Master directory of all shop-floor gauges, instruments, pressure gauges, and R & R kits',
      actions: (
        <>
          <button
            type="button"
            onClick={() => setCsvImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveRoute('register')}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163761] transition-colors whitespace-nowrap shrink-0"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Add Instrument</span>
          </button>
        </>
      ),
    };
  }, [activeRoute, handleExportCsv, instruments.length]);

  return (
    <>
      <SidebarLayout
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        dueCount={dueCount}
        overdueCount={overdueCount}
        totalCount={instruments.length}
        pageTitle={headerConfig.title}
        pageSubtitle={headerConfig.subtitle}
        headerActions={headerConfig.actions}
      >
        {activeRoute === 'dashboard' && (
          <CalibrationDueDashboard
            instruments={instruments}
            onLogCalibration={(inst) => setLogModalInstrumentId(inst.id)}
            onInspectInstrument={(inst) => setDrawerInstrumentId(inst.id)}
            onNavigateToRegistry={() => setActiveRoute('registry')}
          />
        )}

        {activeRoute === 'register' && (
          <AddInstrumentPage
            subCategories={subCategories}
            existingItemsOrMachines={existingItemsOrMachines}
            isDuplicateId={(id) => isDuplicateId(id)}
            onAddCustomSubCategory={handleAddCustomSubCategory}
            onCreateInstrument={handleCreateInstrument}
          />
        )}

        {activeRoute === 'registry' && (
          <AllInstrumentsRegistryPage
            instruments={instruments}
            onSelectInstrument={(inst) => setDrawerInstrumentId(inst.id)}
            onLogCalibration={(inst) => setLogModalInstrumentId(inst.id)}
            onFilteredInstrumentsChange={setRegistryFiltered}
            onNavigateToAdd={() => setActiveRoute('register')}
          />
        )}
      </SidebarLayout>

      {/* One-Click Log Calibration Modal */}
      <LogCalibrationModal
        instrument={logModalInstrument}
        technicianSuggestions={technicianSuggestions}
        onClose={() => setLogModalInstrumentId(null)}
        onSubmit={handleLogCalibrationSubmit}
      />

      {/* Slide-Over Detail & Edit Drawer */}
      <InstrumentDetailDrawer
        instrument={drawerInstrument}
        subCategories={subCategories}
        existingItemsOrMachines={existingItemsOrMachines}
        isDuplicateId={isDuplicateId}
        onAddCustomSubCategory={handleAddCustomSubCategory}
        onClose={() => setDrawerInstrumentId(null)}
        onLogCalibration={(inst) => setLogModalInstrumentId(inst.id)}
        onUpdate={handleUpdateInstrument}
        onDelete={handleDeleteInstrument}
      />

      {/* Bulk CSV Import Modal */}
      <CsvImportModal
        open={csvImportOpen}
        existingInstrumentIds={existingIdSet}
        onClose={() => setCsvImportOpen(false)}
        onImport={handleBulkCsvImport}
      />

      {/* Confirmation Toasts */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

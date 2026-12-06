import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Wrench,
} from 'lucide-react';
import type { CalibrationLogStatus, UrgencyInfo } from '../types/instrument';

interface UrgencyBadgeProps {
  urgency: UrgencyInfo;
  compact?: boolean;
}

export function UrgencyBadge({ urgency, compact = false }: UrgencyBadgeProps) {
  const styles: Record<
    UrgencyInfo['status'],
    { container: string; icon: typeof AlertTriangle }
  > = {
    out_of_service: {
      container: 'bg-red-100 text-red-900 border-red-300',
      icon: Ban,
    },
    overdue: {
      container: 'bg-red-50 text-red-700 border-red-200',
      icon: AlertTriangle,
    },
    due_today: {
      container: 'bg-orange-50 text-orange-800 border-orange-200',
      icon: Clock,
    },
    due_this_week: {
      container: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: CalendarClock,
    },
    valid: {
      container: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      icon: CheckCircle2,
    },
  };

  const { container, icon: Icon } = styles[urgency.status];
  const text = compact ? urgency.shortLabel : urgency.label;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums ${container}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}

interface CalibrationResultBadgeProps {
  status: CalibrationLogStatus;
}

export function CalibrationResultBadge({ status }: CalibrationResultBadgeProps) {
  if (status === 'Pass') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Pass</span>
      </span>
    );
  }

  if (status === 'Adjusted & Pass') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
        <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Adjusted &amp; Pass</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-900 whitespace-nowrap">
      <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Fail / Out of Service</span>
    </span>
  );
}

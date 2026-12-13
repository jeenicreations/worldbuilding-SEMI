import React, { useEffect, useState } from 'react';
import { UserMinus, X } from 'lucide-react';
import { getMonthMetaFromIso, getTodayIST2026 } from '../utils/calendar2026';

interface ResignModalProps {
  isOpen: boolean;
  employeeLabel: string;
  hasLinkedModules?: boolean;
  defaultDate?: string;
  onClose: () => void;
  onConfirm: (resignedDate: string, alsoResignLinked: boolean) => void;
}

export const ResignModal: React.FC<ResignModalProps> = ({
  isOpen,
  employeeLabel,
  hasLinkedModules = false,
  defaultDate,
  onClose,
  onConfirm,
}) => {
  const [resignedDate, setResignedDate] = useState(defaultDate || getTodayIST2026());
  const [alsoLinked, setAlsoLinked] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setResignedDate(defaultDate || getTodayIST2026());
      setAlsoLinked(true);
    }
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

  const monthMeta = getMonthMetaFromIso(resignedDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(resignedDate, alsoLinked);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teal-600 text-white flex items-center justify-center">
              <UserMinus className="h-4 w-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Move employee to Old Employees?</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-600">
            Archiving <span className="font-semibold text-slate-900">{employeeLabel}</span> to{' '}
            <span className="font-semibold text-teal-700">Old Employees Archive</span>.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Resignation Date (2026)
            </label>
            <input
              type="date"
              min="2026-01-01"
              max="2026-12-31"
              required
              value={resignedDate}
              onChange={(e) => setResignedDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Month-locked rule: Totals through{' '}
              <span className="font-semibold text-slate-700">{monthMeta.fullName} 2026</span> stay intact in
              Grand Totals. Starting the month after, they disappear from active rosters.
            </p>
          </div>

          {hasLinkedModules && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoLinked}
                onChange={(e) => setAlsoLinked(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span className="text-xs text-slate-700">
                Also mark linked Staff HR / Attendance / Daily Earnings records for this Staff ID as resigned
                from {monthMeta.shortName} 2026.
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 cursor-pointer"
            >
              Confirm Resignation
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

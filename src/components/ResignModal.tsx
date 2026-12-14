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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050c]/75 backdrop-blur-md p-4">
      <div className="glass-panel-dark rounded-3xl w-full max-w-md overflow-hidden border border-teal-400/35">
        <div className="px-5 py-4 bg-teal-500/15 border-b border-white/15 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teal-500/30 border border-teal-300/50 text-teal-200 flex items-center justify-center">
              <UserMinus className="h-4 w-4" />
            </div>
            <h3 className="font-display font-bold neon-cyan text-sm sm:text-base">
              Move to Old Employees?
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-200">
            Archiving <span className="font-bold text-white">{employeeLabel}</span> to{' '}
            <span className="font-bold neon-emerald">Old Employees Archive</span>.
          </p>

          <div>
            <label className="block text-xs font-semibold text-teal-200 uppercase tracking-wider mb-1.5">
              Resignation Date (2026)
            </label>
            <input
              type="date"
              min="2026-01-01"
              max="2026-12-31"
              required
              value={resignedDate}
              onChange={(e) => setResignedDate(e.target.value)}
              className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
            <p className="mt-1.5 text-xs text-slate-400">
              Month-locked rule: Totals through{' '}
              <span className="font-semibold text-teal-200">{monthMeta.fullName} 2026</span> stay intact
              in Grand Totals. Starting the month after, they disappear from active rosters.
            </p>
          </div>

          {hasLinkedModules && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl glass-subcard cursor-pointer">
              <input
                type="checkbox"
                checked={alsoLinked}
                onChange={(e) => setAlsoLinked(e.target.checked)}
                className="mt-0.5 rounded border-white/30 bg-slate-900"
              />
              <span className="text-xs text-slate-200">
                Also mark linked Staff HR / Attendance / Daily Earnings / Editors records for this Staff ID
                as resigned from {monthMeta.shortName} 2026.
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 bg-white/10 border border-white/15 hover:bg-white/18 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-teal-500 to-emerald-500 border border-teal-300/50 shadow-[0_0_16px_-4px_rgba(45,212,191,0.65)] hover:brightness-110 cursor-pointer"
            >
              Confirm Resignation
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

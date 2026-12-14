import React from 'react';
import { RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';
import { RecentlyDeletedItem } from '../types';
import { formatDateTimeIST, formatReadableDate } from '../utils/calendar2026';
import { formatINR } from '../utils/format';

interface RecentlyDeletedViewProps {
  items: RecentlyDeletedItem[];
  onRestore: (deleteId: string) => void;
  onDeleteForever: (item: RecentlyDeletedItem) => void;
}

export const RecentlyDeletedView: React.FC<RecentlyDeletedViewProps> = ({
  items,
  onRestore,
  onDeleteForever,
}) => {
  return (
    <div className="space-y-5">
      <div className="glass-accent-magenta rounded-2xl p-5 flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-rose-500/25 border border-rose-300/50 text-rose-200 flex items-center justify-center shrink-0">
          <Trash2 className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold neon-magenta">
            RECENTLY DELETED (RECOVERY VAULT)
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Every password-deleted record (including Staff Personal Details &amp; Staff Attendance) is safely
            held here. Click <strong>Restore</strong> to put it back on its exact original date and
            recalculate all totals, or <strong>Delete Forever</strong> (requires admin password a second
            time).
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <p className="text-slate-200 font-semibold">Recently Deleted is empty.</p>
          <p className="text-sm text-slate-400 mt-1">
            Deleted employees, staff profiles, daily earnings, incentives, attendance marks, and payouts
            appear here for safe recovery.
          </p>
        </div>
      ) : (
        <div className="glass-card rounded-2xl divide-y divide-white/10 overflow-hidden">
          {items.map((item) => (
            <div
              key={item.deleteId}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/5 transition-colors"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/15 border border-white/25 neon-cyan">
                    {item.category}
                  </span>
                  {item.recordDate && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/8 text-slate-200 border border-white/15">
                      Record Date: {formatReadableDate(item.recordDate)} ({item.recordDate})
                    </span>
                  )}
                  {typeof item.amount === 'number' && item.amount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-200 border border-rose-400/40 tabular-nums">
                      {item.category === 'Daily Video Count' || item.category === 'Editor'
                        ? `${item.amount} ${item.amount === 1 ? 'video' : 'videos'}`
                        : formatINR(item.amount)}
                    </span>
                  )}
                </div>

                <div className="text-sm font-bold text-white truncate">{item.label}</div>

                <div className="text-xs text-slate-400">
                  Deleted on {formatDateTimeIST(item.deletedAt)}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onRestore(item.deleteId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/30 text-emerald-100 border border-emerald-300/50 hover:bg-emerald-500/45 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteForever(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/22 text-rose-100 border border-rose-400/45 hover:bg-rose-500/35 cursor-pointer"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Delete Forever
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

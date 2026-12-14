import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Wallet } from 'lucide-react';
import { EmployeeBadge } from '../components/EmployeeBadge';
import { EarningsEmployee, SalaryPayout, StaffProfile } from '../types';
import { MONTHS_2026, formatDateTimeIST, formatReadableDate } from '../utils/calendar2026';
import { formatINR } from '../utils/format';

interface SalaryPayoutsViewProps {
  earningsRoster: EarningsEmployee[];
  staffById: Map<number, StaffProfile>;
  dailyEarnings: Record<string, Record<string, number>>;
  dailyIncentives: Record<string, Record<string, number>>;
  salaryPayouts: SalaryPayout[];
  onOpenTakeSalary: (emp?: EarningsEmployee) => void;
  onDeletePayout: (payout: SalaryPayout) => void;
  onOpenStaffProfile: (staffId: number) => void;
}

export const SalaryPayoutsView: React.FC<SalaryPayoutsViewProps> = ({
  earningsRoster,
  staffById,
  dailyEarnings,
  dailyIncentives,
  salaryPayouts,
  onOpenTakeSalary,
  onDeletePayout,
  onOpenStaffProfile,
}) => {
  const [search, setSearch] = useState('');

  const empMap = useMemo(
    () => new Map(earningsRoster.map((e) => [e.id, e])),
    [earningsRoster]
  );

  const employeeLedgers = useMemo(() => {
    return earningsRoster.map((emp) => {
      const earnings2026 = Object.values(dailyEarnings[emp.id] || {}).reduce((a, b) => a + b, 0);
      const incentives2026 = Object.values(dailyIncentives[emp.id] || {}).reduce((a, b) => a + b, 0);
      const combined = earnings2026 + incentives2026;
      const taken = salaryPayouts
        .filter((p) => p.employeeId === emp.id)
        .reduce((a, p) => a + p.amount, 0);
      return {
        emp,
        earnings2026,
        incentives2026,
        combined,
        taken,
        remaining: combined - taken,
      };
    });
  }, [earningsRoster, dailyEarnings, dailyIncentives, salaryPayouts]);

  const filteredPayouts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return salaryPayouts.filter((p) => {
      if (!q) return true;
      const emp = empMap.get(p.employeeId);
      return (
        p.date.includes(q) ||
        formatReadableDate(p.date).toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q) ||
        (emp &&
          (emp.fullName.toLowerCase().includes(q) ||
            emp.nickname.toLowerCase().includes(q) ||
            (emp.staffId && String(emp.staffId) === q)))
      );
    });
  }, [salaryPayouts, empMap, search]);

  const totals = useMemo(() => {
    const combined = employeeLedgers.reduce((s, r) => s + r.combined, 0);
    const taken = employeeLedgers.reduce((s, r) => s + r.taken, 0);
    return { combined, taken, remaining: combined - taken };
  }, [employeeLedgers]);

  return (
    <div className="space-y-6">
      {/* Header & Top Totals */}
      <div className="glass-accent-magenta rounded-2xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold neon-magenta">
            SALARY TAKEN / PAYOUTS LOG (2026)
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Daily Earnings (2026) + Incentives (2026) = Combined Total Earned • Tracks every withdrawal,
            month-wise cycle, and running balance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenTakeSalary()}
          disabled={earningsRoster.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white text-sm font-bold border border-rose-300/50 shadow-[0_0_20px_-4px_rgba(255,42,133,0.65)] hover:brightness-110 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          Record Salary Payout
        </button>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-accent-gold rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90">
            Combined Total Earned (2026)
          </div>
          <div className="font-display text-2xl font-extrabold neon-gold tabular-nums mt-1">
            {formatINR(totals.combined)}
          </div>
        </div>
        <div className="glass-accent-magenta rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-200/90">
            Total Salary Taken
          </div>
          <div className="font-display text-2xl font-extrabold neon-magenta tabular-nums mt-1">
            {formatINR(totals.taken)}
          </div>
        </div>
        <div className="glass-accent-emerald rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/90">
            Remaining Balance Due
          </div>
          <div className="font-display text-2xl font-extrabold neon-emerald tabular-nums mt-1">
            {formatINR(totals.remaining)}
          </div>
        </div>
      </div>

      {/* Per-Employee Balance Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-white/6 border-b border-white/15 font-display font-bold text-sm neon-cyan">
          Employee Balance Summary (2026)
        </div>
        {employeeLedgers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">No employees added yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/15 text-[11px] uppercase tracking-wider text-cyan-200/80 bg-white/4">
                  <th className="py-2.5 px-4 font-semibold">Employee</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Daily Earnings</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Incentives</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Combined Earned</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Salary Taken</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Remaining Due</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {employeeLedgers.map((row) => {
                  const linked =
                    row.emp.staffId !== null ? staffById.get(row.emp.staffId) || null : null;
                  return (
                    <tr key={row.emp.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-3 px-4">
                        <EmployeeBadge
                          fullName={row.emp.fullName}
                          nickname={row.emp.nickname}
                          colorHex={linked?.colorHex || row.emp.colorHex}
                          staffProfile={linked}
                          staffId={row.emp.staffId}
                          onOpenStaffProfile={onOpenStaffProfile}
                          size="sm"
                        />
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-200 font-medium">
                        {formatINR(row.earnings2026)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums neon-cyan font-medium">
                        {formatINR(row.incentives2026)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-white font-bold">
                        {formatINR(row.combined)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums neon-magenta font-bold">
                        {formatINR(row.taken)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums neon-emerald font-extrabold">
                        {formatINR(row.remaining)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenTakeSalary(row.emp)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/20 text-rose-100 border border-rose-400/40 hover:bg-rose-500/32 cursor-pointer"
                        >
                          <Wallet className="h-3 w-3" />+ Pay
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Chronological Payouts Log */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold neon-title">
            Chronological Payout History ({filteredPayouts.length})
          </h3>
          <div className="relative max-w-xs w-full">
            <Search className="h-4 w-4 text-rose-300/75 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payouts by name, date, note..."
              className="glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs"
            />
          </div>
        </div>

        <div className="glass-card rounded-2xl overflow-hidden">
          {filteredPayouts.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No salary payouts recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {filteredPayouts.map((p) => {
                const emp = empMap.get(p.employeeId);
                const linked = emp?.staffId != null ? staffById.get(emp.staffId) || null : null;
                return (
                  <div
                    key={p.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/5"
                  >
                    <div className="min-w-0">
                      {emp ? (
                        <EmployeeBadge
                          fullName={emp.fullName}
                          nickname={emp.nickname}
                          colorHex={linked?.colorHex || emp.colorHex}
                          staffProfile={linked}
                          staffId={emp.staffId}
                          onOpenStaffProfile={onOpenStaffProfile}
                          size="sm"
                        />
                      ) : (
                        <span className="text-sm font-semibold text-slate-200">{p.employeeId}</span>
                      )}
                      <div className="mt-1.5 text-xs text-slate-300 flex flex-wrap items-center gap-2">
                        {(() => {
                          const mKey = p.salaryForMonth || p.date.slice(0, 7);
                          const mMeta = MONTHS_2026.find((m) => m.key === mKey);
                          return (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-100 border border-rose-400/40">
                              For: {mMeta ? `${mMeta.shortName} 2026` : mKey}
                            </span>
                          );
                        })()}
                        <span className="font-semibold text-white">
                          {formatReadableDate(p.date)}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">({p.date})</span>
                        {p.note && <span className="text-cyan-200">• {p.note}</span>}
                        <span className="text-slate-400">• Logged {formatDateTimeIST(p.timestamp)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-display text-base font-extrabold neon-magenta tabular-nums">
                        {formatINR(p.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeletePayout(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-200 bg-rose-500/18 border border-rose-400/40 hover:bg-rose-500/30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

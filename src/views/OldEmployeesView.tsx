import React from 'react';
import { Archive, CalendarDays } from 'lucide-react';
import { EmployeeBadge } from '../components/EmployeeBadge';
import { OldEmployeeRecord, SalaryPayout, StaffProfile } from '../types';
import { MONTHS_2026, formatReadableDate } from '../utils/calendar2026';
import { formatINR } from '../utils/format';

interface OldEmployeesViewProps {
  oldEmployees: OldEmployeeRecord[];
  staffById: Map<number, StaffProfile>;
  dailyEarnings: Record<string, Record<string, number>>;
  dailyIncentives: Record<string, Record<string, number>>;
  salaryPayouts: SalaryPayout[];
  onOpenStaffProfile: (staffId: number) => void;
  onOpenStatementForArchive: (record: OldEmployeeRecord) => void;
}

export const OldEmployeesView: React.FC<OldEmployeesViewProps> = ({
  oldEmployees,
  staffById,
  dailyEarnings,
  dailyIncentives,
  salaryPayouts,
  onOpenStaffProfile,
  onOpenStatementForArchive,
}) => {
  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
          <Archive className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Old Employees Archive (2026)</h2>
          <p className="text-sm text-slate-500 mt-1">
            Month-locked archive: Resigned employees keep all historical totals intact in their
            resignation month and prior months, and automatically clear from active rosters starting the
            month after resignation.
          </p>
        </div>
      </div>

      {oldEmployees.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <p className="text-slate-700 font-semibold">No resigned employees in the archive.</p>
          <p className="text-sm text-slate-400 mt-1">
            Use the subtle &ldquo;Resign&rdquo; action on any employee when they leave to archive them cleanly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {oldEmployees.map((rec) => {
            const linked = rec.staffId !== null ? staffById.get(rec.staffId) || null : null;
            const monthIdx = Number(rec.resignedMonth.slice(5, 7)) - 1;
            const monthLabel = MONTHS_2026[monthIdx]?.fullName || rec.resignedMonth;

            // Live recalculated totals for earnings source
            const isEarnings = rec.source === 'earnings';
            const liveEarnings = isEarnings
              ? Object.values(dailyEarnings[rec.employeeId] || {}).reduce((a, b) => a + b, 0)
              : rec.finalTotals.earnings2026;
            const liveIncentives = isEarnings
              ? Object.values(dailyIncentives[rec.employeeId] || {}).reduce((a, b) => a + b, 0)
              : rec.finalTotals.incentives2026;
            const liveCombined = liveEarnings + liveIncentives;
            const liveTaken = isEarnings
              ? salaryPayouts
                  .filter((p) => p.employeeId === rec.employeeId)
                  .reduce((a, p) => a + p.amount, 0)
              : rec.finalTotals.salaryTaken2026;
            const liveRemaining = liveCombined - liveTaken;

            return (
              <div
                key={rec.archiveId}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <EmployeeBadge
                    fullName={rec.fullName}
                    nickname={rec.nickname}
                    colorHex={linked?.colorHex || rec.colorHex}
                    staffProfile={linked}
                    staffId={rec.staffId}
                    onOpenStaffProfile={onOpenStaffProfile}
                    extraTag={
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-teal-50 text-teal-700 border border-teal-200">
                        {rec.source}
                      </span>
                    }
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-500">Resigned Date:</span>{' '}
                    <span className="font-bold text-slate-900">{formatReadableDate(rec.resignedDate)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Locked Through:</span>{' '}
                    <span className="font-bold text-teal-700">{monthLabel} 2026</span>
                  </div>
                </div>

                {rec.source === 'earnings' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-[10px] font-semibold text-slate-500 uppercase">Earnings</div>
                      <div className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatINR(liveEarnings)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100">
                      <div className="text-[10px] font-semibold text-blue-700 uppercase">Incentives</div>
                      <div className="text-sm font-bold text-blue-900 tabular-nums">
                        {formatINR(liveIncentives)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-100">
                      <div className="text-[10px] font-semibold text-rose-700 uppercase">Taken</div>
                      <div className="text-sm font-bold text-rose-900 tabular-nums">
                        {formatINR(liveTaken)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                      <div className="text-[10px] font-semibold text-emerald-700 uppercase">Balance</div>
                      <div className="text-sm font-extrabold text-emerald-900 tabular-nums">
                        {formatINR(liveRemaining)}
                      </div>
                    </div>
                  </div>
                )}

                {rec.source === 'attendance' && rec.finalTotals.attendanceCounts && (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                      <div className="text-[10px] font-semibold text-emerald-700 uppercase">Present</div>
                      <div className="text-sm font-bold text-emerald-900 tabular-nums">
                        {rec.finalTotals.attendanceCounts.present}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
                      <div className="text-[10px] font-semibold text-amber-700 uppercase">Half Day</div>
                      <div className="text-sm font-bold text-amber-900 tabular-nums">
                        {rec.finalTotals.attendanceCounts.halfDay}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100">
                      <div className="text-[10px] font-semibold text-rose-700 uppercase">Absent</div>
                      <div className="text-sm font-bold text-rose-900 tabular-nums">
                        {rec.finalTotals.attendanceCounts.absent}
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onOpenStatementForArchive(rec)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    View 2026 Date Statement
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

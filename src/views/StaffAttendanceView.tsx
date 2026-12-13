import React, { useMemo, useState } from 'react';
import { CalendarDays, Plus, Search, Trash2, UserMinus, X } from 'lucide-react';
import { DateNav2026 } from '../components/DateNav2026';
import { EmployeeBadge } from '../components/EmployeeBadge';
import { isVisibleInMonth } from '../store/useAppStore';
import { AttendanceRosterEntry, AttendanceStatus, StaffProfile } from '../types';
import { getDayInfo2026, getMonthMetaFromIso } from '../utils/calendar2026';
import { formatEmployeeDisplayName } from '../utils/format';

interface StaffAttendanceViewProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  attendanceRoster: AttendanceRosterEntry[];
  staffProfiles: StaffProfile[];
  staffById: Map<number, StaffProfile>;
  dailyAttendance: Record<string, Record<string, AttendanceStatus>>;
  onAddStaffToAttendance: (staffId: number) => { ok: boolean; error?: string };
  onSetAttendanceStatus: (staffId: number, isoDate: string, status: AttendanceStatus) => void;
  onDeleteAttendanceMark: (staffId: number, isoDate: string) => void;
  onDeleteRosterEntry: (staffId: number) => void;
  onResignAttendance: (staffId: number) => void;
  onOpenStatement: (staff: StaffProfile) => void;
  onOpenStaffProfile: (staffId: number) => void;
}

export const StaffAttendanceView: React.FC<StaffAttendanceViewProps> = ({
  selectedDate,
  onSelectDate,
  attendanceRoster,
  staffProfiles,
  staffById,
  dailyAttendance,
  onAddStaffToAttendance,
  onSetAttendanceStatus,
  onDeleteAttendanceMark,
  onDeleteRosterEntry,
  onResignAttendance,
  onOpenStatement,
  onOpenStaffProfile,
}) => {
  const [search, setSearch] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [staffIdInput, setStaffIdInput] = useState('');
  const [addError, setAddError] = useState('');

  const monthMeta = getMonthMetaFromIso(selectedDate);
  const dayInfo = getDayInfo2026(selectedDate);
  const selectedMonthKey = monthMeta.key;

  const loggedDates = useMemo(() => {
    const set = new Set<string>();
    for (const attMap of Object.values(dailyAttendance)) {
      for (const dt of Object.keys(attMap)) {
        set.add(dt);
      }
    }
    return set;
  }, [dailyAttendance]);

  const visibleRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendanceRoster
      .filter((entry) => isVisibleInMonth(entry.status, entry.resignedMonth, selectedMonthKey))
      .map((entry) => ({ entry, staff: staffById.get(entry.staffId) }))
      .filter(({ staff }) => Boolean(staff))
      .filter(({ entry, staff }) => {
        if (!q || !staff) return true;
        return (
          String(entry.staffId) === q ||
          `id #${entry.staffId}`.includes(q) ||
          staff.fullName.toLowerCase().includes(q) ||
          staff.nickname.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.entry.staffId - b.entry.staffId);
  }, [attendanceRoster, staffById, selectedMonthKey, search]);

  // Top summary counts for selected date
  const counts = useMemo(() => {
    let present = 0;
    let halfDay = 0;
    let absent = 0;
    for (const { entry } of visibleRoster) {
      const st = dailyAttendance[String(entry.staffId)]?.[selectedDate];
      if (st === 'Present') present += 1;
      else if (st === 'Half Day') halfDay += 1;
      else if (st === 'Absent') absent += 1;
    }
    return {
      present,
      halfDay,
      absent,
      unmarked: visibleRoster.length - (present + halfDay + absent),
    };
  }, [visibleRoster, dailyAttendance, selectedDate]);

  const availableToAdd = useMemo(() => {
    const existingIds = new Set(
      attendanceRoster.filter((a) => a.status === 'active').map((a) => a.staffId)
    );
    return staffProfiles
      .filter((s) => s.status === 'active' && !existingIds.has(s.id))
      .sort((a, b) => a.id - b.id);
  }, [staffProfiles, attendanceRoster]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const n = Number(staffIdInput.trim());
    if (!Number.isInteger(n) || n <= 0) {
      setAddError('Enter a valid Staff ID number (1, 2, 3...).');
      return;
    }
    const res = onAddStaffToAttendance(n);
    if (!res.ok) {
      setAddError(res.error || 'Could not add staff to attendance.');
      return;
    }
    setStaffIdInput('');
    setAddModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Top Attendance Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Present Count
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {counts.present}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{dayInfo.readableDate}</div>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Half Day Count
          </div>
          <div className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
            {counts.halfDay}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Left early / afternoon</div>
        </div>

        <div className="bg-white border border-rose-200 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Absent Count
          </div>
          <div className="text-2xl font-extrabold text-rose-700 tabular-nums mt-1">
            {counts.absent}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Did not attend</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Attendance Roster
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {visibleRoster.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{counts.unmarked} unmarked today</div>
        </div>
      </div>

      {/* 2026 Interactive Date Navigation Bar */}
      <DateNav2026
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        loggedDates={loggedDates}
        dotColorClass="bg-amber-500"
        accentLabel="Attendance Marked"
      />

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter attendance roster by ID #, Name..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setAddError('');
            setStaffIdInput('');
            setAddModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Staff by ID to Attendance
        </button>
      </div>

      {/* Attendance List */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {visibleRoster.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-slate-700 font-semibold">
              No staff assigned to Attendance for {monthMeta.fullName} 2026.
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Staff Attendance is independent of Daily Earnings. Click &ldquo;Add Staff by ID to Attendance&rdquo;
              to track any staff member (including non-daily-earning staff).
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleRoster.map(({ entry, staff }) => {
              if (!staff) return null;
              const key = String(staff.id);
              const attMap = dailyAttendance[key] || {};
              const currentStatus = attMap[selectedDate];

              // Monthly counts for this staff member
              let mPresent = 0;
              let mHalf = 0;
              let mAbsent = 0;
              for (const [dt, st] of Object.entries(attMap)) {
                if (!dt.startsWith(selectedMonthKey)) continue;
                if (st === 'Present') mPresent += 1;
                else if (st === 'Half Day') mHalf += 1;
                else if (st === 'Absent') mAbsent += 1;
              }

              return (
                <div key={staff.id} className="px-4 sm:px-5 py-4 hover:bg-slate-50/70">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <EmployeeBadge
                        fullName={staff.fullName}
                        nickname={staff.nickname}
                        colorHex={staff.colorHex}
                        staffProfile={staff}
                        phone={staff.phone}
                        onOpenStaffProfile={onOpenStaffProfile}
                        extraTag={
                          entry.status === 'resigned' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                              Resigned
                            </span>
                          ) : undefined
                        }
                      />
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-500 font-medium">
                          {monthMeta.shortName} 2026:
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold tabular-nums">
                          Present: {mPresent}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-semibold tabular-nums">
                          Half Day: {mHalf}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-semibold tabular-nums">
                          Absent: {mAbsent}
                        </span>
                      </div>
                    </div>

                    {/* Zero-Click Instant Auto-Save Status Buttons (STRICTLY Present / Half Day / Absent) */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSetAttendanceStatus(staff.id, selectedDate, 'Present')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          currentStatus === 'Present'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-emerald-50/60 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        Present
                      </button>

                      <button
                        type="button"
                        onClick={() => onSetAttendanceStatus(staff.id, selectedDate, 'Half Day')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          currentStatus === 'Half Day'
                            ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                            : 'bg-amber-50/60 text-amber-800 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        Half Day
                      </button>

                      <button
                        type="button"
                        onClick={() => onSetAttendanceStatus(staff.id, selectedDate, 'Absent')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          currentStatus === 'Absent'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                            : 'bg-rose-50/60 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        Absent
                      </button>

                      {currentStatus && (
                        <button
                          type="button"
                          onClick={() => onDeleteAttendanceMark(staff.id, selectedDate)}
                          title="Delete this date's attendance mark (Password Protected)"
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-slate-200 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Row footer actions */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenStatement(staff)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      2026 Statement
                    </button>

                    <div className="flex items-center gap-1.5">
                      {entry.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => onResignAttendance(staff.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Resign
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteRosterEntry(staff.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Staff by ID to Attendance Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">
                Add Staff to Attendance Roster
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-5 space-y-4">
              {addError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {addError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Enter Staff ID Number (from Staff Personal Details)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={staffIdInput}
                  onChange={(e) => {
                    setStaffIdInput(e.target.value.replace(/\D/g, ''));
                    setAddError('');
                  }}
                  placeholder="e.g., 1"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1.5">
                  Or quick-select from Staff Personal Details:
                </div>
                {availableToAdd.length === 0 ? (
                  <div className="text-xs text-slate-400 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    All active HR staff are already in Attendance (or create a staff member in Staff Personal
                    Details first).
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {availableToAdd.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setStaffIdInput(String(sp.id))}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between cursor-pointer ${
                          staffIdInput === String(sp.id) ? 'bg-amber-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span className="font-semibold text-slate-800">
                          ID #{sp.id} — {formatEmployeeDisplayName(sp.fullName, sp.nickname)}
                        </span>
                        <span className="text-slate-400">{sp.jobRole || sp.phone}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
                >
                  Add to Attendance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

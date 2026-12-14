import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Camera,
  Clock,
  Plus,
  Search,
  Trash2,
  UserMinus,
  UserX,
  X,
  ZoomIn,
} from 'lucide-react';
import { DateNav2026 } from '../components/DateNav2026';
import { EmployeeBadge } from '../components/EmployeeBadge';
import { CameraCaptureMode, LiveCameraModal } from '../components/LiveCameraModal';
import { isVisibleInMonth } from '../store/useAppStore';
import { AttendanceRecord, AttendanceRosterEntry, StaffProfile } from '../types';
import { getDayInfo2026, getMonthMetaFromIso } from '../utils/calendar2026';
import { formatEmployeeDisplayName } from '../utils/format';

interface StaffAttendanceViewProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  attendanceRoster: AttendanceRosterEntry[];
  staffProfiles: StaffProfile[];
  staffById: Map<number, StaffProfile>;
  dailyAttendance: Record<string, Record<string, AttendanceRecord>>;
  onAddStaffToAttendance: (staffId: number) => { ok: boolean; error?: string };
  onCheckInCapture: (staffId: number, isoDate: string, photoDataUrl: string, capturedAt: Date) => void;
  onCheckOutCapture: (staffId: number, isoDate: string, photoDataUrl: string, capturedAt: Date) => void;
  onMarkAbsent: (staffId: number, isoDate: string) => void;
  onDeleteAttendanceMark: (staffId: number, isoDate: string) => void;
  onDeleteRosterEntry: (staffId: number) => void;
  onResignAttendance: (staffId: number) => void;
  onOpenStatement: (staff: StaffProfile) => void;
  onOpenStaffProfile: (staffId: number) => void;
  onDownloadPdf: (isoDate: string) => void;
}

interface ZoomPhotoState {
  src: string;
  title: string;
  subtitle: string;
}

export const StaffAttendanceView: React.FC<StaffAttendanceViewProps> = ({
  selectedDate,
  onSelectDate,
  attendanceRoster,
  staffProfiles,
  staffById,
  dailyAttendance,
  onAddStaffToAttendance,
  onCheckInCapture,
  onCheckOutCapture,
  onMarkAbsent,
  onDeleteAttendanceMark,
  onDeleteRosterEntry,
  onResignAttendance,
  onOpenStatement,
  onOpenStaffProfile,
  onDownloadPdf,
}) => {
  const [search, setSearch] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [staffIdInput, setStaffIdInput] = useState('');
  const [addError, setAddError] = useState('');

  // Live Camera Modal state (strictly live camera, zero file inputs)
  const [cameraTarget, setCameraTarget] = useState<{
    staff: StaffProfile;
    mode: CameraCaptureMode;
  } | null>(null);

  // Zoomed photo lightbox state
  const [zoomPhoto, setZoomPhoto] = useState<ZoomPhotoState | null>(null);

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

  const counts = useMemo(() => {
    let present = 0;
    let halfDay = 0;
    let absent = 0;
    for (const { entry } of visibleRoster) {
      const rec = dailyAttendance[String(entry.staffId)]?.[selectedDate];
      if (rec?.status === 'Present') present += 1;
      else if (rec?.status === 'Half Day') halfDay += 1;
      else if (rec?.status === 'Absent') absent += 1;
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
          <div className="text-xs text-slate-500 mt-0.5">Early exit (&lt;5h or before noon)</div>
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
        accentLabel="Attendance Logged"
        onDownloadPdf={onDownloadPdf}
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
              No staff assigned to Live Camera Attendance for {monthMeta.fullName} 2026.
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Staff Attendance is independent of Daily Earnings. Click &ldquo;Add Staff by ID to Attendance&rdquo;
              to capture live Check-In &amp; Check-Out camera attendance.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleRoster.map(({ entry, staff }) => {
              if (!staff) return null;
              const key = String(staff.id);
              const attMap = dailyAttendance[key] || {};
              const record = attMap[selectedDate];
              const currentStatus = record?.status;

              // Monthly counts
              let mPresent = 0;
              let mHalf = 0;
              let mAbsent = 0;
              for (const [dt, rec] of Object.entries(attMap)) {
                if (!dt.startsWith(selectedMonthKey)) continue;
                if (rec.status === 'Present') mPresent += 1;
                else if (rec.status === 'Half Day') mHalf += 1;
                else if (rec.status === 'Absent') mAbsent += 1;
              }

              return (
                <div key={staff.id} className="px-4 sm:px-5 py-4 hover:bg-slate-50/70 space-y-3">
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                    {/* Left: Staff Identity + Current Status + Monthly Summary */}
                    <div className="min-w-0 space-y-2">
                      <EmployeeBadge
                        fullName={staff.fullName}
                        nickname={staff.nickname}
                        colorHex={staff.colorHex}
                        staffProfile={staff}
                        phone={staff.phone}
                        onOpenStaffProfile={onOpenStaffProfile}
                        extraTag={
                          <div className="flex items-center gap-1.5">
                            {currentStatus && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  currentStatus === 'Present'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : currentStatus === 'Half Day'
                                    ? 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-rose-600 text-white border-rose-600'
                                }`}
                              >
                                {currentStatus}
                              </span>
                            )}
                            {record?.totalDuration && record.totalDuration !== '—' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                                <Clock className="h-3 w-3" />
                                {record.totalDuration}
                              </span>
                            )}
                            {entry.status === 'resigned' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                Resigned
                              </span>
                            )}
                          </div>
                        }
                      />

                      <div className="flex flex-wrap items-center gap-2 text-xs">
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
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold tabular-nums">
                          Total: {mPresent + mHalf * 0.5}d
                        </span>
                      </div>
                    </div>

                    {/* Middle: Side-by-Side Check-In Photo & Check-Out Photo (Clickable to Zoom) */}
                    {(record?.checkInPhoto || record?.checkOutPhoto) && (
                      <div className="flex items-center gap-3 shrink-0">
                        {record.checkInPhoto && (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomPhoto({
                                src: record.checkInPhoto!,
                                title: `Check-In — ID #${staff.id} ${formatEmployeeDisplayName(
                                  staff.fullName,
                                  staff.nickname
                                )}`,
                                subtitle: `${dayInfo.readableDate} • Check-In: ${
                                  record.checkInTime || '—'
                                } IST`,
                              })
                            }
                            className="group relative flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 hover:bg-emerald-100/70 cursor-pointer text-left"
                          >
                            <div className="relative h-12 w-12 rounded-lg overflow-hidden border border-emerald-300 shrink-0">
                              <img
                                src={record.checkInPhoto}
                                alt="Check-In"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/25 flex items-center justify-center transition-colors">
                                <ZoomIn className="h-4 w-4 text-white opacity-0 group-hover:opacity-100" />
                              </span>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold uppercase text-emerald-700">
                                Check-In
                              </div>
                              <div className="text-xs font-bold text-slate-900 tabular-nums">
                                {record.checkInTime || '—'}
                              </div>
                            </div>
                          </button>
                        )}

                        {record.checkOutPhoto && (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomPhoto({
                                src: record.checkOutPhoto!,
                                title: `Check-Out — ID #${staff.id} ${formatEmployeeDisplayName(
                                  staff.fullName,
                                  staff.nickname
                                )}`,
                                subtitle: `${dayInfo.readableDate} • Check-Out: ${
                                  record.checkOutTime || '—'
                                } IST${
                                  record.totalDuration ? ` • Duration: ${record.totalDuration}` : ''
                                }`,
                              })
                            }
                            className="group relative flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-amber-50/70 border border-amber-200 hover:bg-amber-100/70 cursor-pointer text-left"
                          >
                            <div className="relative h-12 w-12 rounded-lg overflow-hidden border border-amber-300 shrink-0">
                              <img
                                src={record.checkOutPhoto}
                                alt="Check-Out"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/25 flex items-center justify-center transition-colors">
                                <ZoomIn className="h-4 w-4 text-white opacity-0 group-hover:opacity-100" />
                              </span>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold uppercase text-amber-800">
                                Check-Out
                              </div>
                              <div className="text-xs font-bold text-slate-900 tabular-nums">
                                {record.checkOutTime || '—'}
                              </div>
                            </div>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Right: Two-Stage Camera Buttons + Manual Absent */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCameraTarget({ staff, mode: 'check-in' })}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          record?.checkInPhoto
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm hover:bg-emerald-700'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {record?.checkInPhoto ? 'Re-Capture Check-In' : 'Check-In Camera'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setCameraTarget({ staff, mode: 'check-out' })}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          record?.checkOutPhoto
                            ? 'bg-amber-500 text-white border-amber-500 shadow-sm hover:bg-amber-600'
                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {record?.checkOutPhoto ? 'Re-Capture Check-Out' : 'Check-Out Camera'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onMarkAbsent(staff.id, selectedDate)}
                        className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          currentStatus === 'Absent'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                            : 'bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Absent
                      </button>

                      {record && (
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
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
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

      {/* Live Camera Capture Modal (Strict Live Camera Only — No File Input) */}
      <LiveCameraModal
        isOpen={Boolean(cameraTarget)}
        mode={cameraTarget?.mode || 'check-in'}
        staffLabel={
          cameraTarget
            ? `ID #${cameraTarget.staff.id} — ${formatEmployeeDisplayName(
                cameraTarget.staff.fullName,
                cameraTarget.staff.nickname
              )}`
            : ''
        }
        isoDate={selectedDate}
        onClose={() => setCameraTarget(null)}
        onConfirmCapture={(photoDataUrl, capturedAt) => {
          if (!cameraTarget) return;
          if (cameraTarget.mode === 'check-in') {
            onCheckInCapture(cameraTarget.staff.id, selectedDate, photoDataUrl, capturedAt);
          } else {
            onCheckOutCapture(cameraTarget.staff.id, selectedDate, photoDataUrl, capturedAt);
          }
        }}
      />

      {/* Photo Zoom Lightbox Modal */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-bold text-slate-900 text-sm truncate">{zoomPhoto.title}</h4>
                <p className="text-xs text-slate-500 truncate">{zoomPhoto.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-900">
              <img
                src={zoomPhoto.src}
                alt={zoomPhoto.title}
                className="w-full max-h-[70vh] object-contain rounded-xl mx-auto"
              />
            </div>
          </div>
        </div>
      )}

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

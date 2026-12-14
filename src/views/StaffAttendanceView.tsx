import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Camera,
  Clock,
  Plus,
  ScanFace,
  Search,
  Trash2,
  UserMinus,
  X,
  ZoomIn,
} from 'lucide-react';
import { AutoFaceKioskScanner } from '../components/AutoFaceKioskScanner';
import { DateNav2026 } from '../components/DateNav2026';
import { EmployeeBadge } from '../components/EmployeeBadge';
import { CameraCaptureMode, LiveCameraModal } from '../components/LiveCameraModal';
import { isVisibleInMonth } from '../store/useAppStore';
import {
  AttendanceCaptureMethod,
  AttendanceRecord,
  AttendanceRosterEntry,
  StaffProfile,
} from '../types';
import {
  DAYS_BY_MONTH,
  getDayInfo2026,
  getMonthMetaFromIso,
  getTodayIST2026,
} from '../utils/calendar2026';
import { formatEmployeeDisplayName } from '../utils/format';

interface StaffAttendanceViewProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  attendanceRoster: AttendanceRosterEntry[];
  staffProfiles: StaffProfile[];
  staffById: Map<number, StaffProfile>;
  dailyAttendance: Record<string, Record<string, AttendanceRecord>>;
  onAddStaffToAttendance: (staffId: number) => { ok: boolean; error?: string };
  onCheckInCapture: (
    staffId: number,
    isoDate: string,
    photoDataUrl: string,
    capturedAt: Date,
    method?: AttendanceCaptureMethod
  ) => void;
  onCheckOutCapture: (
    staffId: number,
    isoDate: string,
    photoDataUrl: string,
    capturedAt: Date,
    method?: AttendanceCaptureMethod
  ) => void;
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

function hasLiveCameraProof(rec?: AttendanceRecord): boolean {
  return Boolean(rec && (rec.checkInPhoto || rec.checkOutPhoto) && rec.status === 'Present');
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
  onDeleteAttendanceMark,
  onDeleteRosterEntry,
  onResignAttendance,
  onOpenStatement,
  onOpenStaffProfile,
  onDownloadPdf,
}) => {
  const [search, setSearch] = useState('');
  const [cameraModeTab, setCameraModeTab] = useState<'manual' | 'kiosk'>('manual');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [staffIdInput, setStaffIdInput] = useState('');
  const [addError, setAddError] = useState('');

  const [cameraTarget, setCameraTarget] = useState<{
    staff: StaffProfile;
    mode: CameraCaptureMode;
  } | null>(null);

  const [zoomPhoto, setZoomPhoto] = useState<ZoomPhotoState | null>(null);

  const monthMeta = getMonthMetaFromIso(selectedDate);
  const dayInfo = getDayInfo2026(selectedDate);
  const selectedMonthKey = monthMeta.key;
  const todayIst = getTodayIST2026();

  const loggedDates = useMemo(() => {
    const set = new Set<string>();
    for (const attMap of Object.values(dailyAttendance)) {
      for (const [dt, rec] of Object.entries(attMap)) {
        if (hasLiveCameraProof(rec)) set.add(dt);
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
    let absent = 0;
    for (const { entry } of visibleRoster) {
      const rec = dailyAttendance[String(entry.staffId)]?.[selectedDate];
      if (hasLiveCameraProof(rec)) {
        present += 1;
      } else {
        absent += 1;
      }
    }
    return { present, absent, total: visibleRoster.length };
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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="glass-accent-emerald rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/90">
            Present Count (Camera Verified)
          </div>
          <div className="font-display text-2xl font-extrabold neon-emerald tabular-nums mt-1">
            {counts.present}
          </div>
          <div className="text-xs text-slate-300 mt-0.5">{dayInfo.readableDate}</div>
        </div>

        <div className="glass-accent-magenta rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-200/90">
            Absent Count (Default Until Photo)
          </div>
          <div className="font-display text-2xl font-extrabold neon-magenta tabular-nums mt-1">
            {counts.absent}
          </div>
          <div className="text-xs text-slate-300 mt-0.5">No live camera capture logged</div>
        </div>

        <div className="glass-accent-gold rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90">
            Attendance Roster
          </div>
          <div className="font-display text-2xl font-extrabold neon-gold tabular-nums mt-1">
            {counts.total}
          </div>
          <div className="text-xs text-slate-300 mt-0.5">Rear Camera opens first by default</div>
        </div>
      </div>

      {/* Dual Camera Mode Switcher Pill */}
      <div className="glass-card rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 p-1 rounded-xl glass-subcard w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setCameraModeTab('manual')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              cameraModeTab === 'manual'
                ? 'bg-gradient-to-r from-amber-500/45 to-orange-500/45 text-white border border-amber-300/60 shadow-[0_0_16px_-4px_rgba(255,215,0,0.65)]'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Camera className="h-4 w-4" />
            Manual Snap Mode
          </button>

          <button
            type="button"
            onClick={() => setCameraModeTab('kiosk')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              cameraModeTab === 'kiosk'
                ? 'bg-gradient-to-r from-cyan-500/45 to-emerald-500/45 text-white border border-cyan-300/65 shadow-[0_0_16px_-4px_rgba(0,245,255,0.65)]'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <ScanFace className="h-4 w-4" />
            Auto Face-Scan Kiosk (CC Camera)
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setAddError('');
            setStaffIdInput('');
            setAddModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs sm:text-sm font-bold border border-amber-300/50 shadow-[0_0_20px_-4px_rgba(255,215,0,0.6)] hover:brightness-110 cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Staff by ID to Attendance
        </button>
      </div>

      {/* 2026 Interactive Date Navigation Bar */}
      <DateNav2026
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        loggedDates={loggedDates}
        dotColorClass="bg-emerald-400"
        accentLabel="Present (Camera)"
        onDownloadPdf={onDownloadPdf}
      />

      {cameraModeTab === 'kiosk' ? (
        <AutoFaceKioskScanner
          selectedDate={selectedDate}
          readableDate={dayInfo.readableDate}
          enrolledRosterStaff={visibleRoster
            .map(({ staff }) => staff)
            .filter((s): s is StaffProfile => Boolean(s && s.status === 'active'))}
          dailyAttendance={dailyAttendance}
          onCheckInCapture={onCheckInCapture}
          onCheckOutCapture={onCheckOutCapture}
          onOpenStaffProfile={onOpenStaffProfile}
        />
      ) : (
        <>
          {/* Filter Bar */}
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-amber-300/75 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter attendance roster by ID #, Name..."
              className="glass-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm"
            />
          </div>

      {/* Attendance List */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {visibleRoster.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-slate-200 font-semibold">
              No staff assigned to Live Camera Attendance for {monthMeta.fullName} 2026.
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Staff Attendance is independent of Daily Earnings. Click &ldquo;Add Staff by ID to Attendance&rdquo;
              to capture live Check-In &amp; Check-Out camera attendance.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {visibleRoster.map(({ entry, staff }) => {
              if (!staff) return null;
              const key = String(staff.id);
              const attMap = dailyAttendance[key] || {};
              const record = attMap[selectedDate];
              const isPresentToday = hasLiveCameraProof(record);
              const displayStatus = isPresentToday ? 'Present' : 'Absent';

              const monthDays = DAYS_BY_MONTH[monthMeta.index];
              const startIso = entry.addedAt ? entry.addedAt.slice(0, 10) : '2026-01-01';
              const endIso = todayIst > selectedDate ? todayIst : selectedDate;
              let mPresent = 0;
              let mAbsent = 0;
              for (const d of monthDays) {
                const rec = attMap[d.isoDate];
                if (hasLiveCameraProof(rec)) {
                  mPresent += 1;
                } else if (d.isoDate >= startIso && d.isoDate <= endIso) {
                  mAbsent += 1;
                }
              }

              return (
                <div key={staff.id} className="px-4 sm:px-5 py-4 hover:bg-white/5 space-y-3 transition-colors">
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                    {/* Left: Staff Identity + Default Absent / Camera Present Pill */}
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
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                displayStatus === 'Present'
                                  ? 'bg-emerald-500/25 text-emerald-100 border-emerald-300/60 shadow-[0_0_12px_-2px_rgba(0,255,157,0.65)]'
                                  : 'bg-rose-500/25 text-rose-100 border-rose-400/60 shadow-[0_0_12px_-2px_rgba(255,42,133,0.65)]'
                              }`}
                            >
                              {displayStatus}
                            </span>
                            {record?.totalDuration && record.totalDuration !== '—' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/10 text-cyan-200 border border-white/20 tabular-nums">
                                <Clock className="h-3 w-3" />
                                {record.totalDuration}
                              </span>
                            )}
                            {entry.status === 'resigned' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-200 border border-teal-400/40">
                                Resigned
                              </span>
                            )}
                          </div>
                        }
                      />

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-400 font-medium">
                          {monthMeta.shortName} 2026:
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/18 text-emerald-200 border border-emerald-400/35 font-semibold tabular-nums">
                          Present: {mPresent}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-rose-500/18 text-rose-200 border border-rose-400/35 font-semibold tabular-nums">
                          Absent: {mAbsent}
                        </span>
                      </div>
                    </div>

                    {/* Middle: Side-by-Side Check-In & Check-Out Photos */}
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
                            className="group relative flex items-center gap-2 p-1.5 pr-2.5 rounded-xl glass-accent-emerald hover:brightness-110 cursor-pointer text-left"
                          >
                            <div className="relative h-12 w-12 rounded-lg overflow-hidden border border-emerald-300/60 shrink-0">
                              <img
                                src={record.checkInPhoto}
                                alt="Check-In"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 flex items-center justify-center transition-colors">
                                <ZoomIn className="h-4 w-4 text-white opacity-0 group-hover:opacity-100" />
                              </span>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold uppercase text-emerald-300">
                                Check-In
                              </div>
                              <div className="text-xs font-bold text-white tabular-nums">
                                {record.checkInTime || '—'}
                              </div>
                              <div className="text-[9px] text-emerald-200/80 font-semibold">
                                {record.checkInMethod || 'Manual Snap'}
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
                            className="group relative flex items-center gap-2 p-1.5 pr-2.5 rounded-xl glass-accent-sky hover:brightness-110 cursor-pointer text-left"
                          >
                            <div className="relative h-12 w-12 rounded-lg overflow-hidden border border-sky-300/60 shrink-0">
                              <img
                                src={record.checkOutPhoto}
                                alt="Check-Out"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 flex items-center justify-center transition-colors">
                                <ZoomIn className="h-4 w-4 text-white opacity-0 group-hover:opacity-100" />
                              </span>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold uppercase text-sky-300">
                                Check-Out
                              </div>
                              <div className="text-xs font-bold text-white tabular-nums">
                                {record.checkOutTime || '—'}
                              </div>
                              <div className="text-[9px] text-sky-200/80 font-semibold">
                                {record.checkOutMethod || 'Manual Snap'}
                              </div>
                            </div>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Right: Strict Live Camera Buttons ONLY */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCameraTarget({ staff, mode: 'check-in' })}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          record?.checkInPhoto
                            ? 'bg-emerald-500/35 text-white border-emerald-300/65 shadow-[0_0_16px_-4px_rgba(0,255,157,0.65)] hover:bg-emerald-500/45'
                            : 'bg-emerald-500/18 text-emerald-100 border-emerald-400/40 hover:bg-emerald-500/30'
                        }`}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {record?.checkInPhoto ? 'Re-Capture Check-In' : 'Open Check-In Camera'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setCameraTarget({ staff, mode: 'check-out' })}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          record?.checkOutPhoto
                            ? 'bg-sky-500/35 text-white border-sky-300/65 shadow-[0_0_16px_-4px_rgba(56,189,248,0.65)] hover:bg-sky-500/45'
                            : 'bg-sky-500/18 text-sky-100 border-sky-400/40 hover:bg-sky-500/30'
                        }`}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {record?.checkOutPhoto ? 'Re-Capture Check-Out' : 'Open Check-Out Camera'}
                      </button>

                      {isPresentToday && (
                        <button
                          type="button"
                          onClick={() => onDeleteAttendanceMark(staff.id, selectedDate)}
                          title="Delete this date's camera mark (Password Protected)"
                          className="p-2 rounded-xl text-rose-300 bg-rose-500/15 border border-rose-400/35 hover:bg-rose-500/28 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Row footer actions */}
                  <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenStatement(staff)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-cyan-200 bg-cyan-500/15 border border-cyan-400/30 hover:bg-cyan-500/25 cursor-pointer"
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      2026 Statement
                    </button>

                    <div className="flex items-center gap-1.5">
                      {entry.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => onResignAttendance(staff.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-teal-200 bg-teal-500/15 border border-teal-400/35 hover:bg-teal-500/25 cursor-pointer"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Resign
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteRosterEntry(staff.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-200 bg-rose-500/18 border border-rose-400/40 hover:bg-rose-500/30 cursor-pointer"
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
        </>
      )}

      {/* Live Camera Capture Modal */}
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
            onCheckInCapture(
              cameraTarget.staff.id,
              selectedDate,
              photoDataUrl,
              capturedAt,
              'Manual Snap'
            );
          } else {
            onCheckOutCapture(
              cameraTarget.staff.id,
              selectedDate,
              photoDataUrl,
              capturedAt,
              'Manual Snap'
            );
          }
        }}
      />

      {/* Photo Zoom Lightbox Modal */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040a]/85 backdrop-blur-md p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="glass-panel-dark rounded-2xl max-w-lg w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-white/5 border-b border-white/15 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-bold neon-cyan text-sm truncate">{zoomPhoto.title}</h4>
                <p className="text-xs text-slate-300 truncate">{zoomPhoto.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3 bg-black/50">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050c]/75 backdrop-blur-md p-4">
          <div className="glass-panel-dark rounded-3xl w-full max-w-md overflow-hidden border border-amber-400/35">
            <div className="px-5 py-4 bg-amber-500/15 border-b border-white/15 flex items-center justify-between">
              <h3 className="font-display font-bold neon-gold text-sm sm:text-base">
                Add Staff to Attendance Roster
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-5 space-y-4">
              {addError && (
                <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/50 text-xs font-semibold text-rose-200">
                  {addError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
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
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-1.5">
                  Or quick-select from Staff Personal Details:
                </div>
                {availableToAdd.length === 0 ? (
                  <div className="text-xs text-slate-400 p-3 rounded-xl glass-subcard">
                    All active HR staff are already in Attendance (or create a staff member in Staff Personal
                    Details first).
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto glass-subcard rounded-xl divide-y divide-white/10">
                    {availableToAdd.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setStaffIdInput(String(sp.id))}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between cursor-pointer ${
                          staffIdInput === String(sp.id) ? 'bg-amber-500/20' : 'hover:bg-white/10'
                        }`}
                      >
                        <span className="font-semibold text-slate-100">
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
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 bg-white/10 border border-white/15 hover:bg-white/18 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 border border-amber-300/50 cursor-pointer"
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

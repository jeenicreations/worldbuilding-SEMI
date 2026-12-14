import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Link2,
  Plus,
  Search,
  Trash2,
  UserMinus,
  Video,
  X,
} from 'lucide-react';
import { DateNav2026 } from '../components/DateNav2026';
import { EmployeeBadge } from '../components/EmployeeBadge';
import { isVisibleInMonth } from '../store/useAppStore';
import { EditorProfile, StaffProfile } from '../types';
import { getDayInfo2026, getMonthMetaFromIso } from '../utils/calendar2026';
import { formatEmployeeDisplayName } from '../utils/format';

interface EditorsVideosViewProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  editorsRoster: EditorProfile[];
  staffById: Map<number, StaffProfile>;
  staffProfiles: StaffProfile[];
  dailyVideos: Record<string, Record<string, number>>;
  onAddEditor: (input: {
    fullName: string;
    nickname: string;
    staffId: number | null;
    phone?: string;
  }) => { ok: boolean; error?: string };
  onLinkStaffId: (editorId: string, staffId: number | null) => { ok: boolean; error?: string };
  onSetDailyVideos: (editorId: string, isoDate: string, count: number) => void;
  onDeleteDailyVideo: (editorId: string, isoDate: string) => void;
  onDeleteEditor: (ed: EditorProfile) => void;
  onResignEditor: (ed: EditorProfile) => void;
  onOpenStatement: (ed: EditorProfile) => void;
  onOpenStaffProfile: (staffId: number) => void;
  onDownloadPdf: (isoDate: string) => void;
}

export const EditorsVideosView: React.FC<EditorsVideosViewProps> = ({
  selectedDate,
  onSelectDate,
  editorsRoster,
  staffById,
  staffProfiles,
  dailyVideos,
  onAddEditor,
  onLinkStaffId,
  onSetDailyVideos,
  onDeleteDailyVideo,
  onDeleteEditor,
  onResignEditor,
  onOpenStatement,
  onOpenStaffProfile,
  onDownloadPdf,
}) => {
  const [search, setSearch] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [staffIdInput, setStaffIdInput] = useState('');
  const [addError, setAddError] = useState('');

  const [linkingEd, setLinkingEd] = useState<EditorProfile | null>(null);
  const [linkStaffIdInput, setLinkStaffIdInput] = useState('');
  const [linkError, setLinkError] = useState('');

  const monthMeta = getMonthMetaFromIso(selectedDate);
  const dayInfo = getDayInfo2026(selectedDate);
  const selectedMonthKey = monthMeta.key;

  const loggedDates = useMemo(() => {
    const set = new Set<string>();
    for (const edMap of Object.values(dailyVideos)) {
      for (const [dt, cnt] of Object.entries(edMap)) {
        if (cnt > 0) set.add(dt);
      }
    }
    return set;
  }, [dailyVideos]);

  const visibleRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editorsRoster
      .filter((ed) => isVisibleInMonth(ed.status, ed.resignedMonth, selectedMonthKey))
      .filter((ed) => {
        if (!q) return true;
        return (
          ed.fullName.toLowerCase().includes(q) ||
          ed.nickname.toLowerCase().includes(q) ||
          (ed.staffId && String(ed.staffId) === q) ||
          (ed.staffId && `id #${ed.staffId}`.includes(q))
        );
      });
  }, [editorsRoster, selectedMonthKey, search]);

  const summary = useMemo(() => {
    let dateTotal = 0;
    let monthTotal = 0;
    let total2026 = 0;
    for (const ed of editorsRoster) {
      const vMap = dailyVideos[ed.id] || {};
      for (const [dt, cnt] of Object.entries(vMap)) {
        total2026 += cnt;
        if (dt.startsWith(selectedMonthKey)) monthTotal += cnt;
        if (dt === selectedDate) dateTotal += cnt;
      }
    }
    return { dateTotal, monthTotal, total2026 };
  }, [editorsRoster, dailyVideos, selectedMonthKey, selectedDate]);

  const parsedAddStaffId = staffIdInput.trim() ? Number(staffIdInput.trim()) : null;
  const matchedAddStaff =
    parsedAddStaffId !== null && Number.isInteger(parsedAddStaffId) && parsedAddStaffId > 0
      ? staffById.get(parsedAddStaffId) || null
      : null;

  const handleStaffIdChange = (val: string) => {
    const clean = val.replace(/\D/g, '');
    setStaffIdInput(clean);
    setAddError('');
    if (clean) {
      const found = staffById.get(Number(clean));
      if (found) {
        if (!fullName.trim()) setFullName(found.fullName);
        if (!nickname.trim()) setNickname(found.nickname);
      }
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    if (!fullName.trim() || !nickname.trim()) {
      setAddError('Editor Full Name and Nickname are required.');
      return;
    }

    let staffIdVal: number | null = null;
    if (staffIdInput.trim()) {
      const n = Number(staffIdInput.trim());
      if (!Number.isInteger(n) || n <= 0) {
        setAddError('Staff ID Number must be a positive integer or left blank.');
        return;
      }
      staffIdVal = n;
    }

    const res = onAddEditor({
      fullName: fullName.trim(),
      nickname: nickname.trim(),
      staffId: staffIdVal,
    });
    if (!res.ok) {
      setAddError(res.error || 'Could not add editor.');
      return;
    }
    setFullName('');
    setNickname('');
    setStaffIdInput('');
    setAddModalOpen(false);
  };

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkingEd) return;
    setLinkError('');
    const trimmed = linkStaffIdInput.trim();
    const staffIdVal = trimmed ? Number(trimmed) : null;
    if (trimmed && (!Number.isInteger(staffIdVal) || (staffIdVal ?? 0) <= 0)) {
      setLinkError('Enter a valid Staff ID number or leave empty to unlink.');
      return;
    }
    const res = onLinkStaffId(linkingEd.id, staffIdVal);
    if (!res.ok) {
      setLinkError(res.error || 'Could not link Staff ID.');
      return;
    }
    setLinkingEd(null);
    setLinkStaffIdInput('');
  };

  return (
    <div className="space-y-5">
      {/* Top 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-sky-200 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 flex items-center gap-1.5">
            <Video className="h-3.5 w-3.5" /> Videos Done on Selected Date
          </div>
          <div className="text-2xl font-extrabold text-sky-900 tabular-nums mt-1">
            {summary.dateTotal}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{dayInfo.readableDate}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {monthMeta.shortName} 2026 Total Videos
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {summary.monthTotal}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{monthMeta.fullName} Total</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            2026 Grand Total Videos
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {summary.total2026}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">All editors across 2026</div>
        </div>
      </div>

      {/* 2026 Calendar Navigator */}
      <DateNav2026
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        loggedDates={loggedDates}
        dotColorClass="bg-sky-500"
        accentLabel="Videos Logged"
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
            placeholder="Filter editors by name, nickname, ID #..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setAddError('');
            setAddModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Editor to Videos Log
        </button>
      </div>

      {/* Editors Video Count Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {visibleRoster.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-slate-700 font-semibold">
              No editors added for {monthMeta.fullName} 2026.
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Click &ldquo;Add Editor to Videos Log&rdquo; to track daily video counts (with optional
              Staff ID photo linking).
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-3 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <div className="col-span-5">Editor</div>
              <div className="col-span-3">{dayInfo.readableDate} Videos Done</div>
              <div className="col-span-2 text-right">{monthMeta.shortName} 2026 Videos</div>
              <div className="col-span-2 text-right">Overall 2026 Videos</div>
            </div>

            {visibleRoster.map((ed) => {
              const linkedStaff = ed.staffId !== null ? staffById.get(ed.staffId) || null : null;
              const effectiveColor = linkedStaff?.colorHex || ed.colorHex;
              const vMap = dailyVideos[ed.id] || {};
              const dateVal = vMap[selectedDate] || 0;
              const monthTotal = Object.entries(vMap)
                .filter(([dt]) => dt.startsWith(selectedMonthKey))
                .reduce((s, [, v]) => s + v, 0);
              const yearTotal = Object.values(vMap).reduce((s, v) => s + v, 0);

              return (
                <div key={ed.id} className="px-4 sm:px-5 py-4 hover:bg-slate-50/70">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                    <div className="lg:col-span-5 min-w-0">
                      <EmployeeBadge
                        fullName={ed.fullName}
                        nickname={ed.nickname}
                        colorHex={effectiveColor}
                        staffProfile={linkedStaff}
                        staffId={ed.staffId}
                        phone={ed.phone || linkedStaff?.phone}
                        onOpenStaffProfile={onOpenStaffProfile}
                        extraTag={
                          ed.status === 'resigned' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                              Resigned
                            </span>
                          ) : undefined
                        }
                      />
                    </div>

                    <div className="lg:col-span-3">
                      <label className="lg:hidden block text-[11px] font-semibold text-slate-500 mb-1">
                        {dayInfo.readableDate} Videos Done
                      </label>
                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <Video className="h-3.5 w-3.5 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step={1}
                            value={dateVal === 0 ? '' : dateVal}
                            onChange={(e) => {
                              const raw = e.target.value;
                              onSetDailyVideos(ed.id, selectedDate, raw === '' ? 0 : Number(raw));
                            }}
                            placeholder="0"
                            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-sky-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                          />
                        </div>
                        {dateVal > 0 && (
                          <button
                            type="button"
                            onClick={() => onDeleteDailyVideo(ed.id, selectedDate)}
                            title="Delete this date's video count (Password Protected)"
                            className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-2 lg:text-right flex lg:block items-center justify-between">
                      <span className="lg:hidden text-xs font-semibold text-slate-500">
                        {monthMeta.shortName} 2026 Videos
                      </span>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {monthTotal}
                      </span>
                    </div>

                    <div className="lg:col-span-2 lg:text-right flex lg:block items-center justify-between">
                      <span className="lg:hidden text-xs font-semibold text-slate-500">
                        Overall 2026 Videos
                      </span>
                      <span className="text-sm font-extrabold text-sky-700 tabular-nums">
                        {yearTotal}
                      </span>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenStatement(ed)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                      >
                        <CalendarDays className="h-3.5 w-3.5" />
                        Video History Statement
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setLinkingEd(ed);
                          setLinkStaffIdInput(ed.staffId !== null ? String(ed.staffId) : '');
                          setLinkError('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-violet-700 bg-violet-50 border border-violet-200 hover:bg-violet-100 cursor-pointer"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        {ed.staffId !== null ? `ID #${ed.staffId} Linked` : 'Link Staff ID'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {ed.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => onResignEditor(ed)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Resign
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteEditor(ed)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Editor Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">Add Editor to Videos Log</h3>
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
                  1. Editor Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Karthik Reddy"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  2. Nickname *
                </label>
                <input
                  type="text"
                  required
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="e.g., Karthik"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  3. Staff ID Number (Optional)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={staffIdInput}
                  onChange={(e) => handleStaffIdChange(e.target.value)}
                  placeholder="Enter ID (e.g., 1) to pull Face Photo, or leave blank"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {staffIdInput.trim() && (
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  {matchedAddStaff ? (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold text-emerald-700 uppercase">
                        ✓ HR Record Found — Photo Auto-Linked
                      </div>
                      <EmployeeBadge
                        fullName={matchedAddStaff.fullName}
                        nickname={matchedAddStaff.nickname}
                        colorHex={matchedAddStaff.colorHex}
                        staffProfile={matchedAddStaff}
                        phone={matchedAddStaff.phone}
                        size="sm"
                      />
                    </div>
                  ) : (
                    <div className="text-xs font-semibold text-amber-700">
                      No staff member found with ID #{staffIdInput.trim()} in Staff Personal Details.
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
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
                  Add Editor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Staff ID Modal */}
      {linkingEd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">
                Link Staff ID — {formatEmployeeDisplayName(linkingEd.fullName, linkingEd.nickname)}
              </h3>
              <button
                type="button"
                onClick={() => setLinkingEd(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleLinkSubmit} className="p-5 space-y-4">
              {linkError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {linkError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Staff ID Number (leave blank to unlink)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={linkStaffIdInput}
                  onChange={(e) => setLinkStaffIdInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 1"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {staffProfiles.length > 0 && (
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {staffProfiles.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setLinkStaffIdInput(String(sp.id))}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-semibold text-slate-800">
                        ID #{sp.id} — {formatEmployeeDisplayName(sp.fullName, sp.nickname)}
                      </span>
                      <span className="text-slate-400">{sp.phone}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLinkingEd(null)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
                >
                  Save Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

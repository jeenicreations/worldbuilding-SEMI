import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  CreditCard,
  GraduationCap,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserMinus,
  X,
  ZoomIn,
} from 'lucide-react';
import { StaffProfile } from '../types';
import { calculateAgeFromDOB, formatReadableDate } from '../utils/calendar2026';
import { hexToSoftBg } from '../utils/colors';
import { formatAadhaar, formatEmployeeDisplayName, getInitials } from '../utils/format';

interface StaffPersonalDetailsViewProps {
  staffProfiles: StaffProfile[];
  nextAutoId: number;
  onAddNewClick: () => void;
  onEditClick: (staff: StaffProfile) => void;
  onResignClick: (staff: StaffProfile) => void;
  onDeleteClick: (staff: StaffProfile) => void;
  onViewStatementClick: (staff: StaffProfile) => void;
}

export const StaffPersonalDetailsView: React.FC<StaffPersonalDetailsViewProps> = ({
  staffProfiles,
  nextAutoId,
  onAddNewClick,
  onEditClick,
  onResignClick,
  onDeleteClick,
  onViewStatementClick,
}) => {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'resigned'>('active');
  const [zoomDoc, setZoomDoc] = useState<{ src: string; title: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffProfiles
      .filter((s) => (filterStatus === 'all' ? true : s.status === filterStatus))
      .filter((s) => {
        if (!q) return true;
        return (
          String(s.id) === q ||
          `id #${s.id}`.includes(q) ||
          s.fullName.toLowerCase().includes(q) ||
          s.nickname.toLowerCase().includes(q) ||
          s.phone.includes(q) ||
          s.villageCity.toLowerCase().includes(q) ||
          `${s.mobileDeviceBrand} ${s.mobileDeviceModel}`.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.id - b.id);
  }, [staffProfiles, search, filterStatus]);

  const activeCount = staffProfiles.filter((s) => s.status === 'active').length;
  const resignedCount = staffProfiles.filter((s) => s.status === 'resigned').length;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">Staff Personal Details (HR &amp; ID)</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-50 text-violet-700 border border-violet-200">
              Next Auto ID: #{nextAutoId}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Central Master HR Directory. Adding staff here assigns a permanent sequential ID (1, 2, 3…) and
            does not force them into Daily Earnings or Attendance.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddNewClick}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Staff Member (ID #{nextAutoId})
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID #, Name, Phone, Mobile Device, Village..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 w-fit">
          <button
            type="button"
            onClick={() => setFilterStatus('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filterStatus === 'active' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('resigned')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filterStatus === 'resigned' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Resigned ({resignedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filterStatus === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            All ({staffProfiles.length})
          </button>
        </div>
      </div>

      {/* Staff Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <p className="text-slate-600 font-medium">No staff profiles found.</p>
          <p className="text-sm text-slate-400 mt-1">
            Click &ldquo;Add Staff Member (ID #{nextAutoId})&rdquo; to create your first master HR record.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((staff) => {
            const age = calculateAgeFromDOB(staff.dob);
            const displayName = formatEmployeeDisplayName(staff.fullName, staff.nickname);

            return (
              <div
                key={staff.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col gap-4"
              >
                {/* Top Identity Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {staff.facePhoto ? (
                      <img
                        src={staff.facePhoto}
                        alt={displayName}
                        className="h-16 w-16 rounded-full object-cover border-2 shrink-0"
                        style={{ borderColor: staff.colorHex }}
                      />
                    ) : (
                      <div
                        className="h-16 w-16 rounded-full flex items-center justify-center text-lg font-bold border-2 shrink-0"
                        style={{
                          backgroundColor: hexToSoftBg(staff.colorHex, 0.14),
                          borderColor: staff.colorHex,
                          color: staff.colorHex,
                        }}
                      >
                        {getInitials(staff.fullName, staff.nickname)}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-bold">
                          ID #{staff.id}
                        </span>
                        {staff.status === 'resigned' && (
                          <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[11px] font-semibold">
                            Resigned {formatReadableDate(staff.resignedDate || '')}
                          </span>
                        )}
                        {staff.bloodGroup && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                            {staff.bloodGroup}
                          </span>
                        )}
                      </div>
                      <div
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-bold border max-w-full"
                        style={{
                          backgroundColor: hexToSoftBg(staff.colorHex, 0.12),
                          borderColor: hexToSoftBg(staff.colorHex, 0.35),
                          color: staff.colorHex,
                        }}
                      >
                        <span
                          className="h-2 w-2 rounded-full mr-1.5 shrink-0"
                          style={{ backgroundColor: staff.colorHex }}
                        />
                        <span className="truncate">{displayName}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5" />
                        {staff.jobRole || 'Staff Member'} • Joined {formatReadableDate(staff.joiningDate)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-slate-400 font-semibold uppercase text-[10px] flex items-center gap-1">
                      <Phone className="h-3 w-3" /> Employee Phone
                    </div>
                    <a
                      href={`tel:${staff.phone}`}
                      className="text-slate-900 font-bold text-sm hover:underline tabular-nums"
                    >
                      {staff.phone}
                    </a>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-slate-400 font-semibold uppercase text-[10px] flex items-center gap-1">
                      <Smartphone className="h-3 w-3" /> Mobile Device
                    </div>
                    <div className="text-slate-900 font-bold text-sm truncate">
                      {staff.mobileDeviceBrand} {staff.mobileDeviceModel}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-slate-400 font-semibold uppercase text-[10px] flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3" /> Aadhaar Number
                    </div>
                    <div className="text-slate-800 font-mono font-semibold tabular-nums">
                      {staff.aadhaar ? formatAadhaar(staff.aadhaar) : '—'}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-slate-400 font-semibold uppercase text-[10px] flex items-center gap-1">
                      <Phone className="h-3 w-3" /> Father&apos;s / Parent&apos;s Phone
                    </div>
                    {staff.fatherPhone ? (
                      <a
                        href={`tel:${staff.fatherPhone}`}
                        className="text-slate-800 font-semibold hover:underline tabular-nums"
                      >
                        {staff.fatherPhone}
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-slate-400 font-semibold uppercase text-[10px] flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> Village / City
                    </div>
                    <div className="text-slate-800 font-semibold truncate">
                      {staff.villageCity || '—'}
                    </div>
                    {staff.address && (
                      <div className="text-slate-500 text-[11px] truncate">{staff.address}</div>
                    )}
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-slate-400 font-semibold uppercase text-[10px] flex items-center gap-1">
                      <GraduationCap className="h-3 w-3" /> Education &amp; Status
                    </div>
                    <div className="text-slate-800 font-semibold truncate">
                      {staff.degreeStatus}
                      {staff.courseSpecialization ? ` (${staff.courseSpecialization})` : ''}
                    </div>
                    <div className="text-slate-500 text-[11px]">
                      {staff.maritalStatus}
                      {staff.dob ? ` • ${age ?? '—'} Yrs (${formatReadableDate(staff.dob)})` : ''}
                    </div>
                  </div>

                  {staff.upiId && (
                    <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-2">
                      <CreditCard className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="text-slate-500 font-medium">UPI:</span>
                      <span className="text-slate-900 font-semibold">{staff.upiId}</span>
                    </div>
                  )}

                  {(staff.aadhaarFrontPhoto || staff.aadhaarBackPhoto) && (
                    <div className="sm:col-span-2 p-2.5 rounded-xl bg-violet-50/40 border border-violet-200 flex items-center justify-between gap-3">
                      <span className="text-[11px] font-bold text-violet-900 uppercase">
                        Aadhaar Photos
                      </span>
                      <div className="flex items-center gap-2">
                        {staff.aadhaarFrontPhoto && (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomDoc({
                                src: staff.aadhaarFrontPhoto,
                                title: `ID #${staff.id} — Aadhaar Front`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 p-1 pr-2 rounded-lg bg-white border border-violet-200 hover:bg-violet-50 cursor-pointer"
                          >
                            <img
                              src={staff.aadhaarFrontPhoto}
                              alt="Front"
                              className="h-7 w-10 rounded object-cover"
                            />
                            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-0.5">
                              Front <ZoomIn className="h-3 w-3 text-violet-600" />
                            </span>
                          </button>
                        )}
                        {staff.aadhaarBackPhoto && (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomDoc({
                                src: staff.aadhaarBackPhoto,
                                title: `ID #${staff.id} — Aadhaar Back`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 p-1 pr-2 rounded-lg bg-white border border-violet-200 hover:bg-violet-50 cursor-pointer"
                          >
                            <img
                              src={staff.aadhaarBackPhoto}
                              alt="Back"
                              className="h-7 w-10 rounded object-cover"
                            />
                            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-0.5">
                              Back <ZoomIn className="h-3 w-3 text-violet-600" />
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onViewStatementClick(staff)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    2026 Statement
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditClick(staff)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    {staff.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => onResignClick(staff)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 border border-teal-200 bg-teal-50 hover:bg-teal-100 cursor-pointer"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        Resign
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteClick(staff)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50 hover:bg-rose-100 cursor-pointer"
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

      {zoomDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setZoomDoc(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-slate-900 text-sm">{zoomDoc.title}</h4>
              <button
                type="button"
                onClick={() => setZoomDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-900">
              <img
                src={zoomDoc.src}
                alt={zoomDoc.title}
                className="w-full max-h-[70vh] object-contain rounded-xl mx-auto"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  Briefcase,
  CreditCard,
  Droplets,
  GraduationCap,
  Heart,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  Smartphone,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { StaffProfile } from '../types';
import { calculateAgeFromDOB, formatReadableDate } from '../utils/calendar2026';
import { hexToSoftBg } from '../utils/colors';
import { formatAadhaar, formatEmployeeDisplayName, getInitials } from '../utils/format';

interface StaffProfileDetailModalProps {
  staff: StaffProfile | null;
  onClose: () => void;
  onEdit: (staff: StaffProfile) => void;
}

export const StaffProfileDetailModal: React.FC<StaffProfileDetailModalProps> = ({
  staff,
  onClose,
  onEdit,
}) => {
  const [zoomDoc, setZoomDoc] = useState<{ src: string; title: string } | null>(null);
  if (!staff) return null;
  const age = calculateAgeFromDOB(staff.dob);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-bold">
              ID #{staff.id}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Master HR Record
            </span>
            {staff.status === 'resigned' && (
              <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-xs font-semibold">
                Resigned ({formatReadableDate(staff.resignedDate || '')})
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(staff);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Identity Banner */}
          <div className="flex items-center gap-4">
            {staff.facePhoto ? (
              <img
                src={staff.facePhoto}
                alt={staff.fullName}
                className="h-20 w-20 rounded-full object-cover border-3 shrink-0"
                style={{ borderColor: staff.colorHex }}
              />
            ) : (
              <div
                className="h-20 w-20 rounded-full flex items-center justify-center text-xl font-bold border-3 shrink-0"
                style={{
                  backgroundColor: hexToSoftBg(staff.colorHex, 0.14),
                  borderColor: staff.colorHex,
                  color: staff.colorHex,
                }}
              >
                {getInitials(staff.fullName, staff.nickname)}
              </div>
            )}
            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {formatEmployeeDisplayName(staff.fullName, staff.nickname)}
              </h3>
              <p className="text-sm text-slate-600 flex items-center gap-1.5 mt-0.5">
                <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                {staff.jobRole || 'Staff Member'} • Joined {formatReadableDate(staff.joiningDate)}
              </p>
            </div>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                <Phone className="h-3 w-3" /> Employee Phone
              </div>
              <a href={`tel:${staff.phone}`} className="font-bold text-slate-900 hover:underline mt-0.5 block tabular-nums">
                {staff.phone}
              </a>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                <Smartphone className="h-3 w-3" /> Mobile Device
              </div>
              <div className="font-bold text-slate-900 mt-0.5">
                {staff.mobileDeviceBrand} {staff.mobileDeviceModel}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" /> Aadhaar Number
              </div>
              <div className="font-bold font-mono text-slate-900 mt-0.5 tabular-nums">
                {staff.aadhaar ? formatAadhaar(staff.aadhaar) : 'Not provided'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                <Phone className="h-3 w-3" /> Father&apos;s / Parent&apos;s Phone
              </div>
              {staff.fatherPhone ? (
                <a href={`tel:${staff.fatherPhone}`} className="font-bold text-slate-900 hover:underline mt-0.5 block tabular-nums">
                  {staff.fatherPhone}
                </a>
              ) : (
                <div className="text-slate-400 mt-0.5">Not provided</div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                <MapPin className="h-3 w-3" /> Village / City &amp; Address
              </div>
              <div className="font-semibold text-slate-900 mt-0.5">{staff.villageCity || '—'}</div>
              {staff.address && <div className="text-xs text-slate-600 mt-0.5">{staff.address}</div>}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                <User className="h-3 w-3" /> DOB &amp; Age
              </div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {staff.dob ? `${formatReadableDate(staff.dob)} (${age ?? '—'} Years)` : 'Not provided'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                <Heart className="h-3 w-3" /> Marital Status &amp; Blood Group
              </div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {staff.maritalStatus}
                {staff.bloodGroup ? ` • Blood: ${staff.bloodGroup}` : ''}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                <GraduationCap className="h-3 w-3" /> Education / Degree
              </div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {staff.degreeStatus}
                {staff.courseSpecialization ? ` — ${staff.courseSpecialization}` : ''}
              </div>
            </div>

            <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                  <CreditCard className="h-3 w-3" /> UPI ID / Payment Details
                </div>
                <div className="font-semibold text-slate-900 mt-0.5">{staff.upiId || 'Not provided'}</div>
              </div>
              {staff.bloodGroup && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                  <Droplets className="h-3 w-3" /> {staff.bloodGroup}
                </span>
              )}
            </div>

            {(staff.aadhaarFrontPhoto || staff.aadhaarBackPhoto) && (
              <div className="sm:col-span-2 p-3 rounded-xl bg-violet-50/50 border border-violet-200 space-y-2">
                <div className="text-[11px] font-bold text-violet-900 uppercase">
                  Aadhaar Card Photos (Click to Zoom)
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {staff.aadhaarFrontPhoto && (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomDoc({
                          src: staff.aadhaarFrontPhoto,
                          title: `ID #${staff.id} — Aadhaar Front`,
                        })
                      }
                      className="group relative rounded-xl overflow-hidden border border-violet-200 bg-white aspect-video cursor-pointer"
                    >
                      <img
                        src={staff.aadhaarFrontPhoto}
                        alt="Aadhaar Front"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-bold">
                        Front
                      </span>
                      <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/25 flex items-center justify-center">
                        <ZoomIn className="h-5 w-5 text-white opacity-0 group-hover:opacity-100" />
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
                      className="group relative rounded-xl overflow-hidden border border-violet-200 bg-white aspect-video cursor-pointer"
                    >
                      <img
                        src={staff.aadhaarBackPhoto}
                        alt="Aadhaar Back"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-bold">
                        Back
                      </span>
                      <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/25 flex items-center justify-center">
                        <ZoomIn className="h-5 w-5 text-white opacity-0 group-hover:opacity-100" />
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {zoomDoc && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 p-4"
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

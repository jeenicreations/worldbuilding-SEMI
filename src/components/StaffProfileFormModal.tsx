import React, { useEffect, useState } from 'react';
import { Camera, Smartphone, Upload, X } from 'lucide-react';
import { DegreeStatus, MaritalStatus, StaffProfile } from '../types';
import { calculateAgeFromDOB, getTodayIST2026 } from '../utils/calendar2026';
import { cleanDigits, formatAadhaar } from '../utils/format';
import { compressFacePhoto } from '../utils/image';

const MOBILE_BRAND_PRESETS = [
  'iPhone',
  'Samsung',
  'Redmi',
  'Vivo',
  'Realme',
  'OnePlus',
  'Oppo',
  'Motorola',
  'Nothing',
  'Other',
];

const DEGREE_OPTIONS: DegreeStatus[] = [
  'Degree Completed',
  'Degree Pursuing',
  'Intermediate (10+2)',
  'SSC (10th)',
  'Other',
];

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

interface StaffProfileFormModalProps {
  isOpen: boolean;
  nextAutoId: number;
  editingStaff?: StaffProfile | null;
  onClose: () => void;
  onSave: (
    data: Omit<StaffProfile, 'id' | 'colorHex' | 'status' | 'createdAt'>,
    editingId?: number
  ) => { ok: boolean; error?: string };
}

export const StaffProfileFormModal: React.FC<StaffProfileFormModalProps> = ({
  isOpen,
  nextAutoId,
  editingStaff,
  onClose,
  onSave,
}) => {
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [facePhoto, setFacePhoto] = useState('');
  const [phone, setPhone] = useState('');
  const [mobileDeviceBrand, setMobileDeviceBrand] = useState('Samsung');
  const [mobileDeviceModel, setMobileDeviceModel] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');
  const [villageCity, setVillageCity] = useState('');
  const [address, setAddress] = useState('');
  const [dob, setDob] = useState('');
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>('Unmarried');
  const [degreeStatus, setDegreeStatus] = useState<DegreeStatus>('Degree Completed');
  const [courseSpecialization, setCourseSpecialization] = useState('');
  const [joiningDate, setJoiningDate] = useState(getTodayIST2026());
  const [jobRole, setJobRole] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [upiId, setUpiId] = useState('');
  const [error, setError] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingStaff) {
      setFullName(editingStaff.fullName);
      setNickname(editingStaff.nickname);
      setFacePhoto(editingStaff.facePhoto);
      setPhone(editingStaff.phone);
      setMobileDeviceBrand(editingStaff.mobileDeviceBrand || 'Samsung');
      setMobileDeviceModel(editingStaff.mobileDeviceModel || '');
      setAadhaar(editingStaff.aadhaar);
      setFatherPhone(editingStaff.fatherPhone);
      setVillageCity(editingStaff.villageCity);
      setAddress(editingStaff.address);
      setDob(editingStaff.dob);
      setMaritalStatus(editingStaff.maritalStatus);
      setDegreeStatus(editingStaff.degreeStatus);
      setCourseSpecialization(editingStaff.courseSpecialization);
      setJoiningDate(editingStaff.joiningDate || getTodayIST2026());
      setJobRole(editingStaff.jobRole);
      setBloodGroup(editingStaff.bloodGroup);
      setUpiId(editingStaff.upiId);
    } else {
      setFullName('');
      setNickname('');
      setFacePhoto('');
      setPhone('');
      setMobileDeviceBrand('Samsung');
      setMobileDeviceModel('');
      setAadhaar('');
      setFatherPhone('');
      setVillageCity('');
      setAddress('');
      setDob('');
      setMaritalStatus('Unmarried');
      setDegreeStatus('Degree Completed');
      setCourseSpecialization('');
      setJoiningDate(getTodayIST2026());
      setJobRole('');
      setBloodGroup('');
      setUpiId('');
    }
    setError('');
  }, [isOpen, editingStaff]);

  if (!isOpen) return null;

  const calculatedAge = calculateAgeFromDOB(dob);
  const displayId = editingStaff ? editingStaff.id : nextAutoId;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setPhotoBusy(true);
    try {
      const compressed = await compressFacePhoto(file);
      setFacePhoto(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !nickname.trim()) {
      setError('Full Name and Nickname are required.');
      return;
    }
    if (phone.length !== 10) {
      setError('Employee Phone Number must be exactly 10 digits.');
      return;
    }
    if (!mobileDeviceBrand.trim() || !mobileDeviceModel.trim()) {
      setError('Mobile Device Brand & Model is required (e.g., Samsung Galaxy A54).');
      return;
    }
    if (aadhaar && aadhaar.length !== 12) {
      setError('Aadhaar Number must be exactly 12 digits.');
      return;
    }
    if (fatherPhone && fatherPhone.length !== 10) {
      setError("Father's / Parent's Phone Number must be 10 digits.");
      return;
    }

    const res = onSave(
      {
        fullName: fullName.trim(),
        nickname: nickname.trim(),
        facePhoto,
        phone,
        mobileDeviceBrand: mobileDeviceBrand.trim(),
        mobileDeviceModel: mobileDeviceModel.trim(),
        aadhaar,
        fatherPhone,
        villageCity: villageCity.trim(),
        address: address.trim(),
        dob,
        maritalStatus,
        degreeStatus,
        courseSpecialization: courseSpecialization.trim(),
        joiningDate,
        jobRole: jobRole.trim(),
        bloodGroup,
        upiId: upiId.trim(),
      },
      editingStaff?.id
    );

    if (!res.ok) {
      setError(res.error || 'Could not save staff profile.');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header with Auto-Assigned Unique Sequential ID */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-bold tracking-wide">
              ID #{displayId} {editingStaff ? '(Locked)' : '(Auto-Assigned)'}
            </span>
            <h3 className="font-bold text-slate-900 text-base sm:text-lg">
              {editingStaff ? 'Edit Staff Personal Details' : 'Add New Staff Member (HR & ID)'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Photo + Basic Identity */}
          <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 rounded-full border-2 border-slate-300 bg-white overflow-hidden flex items-center justify-center shrink-0">
                {facePhoto ? (
                  <img src={facePhoto} alt="Staff Face" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-7 w-7 text-slate-400" />
                )}
              </div>
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {photoBusy ? 'Processing...' : facePhoto ? 'Change Face Photo' : 'Upload Face Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {facePhoto && (
                  <button
                    type="button"
                    onClick={() => setFacePhoto('')}
                    className="block text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove photo
                  </button>
                )}
                <p className="text-[11px] text-slate-500">Photo only (JPEG, PNG, WebP). Auto-cropped.</p>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Anjali Sharma"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nickname *
                </label>
                <input
                  type="text"
                  required
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="e.g., Anju"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Contact, Mobile Device & Aadhaar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employee Phone Number (10 digits) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(cleanDigits(e.target.value, 10))}
                placeholder="9876543210"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Aadhaar Number (12 digits)
              </label>
              <input
                type="text"
                value={formatAadhaar(aadhaar)}
                onChange={(e) => setAadhaar(cleanDigits(e.target.value, 12))}
                placeholder="XXXX XXXX XXXX"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {/* Required Mobile Device Brand & Model */}
            <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Smartphone className="h-3.5 w-3.5 text-slate-600" />
                Mobile Device (Brand &amp; Model) *
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MOBILE_BRAND_PRESETS.map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => setMobileDeviceBrand(brand)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      mobileDeviceBrand === brand
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {brand}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={mobileDeviceBrand}
                  onChange={(e) => setMobileDeviceBrand(e.target.value)}
                  placeholder="Brand (e.g., Samsung, iPhone, Redmi)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <input
                  type="text"
                  required
                  value={mobileDeviceModel}
                  onChange={(e) => setMobileDeviceModel(e.target.value)}
                  placeholder="Model (e.g., Galaxy A54, Note 13, 15)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Father&apos;s / Parent&apos;s Phone Number
              </label>
              <input
                type="tel"
                value={fatherPhone}
                onChange={(e) => setFatherPhone(cleanDigits(e.target.value, 10))}
                placeholder="10-digit emergency number"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Village / Town / City Name
              </label>
              <input
                type="text"
                value={villageCity}
                onChange={(e) => setVillageCity(e.target.value)}
                placeholder="e.g., Vijayawada"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Residential Address (Optional)
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Door no, Street, Mandal, District, Pincode"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {/* DOB, Age, Marital & Education */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date of Birth (DOB)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dob}
                  max="2015-12-31"
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                {calculatedAge !== null && (
                  <span className="shrink-0 px-2.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 whitespace-nowrap">
                    {calculatedAge} Yrs
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Marital Status
              </label>
              <select
                value={maritalStatus}
                onChange={(e) => setMaritalStatus(e.target.value as MaritalStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="Unmarried">Unmarried</option>
                <option value="Married">Married</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Education / Degree Status
              </label>
              <select
                value={degreeStatus}
                onChange={(e) => setDegreeStatus(e.target.value as DegreeStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {DEGREE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Course / Specialization
              </label>
              <input
                type="text"
                value={courseSpecialization}
                onChange={(e) => setCourseSpecialization(e.target.value)}
                placeholder="e.g., B.Com, B.Tech, MPC"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date of Joining (2026)
              </label>
              <input
                type="date"
                min="2026-01-01"
                max="2026-12-31"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Job Role / Designation
              </label>
              <input
                type="text"
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                placeholder="e.g., Site Supervisor, Mason, Helper"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Blood Group
              </label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="">Select...</option>
                {BLOOD_GROUPS.filter(Boolean).map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                UPI ID / Payment Details
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g., 9876543210@ybl or GPay / PhonePe"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
            >
              {editingStaff ? `Save Changes (ID #${displayId})` : `Create Staff (ID #${displayId})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

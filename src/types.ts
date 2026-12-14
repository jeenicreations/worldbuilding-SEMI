export type AttendanceStatus = 'Present' | 'Half Day' | 'Absent';

export interface AttendanceRecord {
  status: AttendanceStatus;
  checkInTime?: string; // e.g., '09:32 AM'
  checkInPhoto?: string; // Base64 JPEG (0.7 quality)
  checkInTimestamp?: string; // ISO timestamp for accurate duration math
  checkOutTime?: string; // e.g., '06:15 PM'
  checkOutPhoto?: string; // Base64 JPEG (0.7 quality)
  checkOutTimestamp?: string; // ISO timestamp
  totalDuration?: string; // e.g., '8h 43m'
}

export type MaritalStatus = 'Unmarried' | 'Married';

export type DegreeStatus =
  | 'Degree Completed'
  | 'Degree Pursuing'
  | 'Intermediate (10+2)'
  | 'SSC (10th)'
  | 'Other';

export type NavSection =
  | 'daily-earnings'
  | 'daily-incentives'
  | 'staff-attendance'
  | 'staff-details'
  | 'salary-payouts'
  | 'old-employees'
  | 'recently-deleted'
  | 'sheets-settings';

export interface StaffProfile {
  id: number; // Strictly sequential 1, 2, 3... never reused
  fullName: string;
  nickname: string;
  facePhoto: string; // Base64 data URL (compressed) or ''
  phone: string;
  mobileDeviceBrand: string;
  mobileDeviceModel: string;
  aadhaar: string; // 12 digits
  fatherPhone: string;
  villageCity: string;
  address: string;
  dob: string; // YYYY-MM-DD
  maritalStatus: MaritalStatus;
  degreeStatus: DegreeStatus;
  courseSpecialization: string;
  joiningDate: string; // YYYY-MM-DD (2026)
  jobRole: string;
  bloodGroup: string;
  upiId: string;
  colorHex: string;
  status: 'active' | 'resigned';
  resignedDate?: string;
  resignedMonth?: string; // YYYY-MM
  createdAt: string;
}

export interface EarningsEmployee {
  id: string; // Stable key e.g. 'er_1'
  fullName: string;
  nickname: string;
  staffId: number | null; // Optional link to StaffProfile.id
  phone: string;
  colorHex: string;
  status: 'active' | 'resigned';
  resignedDate?: string;
  resignedMonth?: string; // YYYY-MM
  createdAt: string;
}

export interface AttendanceRosterEntry {
  staffId: number;
  addedAt: string;
  status: 'active' | 'resigned';
  resignedDate?: string;
  resignedMonth?: string;
}

export interface SalaryPayout {
  id: string;
  employeeId: string; // EarningsEmployee.id
  date: string; // YYYY-MM-DD
  amount: number;
  note: string;
  timestamp: string;
}

export interface OldEmployeeRecord {
  archiveId: string;
  source: 'earnings' | 'staff' | 'attendance';
  employeeId: string;
  staffId: number | null;
  fullName: string;
  nickname: string;
  colorHex: string;
  resignedDate: string; // YYYY-MM-DD
  resignedMonth: string; // YYYY-MM
  finalTotals: {
    earnings2026: number;
    incentives2026: number;
    combinedEarned2026: number;
    salaryTaken2026: number;
    remainingBalance: number;
    attendanceCounts?: {
      present: number;
      halfDay: number;
      absent: number;
    };
  };
}

export type RecentlyDeletedCategory =
  | 'Daily Earning'
  | 'Daily Incentive'
  | 'Attendance Mark'
  | 'Salary Payout'
  | 'Earnings Employee'
  | 'Staff Profile'
  | 'Attendance Roster Entry';

export interface RecentlyDeletedItem {
  deleteId: string;
  category: RecentlyDeletedCategory;
  deletedAt: string;
  recordDate?: string;
  label: string;
  amount?: number;
  originalData: Record<string, unknown>;
}

export interface AppSettings {
  googleSheetsUrl: string;
  sheetTitle: string;
  lastSyncedAt: string | null;
  autoSyncEnabled: boolean;
}

export interface AppDataStore {
  version: number;
  staffProfiles: StaffProfile[];
  earningsRoster: EarningsEmployee[];
  dailyEarnings: Record<string, Record<string, number>>;
  dailyIncentives: Record<string, Record<string, number>>;
  attendanceRoster: AttendanceRosterEntry[];
  dailyAttendance: Record<string, Record<string, AttendanceRecord>>;
  salaryPayouts: SalaryPayout[];
  oldEmployees: OldEmployeeRecord[];
  recentlyDeleted: RecentlyDeletedItem[];
  idSequenceCounter: number;
  settings: AppSettings;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'not-configured';

export type DbSyncStatus =
  | 'checking'
  | 'synced'
  | 'syncing'
  | 'not-configured'
  | 'offline'
  | 'error';


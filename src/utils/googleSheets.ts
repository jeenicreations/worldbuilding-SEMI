import { AppDataStore } from '../types';
import { DAYS_BY_MONTH, MONTHS_2026, formatReadableDate } from './calendar2026';

export interface SyncPayload {
  action: 'sync_all' | 'test_connection';
  sheetTitle: string;
  syncedAt: string;
  data?: {
    monthlySheets: Array<{
      tabName: string;
      monthKey: string;
      rows: Array<Record<string, string | number>>;
    }>;
    incentives2026: Array<Record<string, string | number>>;
    attendance2026: Array<Record<string, string | number>>;
    staffPersonalDetails: Array<Record<string, string | number>>;
    masterSummary2026: Array<Record<string, string | number>>;
    salaryPayouts2026: Array<Record<string, string | number>>;
    oldEmployees: Array<Record<string, string | number>>;
    recentlyDeletedAuditLog: Array<Record<string, string | number>>;
  };
}

export function buildGoogleSheetsPayload(store: AppDataStore): SyncPayload {
  const staffMap = new Map(store.staffProfiles.map((s) => [s.id, s]));

  // 1. Jan 2026 through Dec 2026 sheets (both YYYY-MM-DD and DD MMM YYYY)
  const monthlySheets = MONTHS_2026.map((month) => {
    const days = DAYS_BY_MONTH[month.index];
    const rows: Array<Record<string, string | number>> = [];

    for (const emp of store.earningsRoster) {
      const empEarnings = store.dailyEarnings[emp.id] || {};
      for (const day of days) {
        const amt = empEarnings[day.isoDate] || 0;
        if (amt > 0) {
          rows.push({
            'ISO Date (YYYY-MM-DD)': day.isoDate,
            'Readable Date (DD MMM YYYY)': day.readableDate,
            Weekday: day.fullWeekday,
            'Employee ID': emp.staffId ? `ID #${emp.staffId}` : 'Unlinked',
            'Employee Name': emp.fullName,
            Nickname: emp.nickname,
            'Display Label': `${emp.fullName} (${emp.nickname})`,
            'Daily Earning (INR)': amt,
            Status: emp.status === 'resigned' ? `Resigned (${formatReadableDate(emp.resignedDate || '')})` : 'Active',
          });
        }
      }
    }

    return {
      tabName: month.sheetTabName,
      monthKey: month.key,
      rows,
    };
  });

  // 2. Daily Incentives 2026
  const incentives2026: Array<Record<string, string | number>> = [];
  for (const emp of store.earningsRoster) {
    const empInc = store.dailyIncentives[emp.id] || {};
    for (const [isoDate, amt] of Object.entries(empInc).sort(([a], [b]) => a.localeCompare(b))) {
      if (amt > 0) {
        incentives2026.push({
          'ISO Date (YYYY-MM-DD)': isoDate,
          'Readable Date (DD MMM YYYY)': formatReadableDate(isoDate),
          'Employee ID': emp.staffId ? `ID #${emp.staffId}` : 'Unlinked',
          'Employee Name': emp.fullName,
          Nickname: emp.nickname,
          'Incentive (INR)': amt,
        });
      }
    }
  }

  // 3. Staff Attendance 2026
  const attendance2026: Array<Record<string, string | number>> = [];
  for (const entry of store.attendanceRoster) {
    const staff = staffMap.get(entry.staffId);
    const attMap = store.dailyAttendance[String(entry.staffId)] || {};
    for (const [isoDate, rec] of Object.entries(attMap).sort(([a], [b]) => a.localeCompare(b))) {
      attendance2026.push({
        'ISO Date (YYYY-MM-DD)': isoDate,
        'Readable Date (DD MMM YYYY)': formatReadableDate(isoDate),
        'Staff ID': entry.staffId,
        'Employee Name': staff ? staff.fullName : `Staff #${entry.staffId}`,
        Nickname: staff ? staff.nickname : '',
        'Attendance Status': rec.status,
        'Check-In Time (IST)': rec.checkInTime || '',
        'Check-Out Time (IST)': rec.checkOutTime || '',
        'Total Duration': rec.totalDuration || '',
      });
    }
  }

  // 4. Staff Personal Details
  const staffPersonalDetails = store.staffProfiles.map((s) => ({
    'Employee ID': s.id,
    'Full Name': s.fullName,
    Nickname: s.nickname,
    Phone: s.phone,
    'Mobile Device Brand & Model': `${s.mobileDeviceBrand} ${s.mobileDeviceModel}`.trim(),
    'Aadhaar Number': s.aadhaar,
    "Father's Phone": s.fatherPhone,
    'Village / City': s.villageCity,
    Address: s.address,
    'DOB (YYYY-MM-DD)': s.dob,
    'DOB (Readable)': formatReadableDate(s.dob),
    'Marital Status': s.maritalStatus,
    'Degree Status': s.degreeStatus,
    'Course / Specialization': s.courseSpecialization,
    'Joining Date (YYYY-MM-DD)': s.joiningDate,
    'Joining Date (Readable)': formatReadableDate(s.joiningDate),
    'Job Role': s.jobRole,
    'Blood Group': s.bloodGroup,
    'UPI ID': s.upiId,
    'Label Color': s.colorHex,
    Status: s.status === 'resigned' ? 'Resigned' : 'Active',
  }));

  // 5. Master Summary 2026
  const masterSummary2026 = store.earningsRoster.map((emp) => {
    const earnings2026 = Object.values(store.dailyEarnings[emp.id] || {}).reduce((a, b) => a + b, 0);
    const incentives2026Total = Object.values(store.dailyIncentives[emp.id] || {}).reduce((a, b) => a + b, 0);
    const combinedEarned = earnings2026 + incentives2026Total;
    const salaryTaken = store.salaryPayouts
      .filter((p) => p.employeeId === emp.id)
      .reduce((a, p) => a + p.amount, 0);
    const remaining = combinedEarned - salaryTaken;

    return {
      'Employee ID': emp.staffId ? `ID #${emp.staffId}` : 'Unlinked',
      'Full Name': emp.fullName,
      Nickname: emp.nickname,
      Phone: emp.phone || (emp.staffId ? staffMap.get(emp.staffId)?.phone || '' : ''),
      '2026 Daily Earnings (INR)': earnings2026,
      '2026 Incentives (INR)': incentives2026Total,
      'Combined Total Earned (INR)': combinedEarned,
      'Total Salary Taken (INR)': salaryTaken,
      'Remaining Balance Due (INR)': remaining,
      Status: emp.status === 'resigned' ? `Resigned (${formatReadableDate(emp.resignedDate || '')})` : 'Active',
    };
  });

  // 6. Salary Payouts 2026
  const empMap = new Map(store.earningsRoster.map((e) => [e.id, e]));
  const salaryPayouts2026 = store.salaryPayouts.map((p) => {
    const emp = empMap.get(p.employeeId);
    return {
      'Payout ID': p.id,
      'ISO Date (YYYY-MM-DD)': p.date,
      'Readable Date (DD MMM YYYY)': formatReadableDate(p.date),
      'Employee ID': emp?.staffId ? `ID #${emp.staffId}` : 'Unlinked',
      'Employee Name': emp ? `${emp.fullName} (${emp.nickname})` : p.employeeId,
      'Amount Taken (INR)': p.amount,
      Note: p.note,
      Timestamp: p.timestamp,
    };
  });

  // 7. Old Employees
  const oldEmployees = store.oldEmployees.map((old) => ({
    'Employee ID': old.staffId ? `ID #${old.staffId}` : old.employeeId,
    Source: old.source,
    'Full Name': old.fullName,
    Nickname: old.nickname,
    'Resigned Date (YYYY-MM-DD)': old.resignedDate,
    'Resigned Date (Readable)': formatReadableDate(old.resignedDate),
    'Resigned Month': old.resignedMonth,
    'Earnings 2026 (INR)': old.finalTotals.earnings2026,
    'Incentives 2026 (INR)': old.finalTotals.incentives2026,
    'Combined Earned 2026 (INR)': old.finalTotals.combinedEarned2026,
    'Salary Taken 2026 (INR)': old.finalTotals.salaryTaken2026,
    'Remaining Balance (INR)': old.finalTotals.remainingBalance,
  }));

  // 8. Recently Deleted & Audit Log
  const recentlyDeletedAuditLog = store.recentlyDeleted.map((item) => ({
    'Delete ID': item.deleteId,
    Category: item.category,
    'Deleted At': item.deletedAt,
    'Record ISO Date (YYYY-MM-DD)': item.recordDate || '',
    'Record Readable Date (DD MMM YYYY)': item.recordDate ? formatReadableDate(item.recordDate) : '',
    Details: item.label,
    'Amount (INR)': item.amount ?? '',
  }));

  return {
    action: 'sync_all',
    sheetTitle: store.settings.sheetTitle || 'WORLDBUILDING PAYMENTS - 2026 Earnings',
    syncedAt: new Date().toISOString(),
    data: {
      monthlySheets,
      incentives2026,
      attendance2026,
      staffPersonalDetails,
      masterSummary2026,
      salaryPayouts2026,
      oldEmployees,
      recentlyDeletedAuditLog,
    },
  };
}

export async function pushToGoogleSheets(
  url: string,
  payload: SyncPayload
): Promise<{ ok: boolean; message: string }> {
  const trimmed = url.trim();
  if (!trimmed) {
    return { ok: false, message: 'No Google Apps Script Web App URL configured.' };
  }

  // Apps Script Web Apps work reliably with text/plain POST (avoids preflight CORS issues)
  try {
    const res = await fetch(trimmed, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        if (json && json.status === 'ok') {
          return { ok: true, message: json.message || 'Synced to Google Sheets successfully.' };
        }
        return { ok: false, message: json.message || 'Apps Script returned an error.' };
      } catch {
        return { ok: true, message: 'Synced to Google Sheets.' };
      }
    }

    return { ok: false, message: `HTTP ${res.status} from Google Apps Script.` };
  } catch (err) {
    // Fallback with no-cors when Apps Script redirects without CORS headers
    try {
      await fetch(trimmed, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      return { ok: true, message: 'Backup request dispatched to Google Sheets.' };
    } catch (innerErr) {
      return {
        ok: false,
        message: innerErr instanceof Error ? innerErr.message : String(err),
      };
    }
  }
}

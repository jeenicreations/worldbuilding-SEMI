import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { isVisibleInMonth } from '../store/useAppStore';
import { AppDataStore } from '../types';
import {
  formatDateTimeIST,
  getDayInfo2026,
  getMonthMetaFromIso,
} from './calendar2026';
import { formatEmployeeDisplayName } from './format';

function formatPdfMoney(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN').format(safe)}`;
}

export function downloadDailyPdfReport(store: AppDataStore, isoDate: string): string {
  const dayInfo = getDayInfo2026(isoDate);
  const monthMeta = getMonthMetaFromIso(isoDate);
  const monthKey = monthMeta.key;
  const staffMap = new Map(store.staffProfiles.map((s) => [s.id, s]));

  // Visible earnings employees for that month
  const visibleEarnings = store.earningsRoster.filter((emp) =>
    isVisibleInMonth(emp.status, emp.resignedMonth, monthKey)
  );

  // Visible attendance roster for that month
  const visibleAttendance = store.attendanceRoster
    .filter((entry) => isVisibleInMonth(entry.status, entry.resignedMonth, monthKey))
    .map((entry) => ({ entry, staff: staffMap.get(entry.staffId) }))
    .filter((x) => Boolean(x.staff))
    .sort((a, b) => a.entry.staffId - b.entry.staffId);

  // Compute Executive Summary Totals
  let totalDailyEarnings = 0;
  let totalDailyIncentives = 0;
  for (const emp of visibleEarnings) {
    totalDailyEarnings += store.dailyEarnings[emp.id]?.[isoDate] || 0;
    totalDailyIncentives += store.dailyIncentives[emp.id]?.[isoDate] || 0;
  }

  const totalSalaryPaidToday = store.salaryPayouts
    .filter((p) => p.date === isoDate)
    .reduce((s, p) => s + p.amount, 0);

  let presentCount = 0;
  let halfDayCount = 0;
  let absentCount = 0;
  for (const { entry } of visibleAttendance) {
    const rec = store.dailyAttendance[String(entry.staffId)]?.[isoDate];
    if (rec?.status === 'Present') presentCount += 1;
    else if (rec?.status === 'Half Day') halfDayCount += 1;
    else if (rec?.status === 'Absent') absentCount += 1;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`WORLDBUILDING PAYMENTS - DAILY REPORT (${dayInfo.readableDate})`, 14, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('EMPLOYEE DAILY EARNINGS, INCENTIVES, LIVE CAMERA ATTENDANCE & HR RECORDS', 14, 18.5);
  doc.text(
    `Date: ${dayInfo.fullWeekday}, ${dayInfo.readableDate} (${isoDate})   |   Generated: ${formatDateTimeIST(new Date().toISOString())}`,
    14,
    24
  );

  // Executive Summary Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, 33, pageWidth - 28, 26, 2.5, 2.5, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('EXECUTIVE SUMMARY', 18, 40);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Date: ${dayInfo.fullWeekday}, ${dayInfo.readableDate}`, 18, 46);
  doc.text(`Total Daily Earnings: ${formatPdfMoney(totalDailyEarnings)}`, 18, 52);
  doc.text(`Total Daily Incentives: ${formatPdfMoney(totalDailyIncentives)}`, 86, 46);
  doc.text(`Salary Paid Out Today: ${formatPdfMoney(totalSalaryPaidToday)}`, 86, 52);
  doc.text(
    `Attendance: Present (${presentCount}) | Half Day (${halfDayCount}) | Absent (${absentCount})`,
    18,
    57.5
  );

  // Section A — Daily Staff Earnings, Incentives & Salary Payouts Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Section A - Daily Staff Earnings, Incentives & Salary Payouts', 14, 68);

  const sectionARows = visibleEarnings.map((emp) => {
    const linked = emp.staffId !== null ? staffMap.get(emp.staffId) : undefined;
    const eMap = store.dailyEarnings[emp.id] || {};
    const iMap = store.dailyIncentives[emp.id] || {};

    const todayEarn = eMap[isoDate] || 0;
    const todayInc = iMap[isoDate] || 0;
    const todayPaid = store.salaryPayouts
      .filter((p) => p.employeeId === emp.id && p.date === isoDate)
      .reduce((s, p) => s + p.amount, 0);

    const monthTotal =
      Object.entries(eMap)
        .filter(([dt]) => dt.startsWith(monthKey))
        .reduce((s, [, v]) => s + v, 0) +
      Object.entries(iMap)
        .filter(([dt]) => dt.startsWith(monthKey))
        .reduce((s, [, v]) => s + v, 0);

    const totalEarned2026 =
      Object.values(eMap).reduce((s, v) => s + v, 0) +
      Object.values(iMap).reduce((s, v) => s + v, 0);
    const totalTaken2026 = store.salaryPayouts
      .filter((p) => p.employeeId === emp.id)
      .reduce((s, p) => s + p.amount, 0);
    const remainingBalance = totalEarned2026 - totalTaken2026;

    return [
      emp.staffId ? `ID #${emp.staffId}` : 'Unlinked',
      formatEmployeeDisplayName(emp.fullName, emp.nickname),
      emp.phone || linked?.phone || '-',
      formatPdfMoney(todayEarn),
      formatPdfMoney(todayInc),
      formatPdfMoney(todayPaid),
      formatPdfMoney(monthTotal),
      formatPdfMoney(remainingBalance),
    ];
  });

  autoTable(doc, {
    startY: 71,
    head: [
      [
        'Staff ID',
        'Employee Name (Nickname)',
        'Phone',
        'Daily Earning',
        'Daily Incentive',
        'Salary Taken Today',
        `${monthMeta.shortName} Total`,
        'Remaining Balance',
      ],
    ],
    body:
      sectionARows.length > 0
        ? sectionARows
        : [['-', 'No employees in Daily Earnings for this month', '-', '-', '-', '-', '-', '-']],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  // Section B — Daily Staff Attendance & Camera Verification Table
  const lastTableY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 120;
  const sectionBTitleY = lastTableY + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Section B - Daily Staff Attendance & Camera Verification', 14, sectionBTitleY);

  const sectionBRows = visibleAttendance.map(({ entry, staff }) => {
    const rec = store.dailyAttendance[String(entry.staffId)]?.[isoDate];
    const hasIn = Boolean(rec?.checkInPhoto);
    const hasOut = Boolean(rec?.checkOutPhoto);
    const cameraStatus =
      hasIn && hasOut
        ? 'Check-In & Check-Out Photos Verified'
        : hasIn
        ? 'Check-In Photo Verified'
        : hasOut
        ? 'Check-Out Photo Verified'
        : rec?.status === 'Absent'
        ? 'Manual Absent'
        : 'Not Marked';

    return [
      `ID #${entry.staffId}`,
      staff ? formatEmployeeDisplayName(staff.fullName, staff.nickname) : `Staff #${entry.staffId}`,
      rec?.status || 'Unmarked',
      rec?.checkInTime || '-',
      rec?.checkOutTime || '-',
      rec?.totalDuration || '-',
      cameraStatus,
    ];
  });

  autoTable(doc, {
    startY: sectionBTitleY + 3,
    head: [
      [
        'Staff ID',
        'Employee Name (Nickname)',
        'Status',
        'Check-In Time',
        'Check-Out Time',
        'Total Working Hours',
        'Camera Proof Status',
      ],
    ],
    body:
      sectionBRows.length > 0
        ? sectionBRows
        : [['-', 'No staff in Attendance Roster for this month', '-', '-', '-', '-', '-']],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const filename = `WORLDBUILDING_PAYMENTS_${isoDate}.pdf`;
  doc.save(filename);
  return filename;
}

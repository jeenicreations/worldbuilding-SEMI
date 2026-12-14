/**
 * WORLDBUILDING PAYMENTS - 2026 Earnings
 * Google Apps Script Web App Backend for Automatic Real-Time Backup
 *
 * Setup:
 * 1. Create/open Google Sheet titled "WORLDBUILDING PAYMENTS - 2026 Earnings"
 * 2. Extensions -> Apps Script -> paste this entire file -> Save
 * 3. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
 * 4. Copy the Web App URL into the app's Google Sheets Backup Settings
 */

function doPost(e) {
  try {
    var raw = e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);

    if (payload.action === 'test_connection') {
      return jsonResponse({
        status: 'ok',
        message: 'Connected to "' + SpreadsheetApp.getActiveSpreadsheet().getName() + '"',
        syncedAt: new Date().toISOString(),
      });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var data = payload.data || {};

    // 1. Jan 2026 .. Dec 2026
    if (Array.isArray(data.monthlySheets)) {
      data.monthlySheets.forEach(function (m) {
        writeSheetRows(ss, m.tabName, m.rows, [
          'ISO Date (YYYY-MM-DD)',
          'Readable Date (DD MMM YYYY)',
          'Weekday',
          'Employee ID',
          'Employee Name',
          'Nickname',
          'Display Label',
          'Daily Earning (INR)',
          'Status',
        ]);
      });
    }

    // 2. Daily Incentives 2026
    writeSheetRows(ss, 'Daily Incentives 2026', data.incentives2026 || [], [
      'ISO Date (YYYY-MM-DD)',
      'Readable Date (DD MMM YYYY)',
      'Employee ID',
      'Employee Name',
      'Nickname',
      'Incentive (INR)',
    ]);

    // 3. Staff Attendance 2026
    writeSheetRows(ss, 'Staff Attendance 2026', data.attendance2026 || [], [
      'ISO Date (YYYY-MM-DD)',
      'Readable Date (DD MMM YYYY)',
      'Staff ID',
      'Employee Name',
      'Nickname',
      'Attendance Status',
      'Check-In Time (IST)',
      'Check-Out Time (IST)',
      'Total Duration',
    ]);

    // 4. Staff Personal Details
    writeSheetRows(ss, 'Staff Personal Details', data.staffPersonalDetails || [], [
      'Employee ID',
      'Full Name',
      'Nickname',
      'Phone',
      'Mobile Device Brand & Model',
      'Aadhaar Number',
      "Father's Phone",
      'Village / City',
      'Address',
      'DOB (YYYY-MM-DD)',
      'DOB (Readable)',
      'Marital Status',
      'Degree Status',
      'Course / Specialization',
      'Joining Date (YYYY-MM-DD)',
      'Joining Date (Readable)',
      'Job Role',
      'Blood Group',
      'UPI ID',
      'Label Color',
      'Status',
    ]);

    // 5. Master Summary 2026
    writeSheetRows(ss, 'Master Summary 2026', data.masterSummary2026 || [], [
      'Employee ID',
      'Full Name',
      'Nickname',
      'Phone',
      '2026 Daily Earnings (INR)',
      '2026 Incentives (INR)',
      'Combined Total Earned (INR)',
      'Total Salary Taken (INR)',
      'Remaining Balance Due (INR)',
      'Status',
    ]);

    // 6. Salary Payouts 2026
    writeSheetRows(ss, 'Salary Payouts 2026', data.salaryPayouts2026 || [], [
      'Payout ID',
      'ISO Date (YYYY-MM-DD)',
      'Readable Date (DD MMM YYYY)',
      'Employee ID',
      'Employee Name',
      'Amount Taken (INR)',
      'Note',
      'Timestamp',
    ]);

    // 7. Old Employees
    writeSheetRows(ss, 'Old Employees', data.oldEmployees || [], [
      'Employee ID',
      'Source',
      'Full Name',
      'Nickname',
      'Resigned Date (YYYY-MM-DD)',
      'Resigned Date (Readable)',
      'Resigned Month',
      'Earnings 2026 (INR)',
      'Incentives 2026 (INR)',
      'Combined Earned 2026 (INR)',
      'Salary Taken 2026 (INR)',
      'Remaining Balance (INR)',
    ]);

    // 8. Recently Deleted & Audit Log
    writeSheetRows(ss, 'Recently Deleted & Audit Log', data.recentlyDeletedAuditLog || [], [
      'Delete ID',
      'Category',
      'Deleted At',
      'Record ISO Date (YYYY-MM-DD)',
      'Record Readable Date (DD MMM YYYY)',
      'Details',
      'Amount (INR)',
    ]);

    return jsonResponse({
      status: 'ok',
      message: 'All 2026 sheets updated successfully.',
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse({
      status: 'error',
      message: err && err.message ? err.message : String(err),
    });
  }
}

function doGet() {
  return jsonResponse({
    status: 'ok',
    service: 'WORLDBUILDING PAYMENTS - 2026 Earnings Sync',
    timestamp: new Date().toISOString(),
  });
}

function writeSheetRows(ss, tabName, rows, defaultHeaders) {
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  sheet.clearContents();

  var headers = rows.length > 0 ? Object.keys(rows[0]) : defaultHeaders;
  var values = [headers];

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    values.push(
      headers.map(function (h) {
        return row[h] !== undefined && row[h] !== null ? row[h] : '';
      })
    );
  }

  sheet.getRange(1, 1, values.length, headers.length).setValues(values);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#f1f5f9');
  sheet.setFrozenRows(1);
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

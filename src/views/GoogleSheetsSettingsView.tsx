import React, { useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { AppSettings, DbSyncStatus, SyncStatus } from '../types';
import { fetchBackendHealth } from '../utils/backendApi';
import { formatDateTimeIST } from '../utils/calendar2026';

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  try {
    var raw = e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    if (payload.action === 'test_connection') {
      return jsonResponse({ status: 'ok', message: 'Connected to "' + SpreadsheetApp.getActiveSpreadsheet().getName() + '"', syncedAt: new Date().toISOString() });
    }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var data = payload.data || {};
    if (Array.isArray(data.monthlySheets)) {
      data.monthlySheets.forEach(function (m) {
        writeSheetRows(ss, m.tabName, m.rows, ['ISO Date (YYYY-MM-DD)', 'Readable Date (DD MMM YYYY)', 'Weekday', 'Employee ID', 'Employee Name', 'Nickname', 'Display Label', 'Daily Earning (INR)', 'Status']);
      });
    }
    writeSheetRows(ss, 'Daily Incentives 2026', data.incentives2026 || [], ['ISO Date (YYYY-MM-DD)', 'Readable Date (DD MMM YYYY)', 'Employee ID', 'Employee Name', 'Nickname', 'Incentive (INR)']);
    writeSheetRows(ss, 'Staff Attendance 2026', data.attendance2026 || [], ['ISO Date (YYYY-MM-DD)', 'Readable Date (DD MMM YYYY)', 'Staff ID', 'Employee Name', 'Nickname', 'Attendance Status', 'Check-In Time (IST)', 'Check-Out Time (IST)', 'Total Duration']);
    writeSheetRows(ss, 'Staff Personal Details', data.staffPersonalDetails || [], ['Employee ID', 'Full Name', 'Nickname', 'Phone', 'Mobile Device Brand & Model', 'Aadhaar Number', "Father's Phone", 'Village / City', 'Address', 'DOB (YYYY-MM-DD)', 'DOB (Readable)', 'Marital Status', 'Degree Status', 'Course / Specialization', 'Joining Date (YYYY-MM-DD)', 'Joining Date (Readable)', 'Job Role', 'Blood Group', 'UPI ID', 'Label Color', 'Status']);
    writeSheetRows(ss, 'Master Summary 2026', data.masterSummary2026 || [], ['Employee ID', 'Full Name', 'Nickname', 'Phone', '2026 Daily Earnings (INR)', '2026 Incentives (INR)', 'Combined Total Earned (INR)', 'Total Salary Taken (INR)', 'Remaining Balance Due (INR)', 'Status']);
    writeSheetRows(ss, 'Salary Payouts 2026', data.salaryPayouts2026 || [], ['Payout ID', 'ISO Date (YYYY-MM-DD)', 'Readable Date (DD MMM YYYY)', 'Employee ID', 'Employee Name', 'Amount Taken (INR)', 'Note', 'Timestamp']);
    writeSheetRows(ss, 'Old Employees', data.oldEmployees || [], ['Employee ID', 'Source', 'Full Name', 'Nickname', 'Resigned Date (YYYY-MM-DD)', 'Resigned Date (Readable)', 'Resigned Month', 'Earnings 2026 (INR)', 'Incentives 2026 (INR)', 'Combined Earned 2026 (INR)', 'Salary Taken 2026 (INR)', 'Remaining Balance (INR)']);
    writeSheetRows(ss, 'Recently Deleted & Audit Log', data.recentlyDeletedAuditLog || [], ['Delete ID', 'Category', 'Deleted At', 'Record ISO Date (YYYY-MM-DD)', 'Record Readable Date (DD MMM YYYY)', 'Details', 'Amount (INR)']);
    return jsonResponse({ status: 'ok', message: 'All 2026 sheets updated successfully.', syncedAt: new Date().toISOString() });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err && err.message ? err.message : String(err) });
  }
}
function doGet() { return jsonResponse({ status: 'ok', service: 'WORLDBUILDING PAYMENTS - 2026 Earnings Sync' }); }
function writeSheetRows(ss, tabName, rows, defaultHeaders) {
  var sheet = ss.getSheetByName(tabName) || ss.insertSheet(tabName);
  sheet.clearContents();
  var headers = rows.length > 0 ? Object.keys(rows[0]) : defaultHeaders;
  var values = [headers];
  for (var i = 0; i < rows.length; i++) {
    values.push(headers.map(function (h) { return rows[i][h] !== undefined && rows[i][h] !== null ? rows[i][h] : ''; }));
  }
  sheet.getRange(1, 1, values.length, headers.length).setValues(values);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#f1f5f9');
  sheet.setFrozenRows(1);
}
function jsonResponse(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }`;

interface GoogleSheetsSettingsViewProps {
  settings: AppSettings;
  syncStatus: SyncStatus;
  dbSyncStatus: DbSyncStatus;
  dbSyncMessage?: string;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onSyncNow: (testOnly?: boolean) => Promise<{ ok: boolean; message: string }>;
  onSyncDbNow: () => Promise<{ ok: boolean; message: string }>;
  onPullFromDb: () => Promise<{ ok: boolean; message: string }>;
  onExportJson: () => string;
  onImportJson: (jsonText: string) => { ok: boolean; error?: string };
}

export const GoogleSheetsSettingsView: React.FC<GoogleSheetsSettingsViewProps> = ({
  settings,
  syncStatus,
  dbSyncStatus,
  dbSyncMessage,
  onUpdateSettings,
  onSyncNow,
  onSyncDbNow,
  onPullFromDb,
  onExportJson,
  onImportJson,
}) => {
  const [urlInput, setUrlInput] = useState(settings.googleSheetsUrl);
  const [sheetTitleInput, setSheetTitleInput] = useState(settings.sheetTitle);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      googleSheetsUrl: urlInput.trim(),
      sheetTitle: sheetTitleInput.trim() || 'WORLDBUILDING PAYMENTS - 2026 Earnings',
    });
    if (!urlInput.trim()) {
      setFeedback({ ok: true, text: 'Google Sheets URL cleared. Local persistence remains active.' });
      return;
    }
    setFeedback(null);
    // Slight wait for state update, or pass directly via syncNow after update
    const res = await onSyncNow(true);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleFullSync = async () => {
    onUpdateSettings({
      googleSheetsUrl: urlInput.trim(),
      sheetTitle: sheetTitleInput.trim() || 'WORLDBUILDING PAYMENTS - 2026 Earnings',
    });
    const res = await onSyncNow(false);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleDownloadBackup = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worldbuilding-payments-2026-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = onImportJson(text);
      if (res.ok) {
        setFeedback({ ok: true, text: 'JSON backup restored successfully!' });
      } else {
        setFeedback({ ok: false, text: res.error || 'Failed to restore JSON.' });
      }
    } catch {
      setFeedback({ ok: false, text: 'Could not read selected file.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
          <FileSpreadsheet className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Database (MongoDB), Google Sheets &amp; JSON Backup
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Data persists in your Express.js + MongoDB backend (<code>/api/store</code>), caches
            instantaneously in browser <code>localStorage</code>, and optionally syncs to Google Sheets.
          </p>
        </div>
      </div>

      {/* Express + MongoDB Backend Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Express.js + MongoDB Backend
              </h3>
              <p className="text-xs text-slate-500">
                Multi-device persistence via MongoDB collections (500ms auto-sync)
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              dbSyncStatus === 'synced'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : dbSyncStatus === 'not-configured'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {dbSyncMessage || dbSyncStatus}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
          <div>
            <strong>Local Setup:</strong> Add <code>MONGODB_URI</code> to a <code>.env</code> file
            (see <code>.env.example</code>) and run <code>npm run dev:all</code>.
          </div>
          <div>
            <strong>Vercel Production:</strong> Add <code>MONGODB_URI</code> in{' '}
            <em>Vercel Project Settings → Environment Variables</em> and redeploy.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const health = await fetchBackendHealth();
              if (!health) {
                setFeedback({
                  ok: false,
                  text: 'Express backend unreachable. Start server or check Vercel /api/health.',
                });
              } else if (!health.mongoConfigured) {
                setFeedback({
                  ok: false,
                  text: 'Express API is running, but MONGODB_URI is not set in environment variables.',
                });
              } else if (!health.mongoConnected) {
                setFeedback({
                  ok: false,
                  text: `MongoDB connection error: ${health.error || 'Unknown error'}`,
                });
              } else {
                setFeedback({
                  ok: true,
                  text: `Express + MongoDB Connected ✓ (Database: ${health.dbName || 'default'})`,
                });
              }
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >
            Check /api/health
          </button>

          <button
            type="button"
            onClick={async () => {
              const res = await onSyncDbNow();
              setFeedback({ ok: res.ok, text: res.message });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Push Local Data to MongoDB
          </button>

          <button
            type="button"
            onClick={async () => {
              const res = await onPullFromDb();
              setFeedback({ ok: res.ok, text: res.message });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Pull Latest from MongoDB
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-sm font-semibold flex items-center gap-2 ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {/* Google Sheets Web App Config */}
      <form
        onSubmit={handleSaveAndTest}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 text-base">Live Google Sheets Connection</h3>
          {settings.lastSyncedAt && (
            <span className="text-xs text-slate-500">
              Last synced: {formatDateTimeIST(settings.lastSyncedAt)}
            </span>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Google Sheet Title
          </label>
          <input
            type="text"
            value={sheetTitleInput}
            onChange={(e) => setSheetTitleInput(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Google Apps Script Web App URL
          </label>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.autoSyncEnabled}
            onChange={(e) => onUpdateSettings({ autoSyncEnabled: e.target.checked })}
            className="rounded border-slate-300"
          />
          Enable automatic 800ms real-time background sync on every edit
        </label>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={syncStatus === 'syncing'}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            Save &amp; Test Connection
          </button>
          <button
            type="button"
            onClick={handleFullSync}
            disabled={syncStatus === 'syncing' || !urlInput.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
            Sync Full 2026 Workbook Now
          </button>
        </div>
      </form>

      {/* Local JSON Export / Import */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
        <h3 className="font-bold text-slate-900 text-base">Local JSON Backup &amp; Restore</h3>
        <p className="text-xs text-slate-500">
          Download a complete portable snapshot of all 2026 staff HR profiles, face photos, daily
          earnings, incentives, attendance, salary payouts, old employees, and recovery vault.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download Full JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Restore from JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestoreFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Apps Script Setup Guide & Copy-Ready Code */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-base">
              Google Apps Script Backend (Creates All 2026 Tabs Automatically)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tabs: Jan 2026 – Dec 2026, Daily Incentives 2026, Staff Attendance 2026, Staff Personal
              Details, Master Summary 2026, Salary Payouts 2026, Old Employees, Recently Deleted &amp; Audit Log.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy Code.gs'}
          </button>
        </div>

        <ol className="text-xs text-slate-600 list-decimal pl-5 space-y-1">
          <li>
            Create a Google Sheet named <strong>WORLDBUILDING PAYMENTS - 2026 Earnings</strong>.
          </li>
          <li>
            Open <strong>Extensions → Apps Script</strong>, replace the editor contents with the script
            below, and Save.
          </li>
          <li>
            Click <strong>Deploy → New deployment → Web app</strong> (Execute as: <em>Me</em>, Who has
            access: <em>Anyone</em>).
          </li>
          <li>Paste the generated Web App URL above and click <strong>Save &amp; Test Connection</strong>.</li>
        </ol>

        <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-64">
          {APPS_SCRIPT_SNIPPET}
        </pre>
      </div>
    </div>
  );
};

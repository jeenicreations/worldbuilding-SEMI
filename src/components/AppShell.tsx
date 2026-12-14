import React, { useState } from 'react';
import {
  Archive,
  CalendarCheck,
  CheckCircle2,
  CloudOff,
  Database,
  FileDown,
  FileSpreadsheet,
  Gift,
  IdCard,
  IndianRupee,
  Loader2,
  RefreshCw,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { DbSyncStatus, NavSection, SyncStatus } from '../types';
import { formatISTTimeOnly } from '../utils/calendar2026';
import { isSoundEnabled, setSoundEnabled } from '../utils/sound';

interface AppShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  syncStatus: SyncStatus;
  syncMessage?: string;
  dbSyncStatus: DbSyncStatus;
  dbSyncMessage?: string;
  lastSyncedAt: string | null;
  recentlyDeletedCount: number;
  oldEmployeesCount: number;
  onSyncNow: () => void;
  onDownloadTodayPdf?: () => void;
  children: React.ReactNode;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  subtitle: string;
  glassClass: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'daily-earnings',
    label: 'Daily Earnings Dashboard',
    subtitle: '2026 daily payouts & balances',
    glassClass: 'glass-emerald',
    icon: IndianRupee,
  },
  {
    id: 'daily-incentives',
    label: 'Daily Incentives Tracker',
    subtitle: 'Daily bonuses & additions',
    glassClass: 'glass-cyan',
    icon: Gift,
  },
  {
    id: 'editors-videos',
    label: 'Editors (Daily Videos Log)',
    subtitle: 'Date-wise edited video counts',
    glassClass: 'glass-sky',
    icon: Video,
  },
  {
    id: 'staff-attendance',
    label: 'Staff Attendance (Live Camera)',
    subtitle: 'Camera Present • Default Absent',
    glassClass: 'glass-amber',
    icon: CalendarCheck,
  },
  {
    id: 'staff-details',
    label: 'Staff Personal Details (HR & ID)',
    subtitle: 'Sequential IDs, Photo, Aadhaar, Device',
    glassClass: 'glass-violet',
    icon: IdCard,
  },
  {
    id: 'salary-payouts',
    label: 'Salary Taken / Payouts Log',
    subtitle: 'Withdrawals & running balance',
    glassClass: 'glass-coral',
    icon: Wallet,
  },
  {
    id: 'old-employees',
    label: 'Old Employees Archive',
    subtitle: 'Resigned staff & month-locked totals',
    glassClass: 'glass-teal',
    icon: Archive,
  },
  {
    id: 'recently-deleted',
    label: 'Recently Deleted',
    subtitle: 'Password-protected recovery vault',
    glassClass: 'glass-crimson',
    icon: Trash2,
  },
  {
    id: 'sheets-settings',
    label: 'Google Sheets Backup Settings',
    subtitle: '5s two-way sync & JSON backup',
    glassClass: 'glass-indigo',
    icon: FileSpreadsheet,
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelectSection,
  syncStatus,
  syncMessage,
  dbSyncStatus,
  dbSyncMessage,
  lastSyncedAt,
  recentlyDeletedCount,
  oldEmployeesCount,
  onSyncNow,
  onDownloadTodayPdf,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  };

  const handleNavigate = (section: NavSection) => {
    onSelectSection(section);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Crisp Minimalist Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Hamburger Menu Icon (☰ — three parallel horizontal lines) */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open Navigation Menu"
              className="h-10 w-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 flex flex-col items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <span className="w-5 h-0.5 bg-slate-900 rounded-full block" />
              <span className="w-5 h-0.5 bg-slate-900 rounded-full block" />
              <span className="w-5 h-0.5 bg-slate-900 rounded-full block" />
            </button>

            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-slate-900 truncate">
                WORLDBUILDING PAYMENTS
              </h1>
              <p className="text-[10px] sm:text-xs font-semibold tracking-wider text-slate-500 uppercase truncate">
                EMPLOYEE DAILY EARNINGS, INCENTIVES, EDITORS VIDEO LOG, LIVE CAMERA ATTENDANCE &amp; HR RECORDS
              </p>
            </div>
          </div>

          {/* Status Badges (Sound Toggle + MongoDB + Google Sheets + PDF) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              data-sound="none"
              onClick={handleToggleSound}
              title={soundOn ? 'UI Sound Effects: ON (Click to Mute)' : 'UI Sound Effects: OFF (Click to Enable)'}
              aria-label={soundOn ? 'Mute UI Sounds' : 'Enable UI Sounds'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                soundOn
                  ? 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                  : 'bg-white text-slate-400 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden lg:inline">{soundOn ? 'Sound' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('sheets-settings')}
              title={dbSyncMessage || 'MongoDB + Express Backend Status'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                dbSyncStatus === 'synced'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : dbSyncStatus === 'syncing' || dbSyncStatus === 'checking'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : dbSyncStatus === 'not-configured'
                  ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {dbSyncStatus === 'syncing' || dbSyncStatus === 'checking' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Database className="h-3.5 w-3.5" />
              )}
              <span className="hidden md:inline">
                {dbSyncStatus === 'synced'
                  ? 'MongoDB Synced ✓'
                  : dbSyncStatus === 'syncing'
                  ? 'Saving DB...'
                  : dbSyncStatus === 'checking'
                  ? 'Connecting DB...'
                  : dbSyncStatus === 'not-configured'
                  ? 'Set MONGODB_URI'
                  : 'Local Mode'}
              </span>
              <span className="md:hidden">DB</span>
            </button>

            {syncStatus === 'synced' && (
              <span
                title={syncMessage || 'Two-way cloud sync active'}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  Live Cloud Synced ✓
                  {lastSyncedAt ? ` • ${formatISTTimeOnly(new Date(lastSyncedAt))}` : ''}
                </span>
                <span className="sm:hidden">Synced ✓</span>
              </span>
            )}

            {syncStatus === 'syncing' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">Syncing...</span>
              </span>
            )}

            {syncStatus === 'error' && (
              <button
                type="button"
                onClick={() => handleNavigate('sheets-settings')}
                title={syncMessage || 'Sync failed — check Google Sheets settings'}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
              >
                <CloudOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sync Error</span>
              </button>
            )}

            {syncStatus === 'not-configured' ? (
              <button
                type="button"
                onClick={() => handleNavigate('sheets-settings')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Connect Google Sheet</span>
                <span className="sm:hidden">Sheet</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSyncNow}
                disabled={syncStatus === 'syncing'}
                title="Sync Mobile & Laptop with Google Sheets now"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span>Sync Now ↻</span>
              </button>
            )}

            {onDownloadTodayPdf && (
              <button
                type="button"
                onClick={onDownloadTodayPdf}
                title="Download Daily PDF Report"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200 cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">PDF</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Slide-out Navigation Drawer with STRICT Glassmorphism Menu Labels */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[88vw] h-full bg-gradient-to-b from-slate-100/95 via-white/95 to-slate-100/95 backdrop-blur-md border-r border-slate-200 shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
              <div>
                <div className="text-sm font-extrabold text-slate-900 tracking-tight">
                  WORLDBUILDING PAYMENTS
                </div>
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  2026 Navigation Menu
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-white cursor-pointer"
                aria-label="Close Menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                const countBadge =
                  item.id === 'recently-deleted' && recentlyDeletedCount > 0
                    ? recentlyDeletedCount
                    : item.id === 'old-employees' && oldEmployeesCount > 0
                    ? oldEmployeesCount
                    : null;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`glass-nav-pill ${item.glassClass} ${
                      isActive ? 'is-active ring-2 ring-slate-900/20' : ''
                    } w-full text-left px-3.5 py-3 rounded-2xl flex items-center gap-3 cursor-pointer`}
                  >
                    <div className="h-9 w-9 rounded-xl bg-white/55 border border-white/60 flex items-center justify-center shrink-0 shadow-xs">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold leading-snug truncate">{item.label}</div>
                      <div className="text-[11px] opacity-80 truncate">{item.subtitle}</div>
                    </div>
                    {countBadge !== null && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/75 text-slate-900 tabular-nums shrink-0">
                        {countBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="px-5 py-3 border-t border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between">
              <span>Year 2026 • IST Engine</span>
              <span className="font-mono">v1.0</span>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area (Clean, Crisp High-Contrast Light Theme) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">{children}</main>
    </div>
  );
};

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppDataStore,
  AppSettings,
  AttendanceRecord,
  AttendanceRosterEntry,
  AttendanceStatus,
  DbSyncStatus,
  EarningsEmployee,
  OldEmployeeRecord,
  RecentlyDeletedItem,
  SalaryPayout,
  StaffProfile,
  SyncStatus,
} from '../types';
import {
  fetchStoreFromBackend,
  pushStoreToBackend,
} from '../utils/backendApi';
import {
  computeWorkingDuration,
  formatISTTimeOnly,
  getISTHour24,
} from '../utils/calendar2026';
import { assignUniqueEmployeeColor } from '../utils/colors';
import { formatEmployeeDisplayName } from '../utils/format';
import { buildGoogleSheetsPayload, pushToGoogleSheets } from '../utils/googleSheets';

export const STORAGE_KEY = 'wb_payments_2026_v1';
export const ADMIN_DELETE_PASSWORD = '7989736006';

const DEFAULT_STORE: AppDataStore = {
  version: 1,
  staffProfiles: [],
  earningsRoster: [],
  dailyEarnings: {},
  dailyIncentives: {},
  attendanceRoster: [],
  dailyAttendance: {},
  salaryPayouts: [],
  oldEmployees: [],
  recentlyDeleted: [],
  idSequenceCounter: 0,
  settings: {
    googleSheetsUrl: '',
    sheetTitle: 'WORLDBUILDING PAYMENTS - 2026 Earnings',
    lastSyncedAt: null,
    autoSyncEnabled: true,
  },
};

function normalizeDailyAttendanceMap(
  raw: unknown
): Record<string, Record<string, AttendanceRecord>> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, Record<string, AttendanceRecord>> = {};
  for (const [staffId, dateMap] of Object.entries(raw as Record<string, unknown>)) {
    if (!dateMap || typeof dateMap !== 'object') continue;
    const cleanDates: Record<string, AttendanceRecord> = {};
    for (const [isoDate, val] of Object.entries(dateMap as Record<string, unknown>)) {
      if (typeof val === 'string') {
        cleanDates[isoDate] = { status: val as AttendanceStatus };
      } else if (val && typeof val === 'object' && 'status' in val) {
        cleanDates[isoDate] = val as AttendanceRecord;
      }
    }
    result[staffId] = cleanDates;
  }
  return result;
}

function loadInitialStore(): AppDataStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STORE;
    const parsed = JSON.parse(raw) as Partial<AppDataStore>;
    const maxStaffId = (parsed.staffProfiles || []).reduce(
      (max, s) => (typeof s.id === 'number' && s.id > max ? s.id : max),
      0
    );
    return {
      version: 1,
      staffProfiles: Array.isArray(parsed.staffProfiles) ? parsed.staffProfiles : [],
      earningsRoster: Array.isArray(parsed.earningsRoster) ? parsed.earningsRoster : [],
      dailyEarnings: parsed.dailyEarnings && typeof parsed.dailyEarnings === 'object' ? parsed.dailyEarnings : {},
      dailyIncentives: parsed.dailyIncentives && typeof parsed.dailyIncentives === 'object' ? parsed.dailyIncentives : {},
      attendanceRoster: Array.isArray(parsed.attendanceRoster) ? parsed.attendanceRoster : [],
      dailyAttendance: normalizeDailyAttendanceMap(parsed.dailyAttendance),
      salaryPayouts: Array.isArray(parsed.salaryPayouts) ? parsed.salaryPayouts : [],
      oldEmployees: Array.isArray(parsed.oldEmployees) ? parsed.oldEmployees : [],
      recentlyDeleted: Array.isArray(parsed.recentlyDeleted) ? parsed.recentlyDeleted : [],
      idSequenceCounter: Math.max(
        typeof parsed.idSequenceCounter === 'number' ? parsed.idSequenceCounter : 0,
        maxStaffId
      ),
      settings: {
        googleSheetsUrl: parsed.settings?.googleSheetsUrl || '',
        sheetTitle: parsed.settings?.sheetTitle || 'WORLDBUILDING PAYMENTS - 2026 Earnings',
        lastSyncedAt: parsed.settings?.lastSyncedAt || null,
        autoSyncEnabled: parsed.settings?.autoSyncEnabled ?? true,
      },
    };
  } catch {
    return DEFAULT_STORE;
  }
}

function collectAllUsedColors(store: AppDataStore): string[] {
  const colors: string[] = [];
  for (const s of store.staffProfiles) if (s.colorHex) colors.push(s.colorHex);
  for (const e of store.earningsRoster) if (e.colorHex) colors.push(e.colorHex);
  for (const o of store.oldEmployees) if (o.colorHex) colors.push(o.colorHex);
  return colors;
}

function makeUid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function isVisibleInMonth(
  status: 'active' | 'resigned',
  resignedMonth: string | undefined,
  selectedMonthKey: string
): boolean {
  if (status !== 'resigned' || !resignedMonth) return true;
  // Month-locked logic: visible in resignation month and prior months; hidden in months AFTER resignation
  return selectedMonthKey <= resignedMonth;
}

function storeHasDomainData(s: AppDataStore): boolean {
  return (
    s.staffProfiles.length > 0 ||
    s.earningsRoster.length > 0 ||
    s.attendanceRoster.length > 0 ||
    s.salaryPayouts.length > 0 ||
    s.oldEmployees.length > 0 ||
    s.recentlyDeleted.length > 0 ||
    s.idSequenceCounter > 0
  );
}

export function useAppStore() {
  const [store, setStore] = useState<AppDataStore>(() => loadInitialStore());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    loadInitialStore().settings.googleSheetsUrl ? 'idle' : 'not-configured'
  );
  const [syncMessage, setSyncMessage] = useState<string>('');
  const [dbSyncStatus, setDbSyncStatus] = useState<DbSyncStatus>('checking');
  const [dbSyncMessage, setDbSyncMessage] = useState<string>('');
  const syncTimerRef = useRef<number | null>(null);
  const dbTimerRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);
  const dbReadyRef = useRef(false);
  const skipNextDbPushRef = useRef(false);

  // Instantaneous localStorage persistence on every state change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (err) {
      console.error('Failed to persist to localStorage:', err);
    }
  }, [store]);

  // Initial MongoDB hydration (pull remote store if non-empty; otherwise push local store if non-empty)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetchStoreFromBackend();
      if (cancelled) return;

      if (res.ok && res.store) {
        const remoteHasData = storeHasDomainData(res.store);
        const localHasData = storeHasDomainData(store);

        if (remoteHasData) {
          skipNextDbPushRef.current = true;
          setStore(res.store);
          setDbSyncStatus('synced');
          setDbSyncMessage('Loaded from MongoDB');
        } else if (localHasData) {
          setDbSyncStatus('syncing');
          const pushRes = await pushStoreToBackend(store);
          if (!cancelled) {
            if (pushRes.ok) {
              setDbSyncStatus('synced');
              setDbSyncMessage('Migrated local data to MongoDB');
            } else {
              setDbSyncStatus('error');
              setDbSyncMessage(pushRes.error || 'Failed to push local data to MongoDB');
            }
          }
        } else {
          setDbSyncStatus('synced');
          setDbSyncMessage('Connected to MongoDB');
        }
      } else if (res.code === 'MONGO_NOT_CONFIGURED') {
        setDbSyncStatus('not-configured');
        setDbSyncMessage(res.error || 'MONGODB_URI not configured');
      } else {
        setDbSyncStatus('offline');
        setDbSyncMessage(res.error || 'Backend server offline — using localStorage');
      }

      dbReadyRef.current = true;
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 500ms debounced MongoDB auto-sync on any state change after initial hydration
  useEffect(() => {
    if (!dbReadyRef.current) return;
    if (skipNextDbPushRef.current) {
      skipNextDbPushRef.current = false;
      return;
    }
    if (dbSyncStatus === 'not-configured') return;

    if (dbTimerRef.current) {
      window.clearTimeout(dbTimerRef.current);
    }

    setDbSyncStatus('syncing');
    dbTimerRef.current = window.setTimeout(async () => {
      const res = await pushStoreToBackend(store);
      if (res.ok) {
        setDbSyncStatus('synced');
        setDbSyncMessage('Saved to MongoDB');
      } else if (res.code === 'MONGO_NOT_CONFIGURED') {
        setDbSyncStatus('not-configured');
        setDbSyncMessage(res.error || 'MONGODB_URI not configured');
      } else {
        setDbSyncStatus('offline');
        setDbSyncMessage(res.error || 'Could not reach Express/MongoDB backend');
      }
    }, 500);

    return () => {
      if (dbTimerRef.current) {
        window.clearTimeout(dbTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  const syncDbNow = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    setDbSyncStatus('syncing');
    const res = await pushStoreToBackend(store);
    if (res.ok) {
      setDbSyncStatus('synced');
      setDbSyncMessage('Synced to MongoDB');
      return { ok: true, message: 'All 2026 records saved to MongoDB.' };
    }
    if (res.code === 'MONGO_NOT_CONFIGURED') {
      setDbSyncStatus('not-configured');
    } else {
      setDbSyncStatus('error');
    }
    const msg = res.error || 'MongoDB sync failed.';
    setDbSyncMessage(msg);
    return { ok: false, message: msg };
  }, [store]);

  const pullFromDbNow = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    setDbSyncStatus('checking');
    const res = await fetchStoreFromBackend();
    if (res.ok && res.store) {
      skipNextDbPushRef.current = true;
      setStore(res.store);
      setDbSyncStatus('synced');
      setDbSyncMessage('Pulled fresh data from MongoDB');
      return { ok: true, message: 'Loaded latest records from MongoDB.' };
    }
    if (res.code === 'MONGO_NOT_CONFIGURED') {
      setDbSyncStatus('not-configured');
    } else {
      setDbSyncStatus('error');
    }
    const msg = res.error || 'Could not load from MongoDB.';
    setDbSyncMessage(msg);
    return { ok: false, message: msg };
  }, []);

  // 800ms debounced Google Sheets background sync on data changes
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    const url = store.settings.googleSheetsUrl.trim();
    if (!url) {
      setSyncStatus('not-configured');
      return;
    }
    if (!store.settings.autoSyncEnabled) {
      return;
    }

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }

    setSyncStatus('syncing');
    syncTimerRef.current = window.setTimeout(async () => {
      const payload = buildGoogleSheetsPayload(store);
      const result = await pushToGoogleSheets(url, payload);
      if (result.ok) {
        const nowIso = new Date().toISOString();
        setSyncStatus('synced');
        setSyncMessage(result.message);
        setStore((prev) => ({
          ...prev,
          settings: { ...prev.settings, lastSyncedAt: nowIso },
        }));
      } else {
        setSyncStatus('error');
        setSyncMessage(result.message);
      }
    }, 800);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
    // Only trigger auto-sync when actual domain data or URL changes (not lastSyncedAt itself)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    store.staffProfiles,
    store.earningsRoster,
    store.dailyEarnings,
    store.dailyIncentives,
    store.attendanceRoster,
    store.dailyAttendance,
    store.salaryPayouts,
    store.oldEmployees,
    store.recentlyDeleted,
    store.settings.googleSheetsUrl,
    store.settings.autoSyncEnabled,
  ]);

  const syncNow = useCallback(
    async (testOnly = false): Promise<{ ok: boolean; message: string }> => {
      const url = store.settings.googleSheetsUrl.trim();
      if (!url) {
        setSyncStatus('not-configured');
        return { ok: false, message: 'Please enter your Google Apps Script Web App URL first.' };
      }
      setSyncStatus('syncing');
      const payload = testOnly
        ? {
            action: 'test_connection' as const,
            sheetTitle: store.settings.sheetTitle,
            syncedAt: new Date().toISOString(),
          }
        : buildGoogleSheetsPayload(store);

      const res = await pushToGoogleSheets(url, payload);
      if (res.ok) {
        const nowIso = new Date().toISOString();
        setSyncStatus('synced');
        setSyncMessage(res.message);
        if (!testOnly) {
          setStore((prev) => ({
            ...prev,
            settings: { ...prev.settings, lastSyncedAt: nowIso },
          }));
        }
      } else {
        setSyncStatus('error');
        setSyncMessage(res.message);
      }
      return res;
    },
    [store]
  );

  // ---------------- STAFF PERSONAL DETAILS (MASTER HR) ----------------
  const addStaffProfile = useCallback(
    (
      input: Omit<StaffProfile, 'id' | 'colorHex' | 'status' | 'createdAt'>
    ): { ok: boolean; staff?: StaffProfile; error?: string } => {
      const cleanPhone = input.phone.replace(/\D/g, '');
      const duplicate = store.staffProfiles.find(
        (s) => cleanPhone && s.phone.replace(/\D/g, '') === cleanPhone
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Phone number ${cleanPhone} is already registered to ID #${duplicate.id} (${duplicate.fullName}).`,
        };
      }

      const nextId = store.idSequenceCounter + 1;
      const newColor = assignUniqueEmployeeColor(collectAllUsedColors(store));
      const newStaff: StaffProfile = {
        ...input,
        id: nextId,
        colorHex: newColor,
        status: 'active',
        createdAt: new Date().toISOString(),
      };

      setStore((prev) => {
        const safeId = prev.idSequenceCounter + 1;
        const safeColor = assignUniqueEmployeeColor(collectAllUsedColors(prev));
        const created: StaffProfile = { ...newStaff, id: safeId, colorHex: safeColor };
        return {
          ...prev,
          idSequenceCounter: safeId,
          staffProfiles: [...prev.staffProfiles, created],
        };
      });

      return { ok: true, staff: newStaff };
    },
    [store]
  );

  const updateStaffProfile = useCallback(
    (id: number, updates: Partial<Omit<StaffProfile, 'id' | 'createdAt'>>): { ok: boolean; error?: string } => {
      if (updates.phone) {
        const cleanPhone = updates.phone.replace(/\D/g, '');
        const duplicate = store.staffProfiles.find(
          (s) => s.id !== id && cleanPhone && s.phone.replace(/\D/g, '') === cleanPhone
        );
        if (duplicate) {
          return {
            ok: false,
            error: `Phone number ${cleanPhone} belongs to ID #${duplicate.id} (${duplicate.fullName}).`,
          };
        }
      }

      setStore((prev) => ({
        ...prev,
        staffProfiles: prev.staffProfiles.map((s) => (s.id === id ? { ...s, ...updates } : s)),
      }));
      return { ok: true };
    },
    [store.staffProfiles]
  );

  const deleteStaffProfile = useCallback((id: number) => {
    setStore((prev) => {
      const target = prev.staffProfiles.find((s) => s.id === id);
      if (!target) return prev;
      const item: RecentlyDeletedItem = {
        deleteId: makeUid('del'),
        category: 'Staff Profile',
        deletedAt: new Date().toISOString(),
        recordDate: target.joiningDate,
        label: `ID #${target.id} — ${formatEmployeeDisplayName(target.fullName, target.nickname)}`,
        originalData: { staff: target },
      };
      // Strictly never decrement idSequenceCounter so ID # never repeats
      return {
        ...prev,
        staffProfiles: prev.staffProfiles.filter((s) => s.id !== id),
        recentlyDeleted: [item, ...prev.recentlyDeleted],
      };
    });
  }, []);

  // ---------------- DAILY EARNINGS ROSTER (INDEPENDENT) ----------------
  const addEarningsEmployee = useCallback(
    (input: { fullName: string; nickname: string; staffId: number | null; phone?: string }): {
      ok: boolean;
      error?: string;
    } => {
      if (input.staffId !== null) {
        const linkedStaff = store.staffProfiles.find((s) => s.id === input.staffId);
        if (!linkedStaff) {
          return { ok: false, error: `Staff ID #${input.staffId} was not found in Staff Personal Details.` };
        }
        const alreadyLinked = store.earningsRoster.find(
          (e) => e.staffId === input.staffId && e.status === 'active'
        );
        if (alreadyLinked) {
          return {
            ok: false,
            error: `Staff ID #${input.staffId} is already in Daily Earnings (${alreadyLinked.fullName}).`,
          };
        }
      }

      setStore((prev) => {
        const linkedStaff =
          input.staffId !== null ? prev.staffProfiles.find((s) => s.id === input.staffId) : undefined;
        // Reuse staff's own unique color if linked, otherwise mint a fresh unique color
        const colorHex = linkedStaff
          ? linkedStaff.colorHex
          : assignUniqueEmployeeColor(collectAllUsedColors(prev));

        const entry: EarningsEmployee = {
          id: makeUid('er'),
          fullName: input.fullName.trim(),
          nickname: input.nickname.trim(),
          staffId: input.staffId,
          phone: (input.phone ?? linkedStaff?.phone ?? '').trim(),
          colorHex,
          status: 'active',
          createdAt: new Date().toISOString(),
        };

        return {
          ...prev,
          earningsRoster: [...prev.earningsRoster, entry],
        };
      });

      return { ok: true };
    },
    [store.earningsRoster, store.staffProfiles]
  );

  const linkEarningsEmployeeToStaff = useCallback(
    (employeeId: string, staffId: number | null): { ok: boolean; error?: string } => {
      if (staffId !== null) {
        const staff = store.staffProfiles.find((s) => s.id === staffId);
        if (!staff) {
          return { ok: false, error: `Staff ID #${staffId} not found in Staff Personal Details.` };
        }
        const conflict = store.earningsRoster.find(
          (e) => e.id !== employeeId && e.staffId === staffId && e.status === 'active'
        );
        if (conflict) {
          return {
            ok: false,
            error: `Staff ID #${staffId} is already linked to ${conflict.fullName}.`,
          };
        }
      }

      setStore((prev) => {
        const staff =
          staffId !== null ? prev.staffProfiles.find((s) => s.id === staffId) : undefined;
        return {
          ...prev,
          earningsRoster: prev.earningsRoster.map((e) =>
            e.id === employeeId
              ? {
                  ...e,
                  staffId,
                  colorHex: staff ? staff.colorHex : e.colorHex,
                  phone: staff && !e.phone ? staff.phone : e.phone,
                }
              : e
          ),
        };
      });
      return { ok: true };
    },
    [store.earningsRoster, store.staffProfiles]
  );

  // Zero-click auto-save for Daily Earnings
  const setDailyEarning = useCallback((employeeId: string, isoDate: string, rawValue: number) => {
    const cleanAmount = Number.isFinite(rawValue) && rawValue > 0 ? Math.round(rawValue) : 0;
    setStore((prev) => {
      const empMap = { ...(prev.dailyEarnings[employeeId] || {}) };
      if (cleanAmount <= 0) {
        delete empMap[isoDate];
      } else {
        empMap[isoDate] = cleanAmount;
      }
      return {
        ...prev,
        dailyEarnings: {
          ...prev.dailyEarnings,
          [employeeId]: empMap,
        },
      };
    });
  }, []);

  const deleteDailyEarning = useCallback((employeeId: string, isoDate: string) => {
    setStore((prev) => {
      const amount = prev.dailyEarnings[employeeId]?.[isoDate] || 0;
      if (amount <= 0) return prev;
      const emp = prev.earningsRoster.find((e) => e.id === employeeId);
      const empMap = { ...(prev.dailyEarnings[employeeId] || {}) };
      delete empMap[isoDate];

      const item: RecentlyDeletedItem = {
        deleteId: makeUid('del'),
        category: 'Daily Earning',
        deletedAt: new Date().toISOString(),
        recordDate: isoDate,
        label: emp
          ? `${formatEmployeeDisplayName(emp.fullName, emp.nickname)} — Daily Earning`
          : `Employee ${employeeId} — Daily Earning`,
        amount,
        originalData: { employeeId, isoDate, amount },
      };

      return {
        ...prev,
        dailyEarnings: { ...prev.dailyEarnings, [employeeId]: empMap },
        recentlyDeleted: [item, ...prev.recentlyDeleted],
      };
    });
  }, []);

  // Zero-click auto-save for Daily Incentives
  const setDailyIncentive = useCallback((employeeId: string, isoDate: string, rawValue: number) => {
    const cleanAmount = Number.isFinite(rawValue) && rawValue > 0 ? Math.round(rawValue) : 0;
    setStore((prev) => {
      const empMap = { ...(prev.dailyIncentives[employeeId] || {}) };
      if (cleanAmount <= 0) {
        delete empMap[isoDate];
      } else {
        empMap[isoDate] = cleanAmount;
      }
      return {
        ...prev,
        dailyIncentives: {
          ...prev.dailyIncentives,
          [employeeId]: empMap,
        },
      };
    });
  }, []);

  const deleteDailyIncentive = useCallback((employeeId: string, isoDate: string) => {
    setStore((prev) => {
      const amount = prev.dailyIncentives[employeeId]?.[isoDate] || 0;
      if (amount <= 0) return prev;
      const emp = prev.earningsRoster.find((e) => e.id === employeeId);
      const empMap = { ...(prev.dailyIncentives[employeeId] || {}) };
      delete empMap[isoDate];

      const item: RecentlyDeletedItem = {
        deleteId: makeUid('del'),
        category: 'Daily Incentive',
        deletedAt: new Date().toISOString(),
        recordDate: isoDate,
        label: emp
          ? `${formatEmployeeDisplayName(emp.fullName, emp.nickname)} — Daily Incentive`
          : `Employee ${employeeId} — Daily Incentive`,
        amount,
        originalData: { employeeId, isoDate, amount },
      };

      return {
        ...prev,
        dailyIncentives: { ...prev.dailyIncentives, [employeeId]: empMap },
        recentlyDeleted: [item, ...prev.recentlyDeleted],
      };
    });
  }, []);

  const deleteEarningsEmployee = useCallback((employeeId: string) => {
    setStore((prev) => {
      const emp = prev.earningsRoster.find((e) => e.id === employeeId);
      if (!emp) return prev;

      const earningsMap = prev.dailyEarnings[employeeId] || {};
      const incentivesMap = prev.dailyIncentives[employeeId] || {};
      const payouts = prev.salaryPayouts.filter((p) => p.employeeId === employeeId);

      const totalE = Object.values(earningsMap).reduce((a, b) => a + b, 0);
      const totalI = Object.values(incentivesMap).reduce((a, b) => a + b, 0);

      const nextEarnings = { ...prev.dailyEarnings };
      delete nextEarnings[employeeId];
      const nextIncentives = { ...prev.dailyIncentives };
      delete nextIncentives[employeeId];

      const item: RecentlyDeletedItem = {
        deleteId: makeUid('del'),
        category: 'Earnings Employee',
        deletedAt: new Date().toISOString(),
        recordDate: emp.createdAt.slice(0, 10),
        label: `${emp.staffId ? `ID #${emp.staffId} • ` : ''}${formatEmployeeDisplayName(emp.fullName, emp.nickname)}`,
        amount: totalE + totalI,
        originalData: { emp, earningsMap, incentivesMap, payouts },
      };

      return {
        ...prev,
        earningsRoster: prev.earningsRoster.filter((e) => e.id !== employeeId),
        dailyEarnings: nextEarnings,
        dailyIncentives: nextIncentives,
        salaryPayouts: prev.salaryPayouts.filter((p) => p.employeeId !== employeeId),
        recentlyDeleted: [item, ...prev.recentlyDeleted],
      };
    });
  }, []);

  // ---------------- RESIGN / OLD EMPLOYEES (MONTH-LOCKED) ----------------
  const resignEmployee = useCallback(
    (
      target: { type: 'earnings'; employeeId: string } | { type: 'staff'; staffId: number } | { type: 'attendance'; staffId: number },
      resignedDate: string,
      alsoResignLinked = true
    ) => {
      const resignedMonth = resignedDate.slice(0, 7);

      setStore((prev) => {
        let nextStaffProfiles = [...prev.staffProfiles];
        let nextEarningsRoster = [...prev.earningsRoster];
        let nextAttendanceRoster = [...prev.attendanceRoster];
        const newArchives: OldEmployeeRecord[] = [];

        const archiveEarningsEmp = (emp: EarningsEmployee) => {
          const earnings2026 = Object.values(prev.dailyEarnings[emp.id] || {}).reduce((a, b) => a + b, 0);
          const incentives2026 = Object.values(prev.dailyIncentives[emp.id] || {}).reduce((a, b) => a + b, 0);
          const combinedEarned2026 = earnings2026 + incentives2026;
          const salaryTaken2026 = prev.salaryPayouts
            .filter((p) => p.employeeId === emp.id)
            .reduce((a, p) => a + p.amount, 0);

          nextEarningsRoster = nextEarningsRoster.map((e) =>
            e.id === emp.id ? { ...e, status: 'resigned', resignedDate, resignedMonth } : e
          );

          if (!prev.oldEmployees.some((o) => o.source === 'earnings' && o.employeeId === emp.id)) {
            newArchives.push({
              archiveId: makeUid('old'),
              source: 'earnings',
              employeeId: emp.id,
              staffId: emp.staffId,
              fullName: emp.fullName,
              nickname: emp.nickname,
              colorHex: emp.colorHex,
              resignedDate,
              resignedMonth,
              finalTotals: {
                earnings2026,
                incentives2026,
                combinedEarned2026,
                salaryTaken2026,
                remainingBalance: combinedEarned2026 - salaryTaken2026,
              },
            });
          }
        };

        const archiveAttendanceStaff = (staffId: number) => {
          const staff = prev.staffProfiles.find((s) => s.id === staffId);
          const attMap = prev.dailyAttendance[String(staffId)] || {};
          const counts = Object.values(attMap).reduce(
            (acc, rec) => {
              if (rec.status === 'Present') acc.present += 1;
              else if (rec.status === 'Half Day') acc.halfDay += 1;
              else if (rec.status === 'Absent') acc.absent += 1;
              return acc;
            },
            { present: 0, halfDay: 0, absent: 0 }
          );

          nextAttendanceRoster = nextAttendanceRoster.map((a) =>
            a.staffId === staffId ? { ...a, status: 'resigned', resignedDate, resignedMonth } : a
          );

          if (
            staff &&
            !prev.oldEmployees.some((o) => o.source === 'attendance' && o.staffId === staffId)
          ) {
            newArchives.push({
              archiveId: makeUid('old'),
              source: 'attendance',
              employeeId: `staff_${staffId}`,
              staffId,
              fullName: staff.fullName,
              nickname: staff.nickname,
              colorHex: staff.colorHex,
              resignedDate,
              resignedMonth,
              finalTotals: {
                earnings2026: 0,
                incentives2026: 0,
                combinedEarned2026: 0,
                salaryTaken2026: 0,
                remainingBalance: 0,
                attendanceCounts: counts,
              },
            });
          }
        };

        const archiveStaffProfile = (staffId: number) => {
          const staff = prev.staffProfiles.find((s) => s.id === staffId);
          if (!staff) return;
          nextStaffProfiles = nextStaffProfiles.map((s) =>
            s.id === staffId ? { ...s, status: 'resigned', resignedDate, resignedMonth } : s
          );
          if (!prev.oldEmployees.some((o) => o.source === 'staff' && o.staffId === staffId)) {
            newArchives.push({
              archiveId: makeUid('old'),
              source: 'staff',
              employeeId: `staff_${staffId}`,
              staffId,
              fullName: staff.fullName,
              nickname: staff.nickname,
              colorHex: staff.colorHex,
              resignedDate,
              resignedMonth,
              finalTotals: {
                earnings2026: 0,
                incentives2026: 0,
                combinedEarned2026: 0,
                salaryTaken2026: 0,
                remainingBalance: 0,
              },
            });
          }
        };

        if (target.type === 'earnings') {
          const emp = prev.earningsRoster.find((e) => e.id === target.employeeId);
          if (emp) {
            archiveEarningsEmp(emp);
            if (alsoResignLinked && emp.staffId !== null) {
              archiveAttendanceStaff(emp.staffId);
              archiveStaffProfile(emp.staffId);
            }
          }
        } else if (target.type === 'staff') {
          archiveStaffProfile(target.staffId);
          if (alsoResignLinked) {
            const linkedE = prev.earningsRoster.filter(
              (e) => e.staffId === target.staffId && e.status === 'active'
            );
            linkedE.forEach(archiveEarningsEmp);
            if (prev.attendanceRoster.some((a) => a.staffId === target.staffId && a.status === 'active')) {
              archiveAttendanceStaff(target.staffId);
            }
          }
        } else if (target.type === 'attendance') {
          archiveAttendanceStaff(target.staffId);
          if (alsoResignLinked) {
            const linkedE = prev.earningsRoster.filter(
              (e) => e.staffId === target.staffId && e.status === 'active'
            );
            linkedE.forEach(archiveEarningsEmp);
            archiveStaffProfile(target.staffId);
          }
        }

        return {
          ...prev,
          staffProfiles: nextStaffProfiles,
          earningsRoster: nextEarningsRoster,
          attendanceRoster: nextAttendanceRoster,
          oldEmployees: [...newArchives, ...prev.oldEmployees],
        };
      });
    },
    []
  );

  // ---------------- STAFF ATTENDANCE (INDEPENDENT) ----------------
  const addStaffToAttendance = useCallback(
    (staffId: number): { ok: boolean; error?: string } => {
      const staff = store.staffProfiles.find((s) => s.id === staffId);
      if (!staff) {
        return { ok: false, error: `Staff ID #${staffId} was not found in Staff Personal Details.` };
      }
      const exists = store.attendanceRoster.find((a) => a.staffId === staffId && a.status === 'active');
      if (exists) {
        return {
          ok: false,
          error: `ID #${staffId} (${staff.fullName}) is already in the Staff Attendance roster.`,
        };
      }

      setStore((prev) => ({
        ...prev,
        attendanceRoster: [
          ...prev.attendanceRoster,
          { staffId, addedAt: new Date().toISOString(), status: 'active' },
        ],
      }));
      return { ok: true };
    },
    [store.attendanceRoster, store.staffProfiles]
  );

  const checkInStaffAttendance = useCallback(
    (staffId: number, isoDate: string, photoDataUrl: string, capturedAt: Date = new Date()) => {
      const key = String(staffId);
      const checkInTime = formatISTTimeOnly(capturedAt);
      const checkInTimestamp = capturedAt.toISOString();

      setStore((prev) => {
        const existing = prev.dailyAttendance[key]?.[isoDate];
        let nextStatus: AttendanceStatus = 'Present';
        let totalDuration = existing?.totalDuration;

        if (existing?.checkOutTimestamp) {
          const dur = computeWorkingDuration(checkInTimestamp, existing.checkOutTimestamp);
          totalDuration = dur.label;
          const outHour = getISTHour24(new Date(existing.checkOutTimestamp));
          if (dur.totalMinutes < 300 || outHour < 12) {
            nextStatus = 'Half Day';
          }
        }

        const nextRecord: AttendanceRecord = {
          ...(existing?.status === 'Absent' ? {} : existing),
          status: nextStatus,
          checkInTime,
          checkInPhoto: photoDataUrl,
          checkInTimestamp,
          totalDuration,
        };

        return {
          ...prev,
          dailyAttendance: {
            ...prev.dailyAttendance,
            [key]: {
              ...(prev.dailyAttendance[key] || {}),
              [isoDate]: nextRecord,
            },
          },
        };
      });
    },
    []
  );

  const checkOutStaffAttendance = useCallback(
    (staffId: number, isoDate: string, photoDataUrl: string, capturedAt: Date = new Date()) => {
      const key = String(staffId);
      const checkOutTime = formatISTTimeOnly(capturedAt);
      const checkOutTimestamp = capturedAt.toISOString();
      const checkOutHourIST = getISTHour24(capturedAt);

      setStore((prev) => {
        const existing = prev.dailyAttendance[key]?.[isoDate];
        const dur = computeWorkingDuration(existing?.checkInTimestamp, checkOutTimestamp);

        // If leaving before afternoon (< 12:00 PM IST) or working < 5 hours (< 300 mins), switch to Half Day
        const isHalfDay =
          checkOutHourIST < 12 ||
          (Boolean(existing?.checkInTimestamp) && dur.totalMinutes < 300);

        const nextRecord: AttendanceRecord = {
          ...(existing?.status === 'Absent' ? {} : existing),
          status: isHalfDay ? 'Half Day' : 'Present',
          checkOutTime,
          checkOutPhoto: photoDataUrl,
          checkOutTimestamp,
          totalDuration: existing?.checkInTimestamp ? dur.label : '—',
        };

        return {
          ...prev,
          dailyAttendance: {
            ...prev.dailyAttendance,
            [key]: {
              ...(prev.dailyAttendance[key] || {}),
              [isoDate]: nextRecord,
            },
          },
        };
      });
    },
    []
  );

  const markAbsentAttendance = useCallback((staffId: number, isoDate: string) => {
    const key = String(staffId);
    setStore((prev) => ({
      ...prev,
      dailyAttendance: {
        ...prev.dailyAttendance,
        [key]: {
          ...(prev.dailyAttendance[key] || {}),
          [isoDate]: { status: 'Absent' },
        },
      },
    }));
  }, []);

  const deleteDailyAttendanceMark = useCallback((staffId: number, isoDate: string) => {
    const key = String(staffId);
    setStore((prev) => {
      const record = prev.dailyAttendance[key]?.[isoDate];
      if (!record) return prev;
      const staff = prev.staffProfiles.find((s) => s.id === staffId);
      const nextMap = { ...(prev.dailyAttendance[key] || {}) };
      delete nextMap[isoDate];

      const item: RecentlyDeletedItem = {
        deleteId: makeUid('del'),
        category: 'Attendance Mark',
        deletedAt: new Date().toISOString(),
        recordDate: isoDate,
        label: staff
          ? `ID #${staff.id} ${formatEmployeeDisplayName(staff.fullName, staff.nickname)} — "${record.status}"${record.checkInTime ? ` (In: ${record.checkInTime})` : ''}`
          : `Staff #${staffId} — "${record.status}"`,
        originalData: { staffId, isoDate, record },
      };

      return {
        ...prev,
        dailyAttendance: { ...prev.dailyAttendance, [key]: nextMap },
        recentlyDeleted: [item, ...prev.recentlyDeleted],
      };
    });
  }, []);

  const deleteAttendanceRosterEntry = useCallback((staffId: number) => {
    const key = String(staffId);
    setStore((prev) => {
      const entry = prev.attendanceRoster.find((a) => a.staffId === staffId);
      if (!entry) return prev;
      const staff = prev.staffProfiles.find((s) => s.id === staffId);
      const attendanceMap = prev.dailyAttendance[key] || {};
      const nextDaily = { ...prev.dailyAttendance };
      delete nextDaily[key];

      const item: RecentlyDeletedItem = {
        deleteId: makeUid('del'),
        category: 'Attendance Roster Entry',
        deletedAt: new Date().toISOString(),
        recordDate: entry.addedAt.slice(0, 10),
        label: staff
          ? `ID #${staff.id} ${formatEmployeeDisplayName(staff.fullName, staff.nickname)} — Attendance Roster`
          : `Staff #${staffId} — Attendance Roster`,
        originalData: { entry, attendanceMap },
      };

      return {
        ...prev,
        attendanceRoster: prev.attendanceRoster.filter((a) => a.staffId !== staffId),
        dailyAttendance: nextDaily,
        recentlyDeleted: [item, ...prev.recentlyDeleted],
      };
    });
  }, []);

  // ---------------- SALARY TAKEN / PAYOUTS ----------------
  const addSalaryPayout = useCallback(
    (input: { employeeId: string; date: string; amount: number; note: string }) => {
      const payout: SalaryPayout = {
        id: makeUid('pay'),
        employeeId: input.employeeId,
        date: input.date,
        amount: Math.round(input.amount),
        note: input.note.trim(),
        timestamp: new Date().toISOString(),
      };
      setStore((prev) => ({
        ...prev,
        salaryPayouts: [payout, ...prev.salaryPayouts].sort((a, b) =>
          b.date.localeCompare(a.date) || b.timestamp.localeCompare(a.timestamp)
        ),
      }));
    },
    []
  );

  const deleteSalaryPayout = useCallback((payoutId: string) => {
    setStore((prev) => {
      const target = prev.salaryPayouts.find((p) => p.id === payoutId);
      if (!target) return prev;
      const emp = prev.earningsRoster.find((e) => e.id === target.employeeId);
      const item: RecentlyDeletedItem = {
        deleteId: makeUid('del'),
        category: 'Salary Payout',
        deletedAt: new Date().toISOString(),
        recordDate: target.date,
        label: emp
          ? `${formatEmployeeDisplayName(emp.fullName, emp.nickname)} — Salary Payout${target.note ? ` (${target.note})` : ''}`
          : `Salary Payout (${target.employeeId})`,
        amount: target.amount,
        originalData: { payout: target },
      };

      return {
        ...prev,
        salaryPayouts: prev.salaryPayouts.filter((p) => p.id !== payoutId),
        recentlyDeleted: [item, ...prev.recentlyDeleted],
      };
    });
  }, []);

  // ---------------- RECENTLY DELETED RESTORE & PERMANENT ERASE ----------------
  const restoreDeletedItem = useCallback((deleteId: string) => {
    setStore((prev) => {
      const item = prev.recentlyDeleted.find((d) => d.deleteId === deleteId);
      if (!item) return prev;

      const data = item.originalData;
      let next = {
        ...prev,
        recentlyDeleted: prev.recentlyDeleted.filter((d) => d.deleteId !== deleteId),
      };

      if (item.category === 'Daily Earning') {
        const { employeeId, isoDate, amount } = data as {
          employeeId: string;
          isoDate: string;
          amount: number;
        };
        next = {
          ...next,
          dailyEarnings: {
            ...next.dailyEarnings,
            [employeeId]: {
              ...(next.dailyEarnings[employeeId] || {}),
              [isoDate]: amount,
            },
          },
        };
      } else if (item.category === 'Daily Incentive') {
        const { employeeId, isoDate, amount } = data as {
          employeeId: string;
          isoDate: string;
          amount: number;
        };
        next = {
          ...next,
          dailyIncentives: {
            ...next.dailyIncentives,
            [employeeId]: {
              ...(next.dailyIncentives[employeeId] || {}),
              [isoDate]: amount,
            },
          },
        };
      } else if (item.category === 'Attendance Mark') {
        const { staffId, isoDate, record, status } = data as {
          staffId: number;
          isoDate: string;
          record?: AttendanceRecord;
          status?: AttendanceStatus;
        };
        const restoredRecord: AttendanceRecord = record || { status: status || 'Present' };
        const key = String(staffId);
        next = {
          ...next,
          dailyAttendance: {
            ...next.dailyAttendance,
            [key]: {
              ...(next.dailyAttendance[key] || {}),
              [isoDate]: restoredRecord,
            },
          },
        };
      } else if (item.category === 'Salary Payout') {
        const { payout } = data as { payout: SalaryPayout };
        const merged = [payout, ...next.salaryPayouts.filter((p) => p.id !== payout.id)].sort(
          (a, b) => b.date.localeCompare(a.date) || b.timestamp.localeCompare(a.timestamp)
        );
        next = { ...next, salaryPayouts: merged };
      } else if (item.category === 'Earnings Employee') {
        const { emp, earningsMap, incentivesMap, payouts } = data as {
          emp: EarningsEmployee;
          earningsMap: Record<string, number>;
          incentivesMap: Record<string, number>;
          payouts: SalaryPayout[];
        };
        next = {
          ...next,
          earningsRoster: [...next.earningsRoster.filter((e) => e.id !== emp.id), emp],
          dailyEarnings: { ...next.dailyEarnings, [emp.id]: earningsMap || {} },
          dailyIncentives: { ...next.dailyIncentives, [emp.id]: incentivesMap || {} },
          salaryPayouts: [
            ...next.salaryPayouts,
            ...(payouts || []).filter((p) => !next.salaryPayouts.some((x) => x.id === p.id)),
          ].sort((a, b) => b.date.localeCompare(a.date)),
        };
      } else if (item.category === 'Staff Profile') {
        const { staff } = data as { staff: StaffProfile };
        const filtered = next.staffProfiles.filter((s) => s.id !== staff.id);
        next = {
          ...next,
          staffProfiles: [...filtered, staff].sort((a, b) => a.id - b.id),
        };
      } else if (item.category === 'Attendance Roster Entry') {
        const { entry, attendanceMap } = data as {
          entry: AttendanceRosterEntry;
          attendanceMap: Record<string, AttendanceRecord>;
        };
        const key = String(entry.staffId);
        next = {
          ...next,
          attendanceRoster: [
            ...next.attendanceRoster.filter((a) => a.staffId !== entry.staffId),
            entry,
          ],
          dailyAttendance: {
            ...next.dailyAttendance,
            [key]: {
              ...normalizeDailyAttendanceMap({ [key]: attendanceMap })[key],
              ...(next.dailyAttendance[key] || {}),
            },
          },
        };
      }

      return next;
    });
  }, []);

  const permanentlyDeleteItem = useCallback((deleteId: string) => {
    setStore((prev) => ({
      ...prev,
      recentlyDeleted: prev.recentlyDeleted.filter((d) => d.deleteId !== deleteId),
    }));
  }, []);

  // ---------------- SETTINGS & JSON BACKUP ----------------
  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const exportJsonBackup = useCallback((): string => {
    return JSON.stringify(store, null, 2);
  }, [store]);

  const importJsonBackup = useCallback((jsonText: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<AppDataStore>;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.staffProfiles)) {
        return { ok: false, error: 'Invalid WORLDBUILDING PAYMENTS backup JSON file.' };
      }
      const maxStaffId = parsed.staffProfiles.reduce(
        (max, s) => (typeof s.id === 'number' && s.id > max ? s.id : max),
        0
      );
      setStore({
        version: 1,
        staffProfiles: parsed.staffProfiles || [],
        earningsRoster: Array.isArray(parsed.earningsRoster) ? parsed.earningsRoster : [],
        dailyEarnings: parsed.dailyEarnings || {},
        dailyIncentives: parsed.dailyIncentives || {},
        attendanceRoster: Array.isArray(parsed.attendanceRoster) ? parsed.attendanceRoster : [],
        dailyAttendance: normalizeDailyAttendanceMap(parsed.dailyAttendance),
        salaryPayouts: Array.isArray(parsed.salaryPayouts) ? parsed.salaryPayouts : [],
        oldEmployees: Array.isArray(parsed.oldEmployees) ? parsed.oldEmployees : [],
        recentlyDeleted: Array.isArray(parsed.recentlyDeleted) ? parsed.recentlyDeleted : [],
        idSequenceCounter: Math.max(parsed.idSequenceCounter || 0, maxStaffId),
        settings: {
          googleSheetsUrl: parsed.settings?.googleSheetsUrl || '',
          sheetTitle: parsed.settings?.sheetTitle || 'WORLDBUILDING PAYMENTS - 2026 Earnings',
          lastSyncedAt: parsed.settings?.lastSyncedAt || null,
          autoSyncEnabled: parsed.settings?.autoSyncEnabled ?? true,
        },
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to parse JSON file.',
      };
    }
  }, []);

  const staffById = useMemo(
    () => new Map(store.staffProfiles.map((s) => [s.id, s])),
    [store.staffProfiles]
  );

  const earningsEmpById = useMemo(
    () => new Map(store.earningsRoster.map((e) => [e.id, e])),
    [store.earningsRoster]
  );

  return {
    store,
    staffById,
    earningsEmpById,
    syncStatus,
    syncMessage,
    syncNow,
    dbSyncStatus,
    dbSyncMessage,
    syncDbNow,
    pullFromDbNow,
    addStaffProfile,
    updateStaffProfile,
    deleteStaffProfile,
    addEarningsEmployee,
    linkEarningsEmployeeToStaff,
    setDailyEarning,
    deleteDailyEarning,
    setDailyIncentive,
    deleteDailyIncentive,
    deleteEarningsEmployee,
    resignEmployee,
    addStaffToAttendance,
    checkInStaffAttendance,
    checkOutStaffAttendance,
    markAbsentAttendance,
    deleteDailyAttendanceMark,
    deleteAttendanceRosterEntry,
    addSalaryPayout,
    deleteSalaryPayout,
    restoreDeletedItem,
    permanentlyDeleteItem,
    updateSettings,
    exportJsonBackup,
    importJsonBackup,
  };
}

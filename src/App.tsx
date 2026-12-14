import { useState } from 'react';
import { AppShell } from './components/AppShell';
import { EmployeeStatementModal } from './components/EmployeeStatementModal';
import { PasswordModal } from './components/PasswordModal';
import { ResignModal } from './components/ResignModal';
import { StaffProfileDetailModal } from './components/StaffProfileDetailModal';
import { StaffProfileFormModal } from './components/StaffProfileFormModal';
import { TakeSalaryModal } from './components/TakeSalaryModal';
import { useAppStore } from './store/useAppStore';
import {
  EarningsEmployee,
  NavSection,
  OldEmployeeRecord,
  RecentlyDeletedItem,
  SalaryPayout,
  StaffProfile,
} from './types';
import { getTodayIST2026 } from './utils/calendar2026';
import { formatEmployeeDisplayName, formatINR } from './utils/format';
import { DailyEarningsView } from './views/DailyEarningsView';
import { DailyIncentivesView } from './views/DailyIncentivesView';
import { GoogleSheetsSettingsView } from './views/GoogleSheetsSettingsView';
import { OldEmployeesView } from './views/OldEmployeesView';
import { RecentlyDeletedView } from './views/RecentlyDeletedView';
import { SalaryPayoutsView } from './views/SalaryPayoutsView';
import { StaffAttendanceView } from './views/StaffAttendanceView';
import { StaffPersonalDetailsView } from './views/StaffPersonalDetailsView';

interface PasswordPromptState {
  title: string;
  description: string;
  confirmLabel: string;
  dangerPermanent: boolean;
  onVerified: () => void;
}

interface ResignPromptState {
  target:
    | { type: 'earnings'; employeeId: string }
    | { type: 'staff'; staffId: number }
    | { type: 'attendance'; staffId: number };
  label: string;
  hasLinked: boolean;
}

export default function App() {
  const {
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
  } = useAppStore();

  const [activeSection, setActiveSection] = useState<NavSection>('daily-earnings');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIST2026());

  // Modals State
  const [passwordPrompt, setPasswordPrompt] = useState<PasswordPromptState | null>(null);
  const [resignPrompt, setResignPrompt] = useState<ResignPromptState | null>(null);

  const [staffFormOpen, setStaffFormOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffProfile | null>(null);
  const [viewingStaffDetail, setViewingStaffDetail] = useState<StaffProfile | null>(null);

  const [takeSalaryOpen, setTakeSalaryOpen] = useState(false);
  const [takeSalaryEmp, setTakeSalaryEmp] = useState<EarningsEmployee | null>(null);

  const [statementTarget, setStatementTarget] = useState<{
    employee: EarningsEmployee | null;
    staffProfile: StaffProfile | null;
  } | null>(null);

  const openStaffProfileById = (staffId: number) => {
    const found = staffById.get(staffId);
    if (found) setViewingStaffDetail(found);
  };

  const askPasswordToMoveToTrash = (
    title: string,
    description: string,
    onVerified: () => void
  ) => {
    setPasswordPrompt({
      title,
      description,
      confirmLabel: 'Move to Recently Deleted',
      dangerPermanent: false,
      onVerified,
    });
  };

  const askPasswordToDeleteForever = (item: RecentlyDeletedItem) => {
    setPasswordPrompt({
      title: 'Delete Forever (Irreversible)',
      description: `Enter Admin Password a second time to permanently erase "${item.label}" from Recently Deleted. This cannot be undone.`,
      confirmLabel: 'Delete Forever',
      dangerPermanent: true,
      onVerified: () => permanentlyDeleteItem(item.deleteId),
    });
  };

  const handleSaveStaffForm = (
    data: Omit<StaffProfile, 'id' | 'colorHex' | 'status' | 'createdAt'>,
    editingId?: number
  ) => {
    if (editingId !== undefined) {
      return updateStaffProfile(editingId, data);
    }
    return addStaffProfile(data);
  };

  const getBalanceForEmployee = (employeeId: string) => {
    const earnings = Object.values(store.dailyEarnings[employeeId] || {}).reduce((a, b) => a + b, 0);
    const incentives = Object.values(store.dailyIncentives[employeeId] || {}).reduce(
      (a, b) => a + b,
      0
    );
    const combined = earnings + incentives;
    const taken = store.salaryPayouts
      .filter((p) => p.employeeId === employeeId)
      .reduce((a, p) => a + p.amount, 0);
    return { earnings, incentives, combined, taken, remaining: combined - taken };
  };

  const openStatementForEarningsEmp = (emp: EarningsEmployee) => {
    const staff = emp.staffId !== null ? staffById.get(emp.staffId) || null : null;
    setStatementTarget({ employee: emp, staffProfile: staff });
  };

  const openStatementForStaff = (staff: StaffProfile) => {
    const linkedEmp = store.earningsRoster.find((e) => e.staffId === staff.id) || null;
    setStatementTarget({ employee: linkedEmp, staffProfile: staff });
  };

  const openStatementForArchive = (rec: OldEmployeeRecord) => {
    const emp = earningsEmpById.get(rec.employeeId) || null;
    const staff = rec.staffId !== null ? staffById.get(rec.staffId) || null : null;
    setStatementTarget({ employee: emp, staffProfile: staff });
  };

  // Resolve statement maps cleanly
  const statementEmpId = statementTarget?.employee?.id || '';
  const statementStaffId =
    statementTarget?.staffProfile?.id ?? statementTarget?.employee?.staffId ?? null;

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      syncStatus={syncStatus}
      syncMessage={syncMessage}
      dbSyncStatus={dbSyncStatus}
      dbSyncMessage={dbSyncMessage}
      lastSyncedAt={store.settings.lastSyncedAt}
      recentlyDeletedCount={store.recentlyDeleted.length}
      oldEmployeesCount={store.oldEmployees.length}
      onSyncNow={() => syncNow(false)}
    >
      {activeSection === 'daily-earnings' && (
        <DailyEarningsView
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          earningsRoster={store.earningsRoster}
          staffById={staffById}
          staffProfiles={store.staffProfiles}
          dailyEarnings={store.dailyEarnings}
          dailyIncentives={store.dailyIncentives}
          salaryPayouts={store.salaryPayouts}
          oldEmployeesCount={store.oldEmployees.length}
          onAddEmployee={addEarningsEmployee}
          onLinkStaffId={linkEarningsEmployeeToStaff}
          onSetDailyEarning={setDailyEarning}
          onDeleteDailyEarning={(employeeId, isoDate) => {
            const amt = store.dailyEarnings[employeeId]?.[isoDate] || 0;
            const emp = earningsEmpById.get(employeeId);
            askPasswordToMoveToTrash(
              'Delete Daily Earning?',
              `Enter Admin Password to move ${
                emp ? formatEmployeeDisplayName(emp.fullName, emp.nickname) : 'this employee'
              }'s earning of ${formatINR(amt)} on ${isoDate} to Recently Deleted.`,
              () => deleteDailyEarning(employeeId, isoDate)
            );
          }}
          onDeleteEmployee={(emp) =>
            askPasswordToMoveToTrash(
              'Delete Employee from Daily Earnings?',
              `Enter Admin Password to move ${formatEmployeeDisplayName(
                emp.fullName,
                emp.nickname
              )} and their earnings/incentives/payouts to Recently Deleted.`,
              () => deleteEarningsEmployee(emp.id)
            )
          }
          onResignEmployee={(emp) =>
            setResignPrompt({
              target: { type: 'earnings', employeeId: emp.id },
              label: formatEmployeeDisplayName(emp.fullName, emp.nickname),
              hasLinked: emp.staffId !== null,
            })
          }
          onOpenTakeSalary={(emp) => {
            setTakeSalaryEmp(emp);
            setTakeSalaryOpen(true);
          }}
          onOpenStatement={openStatementForEarningsEmp}
          onOpenStaffProfile={openStaffProfileById}
        />
      )}

      {activeSection === 'daily-incentives' && (
        <DailyIncentivesView
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          earningsRoster={store.earningsRoster}
          staffById={staffById}
          dailyIncentives={store.dailyIncentives}
          onSetDailyIncentive={setDailyIncentive}
          onDeleteDailyIncentive={(employeeId, isoDate) => {
            const amt = store.dailyIncentives[employeeId]?.[isoDate] || 0;
            const emp = earningsEmpById.get(employeeId);
            askPasswordToMoveToTrash(
              'Delete Daily Incentive?',
              `Enter Admin Password to move ${
                emp ? formatEmployeeDisplayName(emp.fullName, emp.nickname) : 'this employee'
              }'s incentive of ${formatINR(amt)} on ${isoDate} to Recently Deleted.`,
              () => deleteDailyIncentive(employeeId, isoDate)
            );
          }}
          onOpenStatement={openStatementForEarningsEmp}
          onOpenStaffProfile={openStaffProfileById}
        />
      )}

      {activeSection === 'staff-attendance' && (
        <StaffAttendanceView
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          attendanceRoster={store.attendanceRoster}
          staffProfiles={store.staffProfiles}
          staffById={staffById}
          dailyAttendance={store.dailyAttendance}
          onAddStaffToAttendance={addStaffToAttendance}
          onCheckInCapture={checkInStaffAttendance}
          onCheckOutCapture={checkOutStaffAttendance}
          onMarkAbsent={markAbsentAttendance}
          onDeleteAttendanceMark={(staffId, isoDate) => {
            const rec = store.dailyAttendance[String(staffId)]?.[isoDate];
            const sp = staffById.get(staffId);
            askPasswordToMoveToTrash(
              'Delete Attendance Mark?',
              `Enter Admin Password to move ID #${staffId} (${
                sp ? formatEmployeeDisplayName(sp.fullName, sp.nickname) : 'Staff'
              }) "${rec?.status || ''}" on ${isoDate} to Recently Deleted.`,
              () => deleteDailyAttendanceMark(staffId, isoDate)
            );
          }}
          onDeleteRosterEntry={(staffId) => {
            const sp = staffById.get(staffId);
            askPasswordToMoveToTrash(
              'Remove Staff from Attendance Roster?',
              `Enter Admin Password to move ID #${staffId} (${
                sp ? formatEmployeeDisplayName(sp.fullName, sp.nickname) : 'Staff'
              }) and their attendance logs to Recently Deleted.`,
              () => deleteAttendanceRosterEntry(staffId)
            );
          }}
          onResignAttendance={(staffId) => {
            const sp = staffById.get(staffId);
            setResignPrompt({
              target: { type: 'attendance', staffId },
              label: sp
                ? `ID #${sp.id} — ${formatEmployeeDisplayName(sp.fullName, sp.nickname)}`
                : `Staff #${staffId}`,
              hasLinked: true,
            });
          }}
          onOpenStatement={openStatementForStaff}
          onOpenStaffProfile={openStaffProfileById}
        />
      )}

      {activeSection === 'staff-details' && (
        <StaffPersonalDetailsView
          staffProfiles={store.staffProfiles}
          nextAutoId={store.idSequenceCounter + 1}
          onAddNewClick={() => {
            setEditingStaff(null);
            setStaffFormOpen(true);
          }}
          onEditClick={(staff) => {
            setEditingStaff(staff);
            setStaffFormOpen(true);
          }}
          onResignClick={(staff) =>
            setResignPrompt({
              target: { type: 'staff', staffId: staff.id },
              label: `ID #${staff.id} — ${formatEmployeeDisplayName(staff.fullName, staff.nickname)}`,
              hasLinked:
                store.earningsRoster.some((e) => e.staffId === staff.id && e.status === 'active') ||
                store.attendanceRoster.some((a) => a.staffId === staff.id && a.status === 'active'),
            })
          }
          onDeleteClick={(staff) =>
            askPasswordToMoveToTrash(
              'Delete Staff Profile?',
              `Enter Admin Password to move ID #${staff.id} (${formatEmployeeDisplayName(
                staff.fullName,
                staff.nickname
              )}) to Recently Deleted. ID #${staff.id} remains permanently reserved.`,
              () => deleteStaffProfile(staff.id)
            )
          }
          onViewStatementClick={openStatementForStaff}
        />
      )}

      {activeSection === 'salary-payouts' && (
        <SalaryPayoutsView
          earningsRoster={store.earningsRoster}
          staffById={staffById}
          dailyEarnings={store.dailyEarnings}
          dailyIncentives={store.dailyIncentives}
          salaryPayouts={store.salaryPayouts}
          onOpenTakeSalary={(emp) => {
            setTakeSalaryEmp(emp || null);
            setTakeSalaryOpen(true);
          }}
          onDeletePayout={(payout: SalaryPayout) => {
            const emp = earningsEmpById.get(payout.employeeId);
            askPasswordToMoveToTrash(
              'Delete Salary Payout?',
              `Enter Admin Password to move ${
                emp ? formatEmployeeDisplayName(emp.fullName, emp.nickname) : 'Employee'
              }'s payout of ${formatINR(payout.amount)} (${payout.date}) to Recently Deleted.`,
              () => deleteSalaryPayout(payout.id)
            );
          }}
          onOpenStaffProfile={openStaffProfileById}
        />
      )}

      {activeSection === 'old-employees' && (
        <OldEmployeesView
          oldEmployees={store.oldEmployees}
          staffById={staffById}
          dailyEarnings={store.dailyEarnings}
          dailyIncentives={store.dailyIncentives}
          salaryPayouts={store.salaryPayouts}
          onOpenStaffProfile={openStaffProfileById}
          onOpenStatementForArchive={openStatementForArchive}
        />
      )}

      {activeSection === 'recently-deleted' && (
        <RecentlyDeletedView
          items={store.recentlyDeleted}
          onRestore={restoreDeletedItem}
          onDeleteForever={askPasswordToDeleteForever}
        />
      )}

      {activeSection === 'sheets-settings' && (
        <GoogleSheetsSettingsView
          settings={store.settings}
          syncStatus={syncStatus}
          dbSyncStatus={dbSyncStatus}
          dbSyncMessage={dbSyncMessage}
          onUpdateSettings={updateSettings}
          onSyncNow={syncNow}
          onSyncDbNow={syncDbNow}
          onPullFromDb={pullFromDbNow}
          onExportJson={exportJsonBackup}
          onImportJson={importJsonBackup}
        />
      )}

      {/* Global Modals */}
      <PasswordModal
        isOpen={Boolean(passwordPrompt)}
        title={passwordPrompt?.title || 'Enter Admin Password'}
        description={
          passwordPrompt?.description || 'Enter Admin Password to move to Recently Deleted.'
        }
        confirmLabel={passwordPrompt?.confirmLabel}
        dangerPermanent={passwordPrompt?.dangerPermanent}
        onClose={() => setPasswordPrompt(null)}
        onVerified={() => passwordPrompt?.onVerified()}
      />

      <ResignModal
        isOpen={Boolean(resignPrompt)}
        employeeLabel={resignPrompt?.label || ''}
        hasLinkedModules={resignPrompt?.hasLinked}
        defaultDate={selectedDate}
        onClose={() => setResignPrompt(null)}
        onConfirm={(resignedDate, alsoLinked) => {
          if (resignPrompt) {
            resignEmployee(resignPrompt.target, resignedDate, alsoLinked);
          }
        }}
      />

      <StaffProfileFormModal
        isOpen={staffFormOpen}
        nextAutoId={store.idSequenceCounter + 1}
        editingStaff={editingStaff}
        onClose={() => {
          setStaffFormOpen(false);
          setEditingStaff(null);
        }}
        onSave={handleSaveStaffForm}
      />

      <StaffProfileDetailModal
        staff={viewingStaffDetail}
        onClose={() => setViewingStaffDetail(null)}
        onEdit={(staff) => {
          setEditingStaff(staff);
          setStaffFormOpen(true);
        }}
      />

      <TakeSalaryModal
        isOpen={takeSalaryOpen}
        initialEmployee={takeSalaryEmp}
        earningsRoster={store.earningsRoster}
        staffById={staffById}
        getBalanceForEmployee={getBalanceForEmployee}
        defaultDate={selectedDate}
        onClose={() => {
          setTakeSalaryOpen(false);
          setTakeSalaryEmp(null);
        }}
        onSubmit={addSalaryPayout}
      />

      <EmployeeStatementModal
        isOpen={Boolean(statementTarget)}
        onClose={() => setStatementTarget(null)}
        employee={statementTarget?.employee}
        staffProfile={statementTarget?.staffProfile}
        dailyEarningsMap={statementEmpId ? store.dailyEarnings[statementEmpId] || {} : {}}
        dailyIncentivesMap={statementEmpId ? store.dailyIncentives[statementEmpId] || {} : {}}
        dailyAttendanceMap={
          statementStaffId !== null ? store.dailyAttendance[String(statementStaffId)] || {} : {}
        }
        payouts={
          statementEmpId
            ? store.salaryPayouts.filter((p) => p.employeeId === statementEmpId)
            : []
        }
        onOpenStaffProfile={openStaffProfileById}
      />
    </AppShell>
  );
}

import React, { useEffect, useState } from 'react';
import { Wallet, X } from 'lucide-react';
import { EarningsEmployee, StaffProfile } from '../types';
import { getTodayIST2026 } from '../utils/calendar2026';
import { formatEmployeeDisplayName, formatINR } from '../utils/format';

interface TakeSalaryModalProps {
  isOpen: boolean;
  initialEmployee?: EarningsEmployee | null;
  earningsRoster: EarningsEmployee[];
  staffById: Map<number, StaffProfile>;
  getBalanceForEmployee: (employeeId: string) => {
    earnings: number;
    incentives: number;
    combined: number;
    taken: number;
    remaining: number;
  };
  defaultDate?: string;
  onClose: () => void;
  onSubmit: (input: { employeeId: string; date: string; amount: number; note: string }) => void;
}

export const TakeSalaryModal: React.FC<TakeSalaryModalProps> = ({
  isOpen,
  initialEmployee,
  earningsRoster,
  getBalanceForEmployee,
  defaultDate,
  onClose,
  onSubmit,
}) => {
  const [employeeId, setEmployeeId] = useState('');
  const [date, setDate] = useState(defaultDate || getTodayIST2026());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setEmployeeId(initialEmployee?.id || earningsRoster[0]?.id || '');
    setDate(defaultDate || getTodayIST2026());
    setAmount('');
    setNote('');
    setError('');
  }, [isOpen, initialEmployee, earningsRoster, defaultDate]);

  if (!isOpen) return null;

  const currentBal = employeeId ? getBalanceForEmployee(employeeId) : null;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!employeeId) {
      setError('Please select an employee.');
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid payout amount greater than ₹0.');
      return;
    }
    if (!date || date < '2026-01-01' || date > '2026-12-31') {
      setError('Please choose a valid 2026 date.');
      return;
    }
    onSubmit({ employeeId, date, amount: amt, note });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center">
              <Wallet className="h-4 w-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Record Salary Taken / Payout</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Employee *</label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              disabled={Boolean(initialEmployee)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100"
            >
              {earningsRoster.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.staffId ? `ID #${emp.staffId} — ` : ''}
                  {formatEmployeeDisplayName(emp.fullName, emp.nickname)}
                </option>
              ))}
            </select>
          </div>

          {currentBal && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Earned</div>
                <div className="text-xs font-bold text-slate-900 tabular-nums">
                  {formatINR(currentBal.combined)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Taken</div>
                <div className="text-xs font-bold text-rose-600 tabular-nums">
                  {formatINR(currentBal.taken)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Due</div>
                <div className="text-xs font-extrabold text-emerald-700 tabular-nums">
                  {formatINR(currentBal.remaining)}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Exact Date Taken *
              </label>
              <input
                type="date"
                min="2026-01-01"
                max="2026-12-31"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Taken (₹) *
              </label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g., 2000"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Note / Payment Mode (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Cash advance, PhonePe, Dec settlement"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 cursor-pointer"
            >
              Record Payout
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

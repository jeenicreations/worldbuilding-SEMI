import React, { useEffect, useState } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import { ADMIN_DELETE_PASSWORD } from '../store/useAppStore';
import { playAlertTone, playSuccessChime } from '../utils/sound';

interface PasswordModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  dangerPermanent?: boolean;
  onClose: () => void;
  onVerified: () => void;
}

export const PasswordModal: React.FC<PasswordModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm Delete',
  dangerPermanent = false,
  onClose,
  onVerified,
}) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setError('');
      playAlertTone();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim() !== ADMIN_DELETE_PASSWORD) {
      playAlertTone();
      setError('Incorrect Password. Data remains untouched.');
      return;
    }
    setError('');
    playSuccessChime();
    onVerified();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div
          className={`px-5 py-4 flex items-center justify-between border-b ${
            dangerPermanent ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                dangerPermanent ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'
              }`}
            >
              {dangerPermanent ? <ShieldAlert className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </div>
            <h3 className="font-bold text-slate-900 text-base">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">{description}</p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Admin Password
            </label>
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter admin password..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 tabular-nums"
            />
            {error && (
              <p className="mt-2 text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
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
              className={`px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer ${
                dangerPermanent
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

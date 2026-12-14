import React, { useEffect, useState } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import { ADMIN_DELETE_CODES } from '../store/useAppStore';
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
    if (!ADMIN_DELETE_CODES.includes(password.trim())) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050c]/80 backdrop-blur-md p-4">
      <div className="glass-panel-dark rounded-3xl w-full max-w-md overflow-hidden border border-rose-400/35 shadow-[0_0_40px_-8px_rgba(255,42,133,0.45)]">
        <div
          className={`px-5 py-4 flex items-center justify-between border-b border-white/15 ${
            dangerPermanent ? 'bg-rose-500/20' : 'bg-amber-500/12'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center border ${
                dangerPermanent
                  ? 'bg-rose-500/30 text-rose-200 border-rose-300/50'
                  : 'bg-amber-500/25 text-amber-200 border-amber-300/50'
              }`}
            >
              {dangerPermanent ? <ShieldAlert className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </div>
            <h3 className="font-display font-bold neon-magenta text-sm sm:text-base">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-200 leading-relaxed">{description}</p>

          <div>
            <label className="block text-xs font-bold neon-gold uppercase tracking-wider mb-1.5">
              Admin No (108) or Security Password
            </label>
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter 108 or admin password..."
              className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm tabular-nums"
            />
            {error && (
              <p className="mt-2 text-xs font-bold text-rose-200 bg-rose-500/22 border border-rose-400/50 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 bg-white/10 border border-white/15 hover:bg-white/18 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-sound="custom"
              className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-rose-600 to-pink-600 border border-rose-300/50 shadow-[0_0_18px_-4px_rgba(255,42,133,0.65)] hover:brightness-110 cursor-pointer"
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

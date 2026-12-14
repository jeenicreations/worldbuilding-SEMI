import React, { useState } from 'react';
import { ArrowRight, KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import { playAlertTone, playSuccessChime, unlockAudioContext } from '../utils/sound';

export const ADMIN_ACCESS_NO = '108';
export const ADMIN_SESSION_KEY = 'wb_admin_unlocked_108_v1';

interface AdminAccessGateProps {
  onUnlock: () => void;
}

export const AdminAccessGate: React.FC<AdminAccessGateProps> = ({ onUnlock }) => {
  const [adminNo, setAdminNo] = useState('');
  const [error, setError] = useState('');

  const completeUnlock = () => {
    unlockAudioContext();
    playSuccessChime();
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    onUnlock();
  };

  const handleChange = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 12);
    setAdminNo(clean);
    if (error) setError('');
    // Auto-unlock smoothly as soon as Admin No "108" is typed
    if (clean === ADMIN_ACCESS_NO) {
      completeUnlock();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudioContext();
    if (adminNo.trim() === ADMIN_ACCESS_NO) {
      completeUnlock();
      return;
    }
    playAlertTone();
    setError('Incorrect Admin No. Enter valid Admin No to unlock.');
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden text-slate-100">
      {/* Ambient Aurora Glowing Orbs */}
      <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div
          className="aurora-orb absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full blur-[120px] opacity-40"
          style={{ background: 'radial-gradient(circle, #00f5ff 0%, transparent 70%)' }}
        />
        <div
          className="aurora-orb absolute top-1/4 -right-24 h-[440px] w-[440px] rounded-full blur-[130px] opacity-35"
          style={{
            background: 'radial-gradient(circle, #b84dff 0%, transparent 70%)',
            animationDelay: '-5s',
          }}
        />
        <div
          className="aurora-orb absolute bottom-0 left-1/3 h-[380px] w-[380px] rounded-full blur-[120px] opacity-30"
          style={{
            background: 'radial-gradient(circle, #00ff9d 0%, transparent 70%)',
            animationDelay: '-9s',
          }}
        />
      </div>

      <div className="glass-panel-dark rounded-3xl w-full max-w-md overflow-hidden border border-cyan-400/40 shadow-[0_0_50px_-10px_rgba(0,245,255,0.45)]">
        {/* Top Glowing Neon Header */}
        <div className="px-6 py-6 bg-gradient-to-br from-cyan-500/18 via-violet-500/15 to-emerald-500/15 border-b border-white/15 text-center space-y-3">
          <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-cyan-500/35 to-violet-500/35 border border-cyan-300/60 flex items-center justify-center shadow-[0_0_24px_-4px_rgba(0,245,255,0.75)]">
            <ShieldCheck className="h-7 w-7 text-cyan-200" />
          </div>
          <div>
            <h1 className="font-display text-lg sm:text-xl font-extrabold neon-title tracking-wide">
              WORLDBUILDING PAYMENTS — ADMIN ACCESS
            </h1>
            <p className="font-rajdhani text-[11px] font-bold tracking-widest text-cyan-200/80 uppercase mt-1">
              EMPLOYEE DAILY EARNINGS, INCENTIVES, EDITORS VIDEO LOG, DUAL-MODE CAMERA ATTENDANCE &amp; HR RECORDS
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="p-3 rounded-xl glass-subcard flex items-center gap-2.5 text-xs text-slate-300">
            <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
            <span>
              Multi-Device 2026 Workspace locked for authorized access only. Enter your Admin No to
              connect live cloud records.
            </span>
          </div>

          <div>
            <label
              htmlFor="admin-no-input"
              className="block text-xs font-bold neon-cyan uppercase tracking-wider mb-2"
            >
              Enter Admin No
            </label>
            <div className="relative">
              <KeyRound className="h-4 w-4 text-cyan-300/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-no-input"
                type="password"
                inputMode="numeric"
                autoFocus
                autoComplete="off"
                value={adminNo}
                onChange={(e) => handleChange(e.target.value)}
                placeholder="Enter Admin No..."
                className="glass-input w-full pl-10 pr-4 py-3 rounded-2xl text-base font-display font-bold tracking-[0.3em] text-center tabular-nums"
              />
            </div>

            {error && (
              <p className="mt-2.5 text-xs font-bold text-rose-200 bg-rose-500/22 border border-rose-400/50 rounded-xl px-3 py-2 text-center">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            data-sound="custom"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-display font-bold text-white bg-gradient-to-r from-cyan-500 via-violet-600 to-emerald-500 border border-cyan-300/60 shadow-[0_0_24px_-4px_rgba(0,245,255,0.75)] hover:brightness-110 cursor-pointer transition-all"
          >
            Unlock Dashboard
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

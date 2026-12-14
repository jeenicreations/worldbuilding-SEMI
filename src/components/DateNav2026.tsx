import React, { useEffect, useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, FileDown } from 'lucide-react';
import {
  DAYS_BY_MONTH,
  MONTHS_2026,
  getAdjacentDay2026,
  getDayInfo2026,
  getMonthMetaFromIso,
  getTodayIST2026,
  getYesterdayIST2026,
} from '../utils/calendar2026';

interface DateNav2026Props {
  selectedDate: string; // YYYY-MM-DD in 2026
  onSelectDate: (isoDate: string) => void;
  /** Set of YYYY-MM-DD dates that already have logged entries for the active module */
  loggedDates: Set<string>;
  dotColorClass?: string;
  accentLabel?: string;
  onDownloadPdf?: (isoDate: string) => void;
}

export const DateNav2026: React.FC<DateNav2026Props> = ({
  selectedDate,
  onSelectDate,
  loggedDates,
  dotColorClass = 'bg-emerald-400',
  accentLabel = 'Logged',
  onDownloadPdf,
}) => {
  const dayInfo = getDayInfo2026(selectedDate);
  const monthMeta = getMonthMetaFromIso(selectedDate);
  const monthDays = DAYS_BY_MONTH[monthMeta.index];
  const todayIst = getTodayIST2026();
  const yesterdayIst = getYesterdayIST2026();

  const activeDayRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeDayRef.current) {
      activeDayRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [selectedDate]);

  const handleSelectMonth = (monthIndex: number) => {
    const targetMonth = MONTHS_2026[monthIndex];
    const targetDay = Math.min(dayInfo.day, targetMonth.daysCount);
    const iso = `2026-${String(targetMonth.monthNumber).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
    onSelectDate(iso);
  };

  return (
    <div className="glass-card rounded-2xl p-4 space-y-3.5">
      {/* Formatted Selected Date Header Banner + Quick Jumps */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-white/12">
        <div className="flex items-start sm:items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-cyan-500/35 to-violet-500/35 border border-cyan-300/45 text-cyan-100 flex items-center justify-center shrink-0 shadow-[0_0_18px_-4px_rgba(0,245,255,0.5)]">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base sm:text-xl font-bold neon-title tracking-tight">
                {dayInfo.longFormatted}
              </h2>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold bg-white/10 text-cyan-200 border border-white/20">
                {dayInfo.isoDate}
              </span>
              {selectedDate === todayIst && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/45">
                  <Clock className="h-3 w-3" /> Today (IST)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              2026 Calendar Engine (365 Days) • {monthMeta.fullName} 2026 has {monthMeta.daysCount} Days
            </p>
          </div>
        </div>

        {/* One-Tap Quick Date Jump Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectDate(getAdjacentDay2026(selectedDate, -1))}
            disabled={selectedDate === '2026-01-01'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-white/18 bg-white/8 text-slate-200 hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev Day
          </button>

          <button
            type="button"
            onClick={() => onSelectDate(yesterdayIst)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
              selectedDate === yesterdayIst
                ? 'bg-violet-500/35 text-violet-100 border-violet-300/60 shadow-[0_0_14px_-3px_rgba(184,77,255,0.6)]'
                : 'bg-white/8 text-slate-200 border-white/18 hover:bg-white/15'
            }`}
          >
            Yesterday
          </button>

          <button
            type="button"
            onClick={() => onSelectDate(todayIst)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              selectedDate === todayIst
                ? 'bg-emerald-500/35 text-emerald-100 border-emerald-300/60 shadow-[0_0_14px_-3px_rgba(0,255,157,0.6)]'
                : 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35 hover:bg-emerald-500/25'
            }`}
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => onSelectDate(getAdjacentDay2026(selectedDate, 1))}
            disabled={selectedDate === '2026-12-31'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-white/18 bg-white/8 text-slate-200 hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Next Day
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          {onDownloadPdf && (
            <button
              type="button"
              onClick={() => onDownloadPdf(selectedDate)}
              title={`Download Daily Report PDF for ${dayInfo.readableDate}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-amber-500/80 to-rose-500/80 text-white border border-amber-300/50 hover:brightness-110 shadow-[0_0_14px_-4px_rgba(255,215,0,0.5)] cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" />
              Download PDF
            </button>
          )}
        </div>
      </div>

      {/* Month Tabs (Jan to Dec 2026) with exact day counts */}
      <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
        {MONTHS_2026.map((m) => {
          const isActive = m.index === monthMeta.index;
          const hasLogsInMonth = Array.from(loggedDates).some((d) => d.startsWith(m.key));
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => handleSelectMonth(m.index)}
              className={`relative flex flex-col items-center justify-center py-1.5 px-1 rounded-xl border text-center transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-br from-cyan-500/35 to-violet-500/35 text-white border-cyan-300/65 shadow-[0_0_16px_-4px_rgba(0,245,255,0.65)]'
                  : 'bg-white/6 text-slate-200 border-white/14 hover:bg-white/12'
              }`}
            >
              <span className="text-xs font-bold leading-tight">{m.shortName}</span>
              <span
                className={`text-[10px] leading-tight tabular-nums ${
                  isActive ? 'text-cyan-200' : 'text-slate-400'
                }`}
              >
                {m.daysCount}d
              </span>
              {hasLogsInMonth && !isActive && (
                <span className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${dotColorClass}`} />
              )}
            </button>
          );
        })}
      </div>

      {/* Full Clickable Day Strip (1 to 28/30/31) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-cyan-200/90">
            {monthMeta.shortName} 2026 ({monthMeta.daysCount} Days)
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
            <span className={`h-2 w-2 rounded-full ${dotColorClass}`} />
            {accentLabel} on date
          </span>
        </div>

        <div className="date-strip-scroll flex items-center gap-1.5 overflow-x-auto pb-1.5">
          {monthDays.map((d) => {
            const isSelected = d.isoDate === selectedDate;
            const isToday = d.isoDate === todayIst;
            const hasLogged = loggedDates.has(d.isoDate);
            const isSunday = d.weekdayIndex === 0;

            return (
              <button
                key={d.isoDate}
                ref={isSelected ? activeDayRef : undefined}
                type="button"
                onClick={() => onSelectDate(d.isoDate)}
                className={`shrink-0 w-12 py-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-b from-cyan-500/45 to-violet-500/40 text-white border-cyan-300 shadow-[0_0_16px_-3px_rgba(0,245,255,0.75)] ring-1 ring-cyan-300/60'
                    : isToday
                    ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/55 hover:bg-emerald-500/30'
                    : isSunday
                    ? 'bg-rose-500/12 text-slate-200 border-rose-400/25 hover:bg-white/12'
                    : 'bg-white/6 text-slate-200 border-white/14 hover:bg-white/14'
                }`}
              >
                <span
                  className={`text-[10px] font-semibold uppercase ${
                    isSelected
                      ? 'text-cyan-100'
                      : isSunday
                      ? 'text-rose-300'
                      : 'text-slate-400'
                  }`}
                >
                  {d.shortWeekday}
                </span>
                <span className="text-sm font-bold tabular-nums leading-none">{d.day}</span>
                <span
                  className={`h-1.5 w-1.5 rounded-full mt-0.5 ${
                    hasLogged
                      ? isSelected
                        ? 'bg-emerald-300 shadow-[0_0_6px_#00ff9d]'
                        : dotColorClass
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { StaffProfile } from '../types';
import { ensureNeonReadableHex, hexToSoftBg } from '../utils/colors';
import { formatEmployeeDisplayName, getInitials } from '../utils/format';

interface EmployeeBadgeProps {
  fullName: string;
  nickname: string;
  colorHex: string;
  staffProfile?: StaffProfile | null;
  staffId?: number | null;
  phone?: string;
  onOpenStaffProfile?: (staffId: number) => void;
  size?: 'sm' | 'md';
  extraTag?: React.ReactNode;
}

export const EmployeeBadge: React.FC<EmployeeBadgeProps> = ({
  fullName,
  nickname,
  colorHex,
  staffProfile,
  staffId,
  phone,
  onOpenStaffProfile,
  size = 'md',
  extraTag,
}) => {
  const effectiveId = staffProfile?.id ?? staffId ?? null;
  const facePhoto = staffProfile?.facePhoto || '';
  const displayName = formatEmployeeDisplayName(fullName, nickname);
  const avatarSize = size === 'sm' ? 'h-9 w-9 text-xs' : 'h-11 w-11 text-sm';
  const brightHex = ensureNeonReadableHex(colorHex);

  const handleProfileClick = (e: React.MouseEvent) => {
    if (effectiveId !== null && onOpenStaffProfile) {
      e.stopPropagation();
      onOpenStaffProfile(effectiveId);
    }
  };

  return (
    <div className="flex items-center gap-3 min-w-0">
      {facePhoto ? (
        <button
          type="button"
          onClick={handleProfileClick}
          disabled={!effectiveId || !onOpenStaffProfile}
          title={effectiveId ? `Open HR Profile for ID #${effectiveId}` : displayName}
          className={`relative shrink-0 rounded-full overflow-hidden border-2 bg-slate-900 transition-transform ${
            effectiveId && onOpenStaffProfile ? 'hover:scale-105 cursor-pointer' : 'cursor-default'
          } ${avatarSize}`}
          style={{
            borderColor: brightHex,
            boxShadow: `0 0 14px -3px ${hexToSoftBg(brightHex, 0.55)}`,
          }}
        >
          <img
            src={facePhoto}
            alt={displayName}
            className="h-full w-full object-cover"
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleProfileClick}
          disabled={!effectiveId || !onOpenStaffProfile}
          title={effectiveId ? `Open HR Profile for ID #${effectiveId}` : displayName}
          className={`shrink-0 rounded-full flex items-center justify-center font-bold border-2 transition-transform ${
            effectiveId && onOpenStaffProfile ? 'hover:scale-105 cursor-pointer' : 'cursor-default'
          } ${avatarSize}`}
          style={{
            backgroundColor: hexToSoftBg(brightHex, 0.18),
            borderColor: brightHex,
            color: brightHex,
            boxShadow: `0 0 14px -4px ${hexToSoftBg(brightHex, 0.5)}`,
          }}
        >
          {getInitials(fullName, nickname)}
        </button>
      )}

      <div className="min-w-0 flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {effectiveId !== null && (
            <button
              type="button"
              onClick={handleProfileClick}
              disabled={!onOpenStaffProfile}
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold tracking-wide bg-white/12 border border-white/25 neon-cyan font-display ${
                onOpenStaffProfile ? 'hover:bg-white/20 cursor-pointer' : ''
              }`}
              title={`View Staff ID #${effectiveId} HR Profile`}
            >
              ID #{effectiveId}
            </button>
          )}
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs sm:text-sm font-semibold truncate max-w-[240px] sm:max-w-[300px] border backdrop-blur-md"
            style={{
              backgroundColor: hexToSoftBg(brightHex, 0.16),
              borderColor: hexToSoftBg(brightHex, 0.45),
              color: brightHex,
              textShadow: `0 0 10px ${hexToSoftBg(brightHex, 0.45)}`,
            }}
            title={displayName}
          >
            <span
              className="h-2 w-2 rounded-full mr-1.5 shrink-0"
              style={{
                backgroundColor: brightHex,
                boxShadow: `0 0 8px ${brightHex}`,
              }}
            />
            <span className="truncate">{displayName}</span>
          </span>
          {extraTag}
        </div>
        {phone && (
          <a
            href={`tel:${phone}`}
            onClick={(e) => e.stopPropagation()}
            className="text-xs text-slate-300 hover:text-cyan-200 font-medium tabular-nums w-fit"
          >
            📞 {phone}
          </a>
        )}
      </div>
    </div>
  );
};

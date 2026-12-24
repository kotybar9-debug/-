import {
  AirVent,
  Grid2x2,
  Hammer,
  Lamp,
  Layers,
  PaintRoller,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ServiceId, StoreCategoryId } from '../../siyanati/types.ts';

export const SERVICE_ICONS: Record<ServiceId, LucideIcon> = {
  plumbing: Wrench,
  painting: PaintRoller,
  ac: AirVent,
  electrical: Zap,
  tiles: Grid2x2,
  carpentry: Hammer,
};

export const STORE_CATEGORY_ICONS: Record<StoreCategoryId, LucideIcon> = {
  electrical_lighting: Lamp,
  ceramics_porcelain: Layers,
  paints_decor: PaintRoller,
  wood_hardware: Hammer,
};

export function TechAvatar({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm'
      ? 'h-9 w-9 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-base'
        : 'h-11 w-11 text-sm';
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('');

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${dims} rounded-full object-cover bg-[#F5E6E8] shrink-0 ring-1 ring-[#EFE3E6]`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${dims} rounded-full bg-gradient-to-br from-[#800020] to-[#4A0714] text-white font-display font-bold flex items-center justify-center shrink-0`}
    >
      {initials || 'ف'}
    </div>
  );
}

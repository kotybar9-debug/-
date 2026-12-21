import { useState } from 'react';
import { Wrench, Zap, Wind } from 'lucide-react';
import type { CategorySlug } from '../lib/types.ts';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl',
};

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('');

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover object-top shrink-0 bg-slate-200 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${SIZE_CLASSES[size]} rounded-full shrink-0 bg-gradient-to-br from-[#142B45] to-[#1769AA] text-white font-display font-bold flex items-center justify-center ${className}`}
    >
      {initials || 'ص'}
    </div>
  );
}

interface ServiceImageProps {
  src: string;
  alt: string;
  category: CategorySlug;
  className?: string;
}

export function ServiceImage({ src, alt, category, className = '' }: ServiceImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    const Icon = category === 'plumbing' ? Wrench : category === 'electrical' ? Zap : Wind;
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#142B45] via-[#1769AA] to-[#19A7A1] text-white ${className}`}
      >
        <Icon className="h-10 w-10 opacity-90" strokeWidth={1.6} />
        <span className="font-display text-sm font-semibold">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

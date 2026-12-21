import React, { useState } from 'react';
import {
  Shield,
  Skull,
  Users,
  Sparkles,
  Film,
  Clapperboard,
  Building2,
} from 'lucide-react';
import type { EntityLabel } from '../lib/types';

interface EntityAvatarProps {
  name: string;
  label: EntityLabel;
  image?: string;
  isDeadpool?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const EntityAvatar: React.FC<EntityAvatarProps> = ({
  name,
  label,
  image,
  isDeadpool = false,
  className = '',
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-12 w-12' : 'h-6 w-6';
  const textSize = size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-3xl' : 'text-sm';

  const isObjectLabel =
    label === 'Weapon' || label === 'InfinityStone' || label === 'Relic';

  const palette = isDeadpool
    ? 'from-red-950 via-red-900/60 to-black text-red-300 border-red-500/50'
    : label === 'Villain'
      ? 'from-rose-950 via-slate-900 to-black text-rose-300 border-rose-500/40'
      : isObjectLabel
        ? 'from-amber-950 via-slate-900 to-black text-amber-300 border-amber-400/45'
        : label === 'Organization'
          ? 'from-cyan-950 via-slate-900 to-black text-cyan-300 border-cyan-400/40'
          : 'from-sky-950 via-slate-900 to-black text-sky-200 border-sky-400/45';

  const renderIcon = () => {
    switch (label) {
      case 'Hero':
        return <Shield className={`${iconSize} opacity-45`} />;
      case 'Villain':
        return <Skull className={`${iconSize} opacity-45`} />;
      case 'Ally':
        return <Users className={`${iconSize} opacity-45`} />;
      case 'Organization':
        return <Building2 className={`${iconSize} opacity-45`} />;
      case 'Weapon':
      case 'InfinityStone':
      case 'Relic':
        return <Sparkles className={`${iconSize} opacity-45`} />;
      case 'Film':
        return <Film className={`${iconSize} opacity-50`} />;
      case 'Director':
        return <Clapperboard className={`${iconSize} opacity-50`} />;
      default:
        return <Building2 className={`${iconSize} opacity-45`} />;
    }
  };

  if (image && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-950 ${className}`}>
        <img
          src={image}
          alt={name}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
          loading="lazy"
        />
        <div
          className={`pointer-events-none absolute inset-0 ${
            isDeadpool
              ? 'bg-gradient-to-t from-red-950/60 via-transparent to-transparent'
              : 'bg-gradient-to-t from-slate-950/55 via-transparent to-sky-500/10'
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${palette} ${className}`}
    >
      {/* Subtle tactical reticle lines */}
      <div className="pointer-events-none absolute inset-2 rounded-full border border-current opacity-15" />
      {renderIcon()}
      <span className={`font-display font-bold tracking-widest mt-0.5 ${textSize}`}>
        {initials}
      </span>
    </div>
  );
};

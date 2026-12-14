import React from 'react';
import { Utensils } from 'lucide-react';
import { characterSvg, clothingSvg, iconSvg, petSvg, withBlink } from '@/lib/companion/art';
import type { Mood, Outfit } from '@/lib/companionApi';
import './companion.css';

/** A short one-off reaction. Bump `n` to play it again. */
export type Reaction = { kind: 'eat' | 'cheer'; n: number } | null;

// The markup comes from our own static art file (no user input reaches it), so it is safe to inject.
function Svg({ markup, label, className }: { markup: string; label: string; className?: string }) {
  return <div role="img" aria-label={label} className={className} dangerouslySetInnerHTML={{ __html: markup }} />;
}

function Heart() {
  return (
    <svg className="cmp-heart" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 5 6.2 5c1.9 0 3.4 1 4.3 2.4h3C14.4 6 15.9 5 17.8 5 21 5 23.1 8.3 21.6 11.8 19.5 16.4 12 21 12 21z" />
    </svg>
  );
}

/** Wraps the art with the idle motion for its mood, and plays a reaction when asked. */
function Alive({ kind, mood, reaction, children }: { kind: 'char' | 'pet'; mood: Mood; reaction?: Reaction; children: React.ReactNode }) {
  return (
    <div className="relative">
      <span className="cmp-ground" aria-hidden="true" />
      <div
        key={reaction?.n ?? 0}
        className={`cmp-fig cmp-fig--${kind} cmp-fig--hover cmp-mood-${mood} ${reaction ? `cmp-r-${reaction.kind}` : ''}`}
      >
        {children}
      </div>
      {mood === 'hungry' && !reaction && (
        <span className="cmp-want" aria-hidden="true">
          <Utensils />
        </span>
      )}
      {reaction && (
        <span key={`h${reaction.n}`} aria-hidden="true">
          <Heart />
          <Heart />
          <Heart />
        </span>
      )}
    </div>
  );
}

/** The learner's character, dressed, with the face that matches its mood. Fills the width it is given. */
export function CharacterFigure({ preset, outfit, mood, name, className = 'w-full', animated = false, reaction = null }: { preset: string; outfit: Outfit; mood: Mood; name: string; className?: string; animated?: boolean; reaction?: Reaction }) {
  const art = <Svg markup={animated ? withBlink(characterSvg(preset, outfit, mood)) : characterSvg(preset, outfit, mood)} label={`Nhân vật ${name}`} className={animated ? undefined : className} />;
  if (!animated) return art;
  return (
    <div className={className}>
      <Alive kind="char" mood={mood} reaction={reaction}>{art}</Alive>
    </div>
  );
}

export function PetFigure({ kind, mood, name, className = 'w-full', animated = false, reaction = null }: { kind: string; mood: Mood; name: string; className?: string; animated?: boolean; reaction?: Reaction }) {
  const art = <Svg markup={animated ? withBlink(petSvg(kind, mood)) : petSvg(kind, mood)} label={`Thú cưng ${name}`} className={animated ? undefined : className} />;
  if (!animated) return art;
  return (
    <div className={className}>
      <Alive kind="pet" mood={mood} reaction={reaction}>{art}</Alive>
    </div>
  );
}

/** A piece of clothing drawn on its own, cropped for a tile. */
export function ClothingIcon({ id, name, className = 'w-full' }: { id: string; name: string; className?: string }) {
  return <Svg markup={clothingSvg(id)} label={name} className={className} />;
}

/** Food or the star. */
export function ItemIcon({ id, name, className = 'h-8 w-8' }: { id: string; name: string; className?: string }) {
  return <Svg markup={iconSvg(id)} label={name} className={className} />;
}

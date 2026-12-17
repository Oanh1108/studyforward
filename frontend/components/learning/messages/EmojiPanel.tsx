"use client";

import { useEffect, useRef, useState } from 'react';
import { EMOJI_GROUPS, STICKERS, stickerText, type Sticker } from '@/lib/stickers';
import { focusRing } from '../dictation/PracticeParts';

/** A sticker, drawn large with no bubble round it. */
export function StickerArt({ sticker }: { sticker: Sticker }) {
  if (sticker.src) return <img src={sticker.src} alt={`Nhãn dán: ${sticker.label}`} width={144} height={144} loading="lazy" draggable={false} className="block h-36 w-auto max-w-[min(14rem,100%)] select-none object-contain" />;
  return <span role="img" aria-label={`Nhãn dán: ${sticker.label}`} className="block select-none text-6xl leading-none">{sticker.glyph}</span>;
}

/** Emoji to put into the text, and stickers to send at once. Opens above the box it belongs to. */
export function EmojiPanel({ onEmoji, onSticker, onClose }: { onEmoji: (emoji: string) => void; onSticker: (text: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'emoji' | 'sticker'>('emoji');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const away = (e: PointerEvent) => {
      const target = e.target as Node;
      // the button that opens the panel toggles it itself
      if (!box.current?.contains(target) && !(target as Element).closest?.('[data-emoji-toggle]')) onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [onClose]);

  const tabButton = (value: 'emoji' | 'sticker', label: string) => (
    <button type="button" onClick={() => setTab(value)} aria-pressed={tab === value} className={`min-h-9 flex-1 cursor-pointer rounded-full px-3 text-sm font-bold ${tab === value ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'} ${focusRing}`}>{label}</button>
  );

  return (
    <div ref={box} role="dialog" aria-label="Chọn emoji hoặc nhãn dán" className="absolute bottom-full left-3 z-20 mb-2 w-[min(22rem,calc(100%-1.5rem))] rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2 shadow-xl">
      <div className="mb-2 flex gap-1 rounded-full border border-[var(--border)] p-0.5">
        {tabButton('emoji', 'Emoji')}
        {tabButton('sticker', 'Nhãn dán')}
      </div>
      <div className="max-h-72 overflow-y-auto pr-1">
        {tab === 'emoji' ? (
          EMOJI_GROUPS.map((group) => (
            <section key={group.name} aria-label={group.name}>
              <h3 className="px-1 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{group.name}</h3>
              <div className="grid grid-cols-8 gap-0.5">
                {group.emoji.map((e) => (
                  <button key={e} type="button" onClick={() => onEmoji(e)} aria-label={e} className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-xl hover:bg-[var(--bg-subtle)] ${focusRing}`}>{e}</button>
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            {STICKERS.map((s) => (
              <button key={s.id} type="button" onClick={() => onSticker(stickerText(s.id))} aria-label={`Gửi nhãn dán ${s.label}`} title={s.label} className={`flex cursor-pointer items-center justify-center rounded-xl p-1.5 hover:bg-[var(--bg-subtle)] ${focusRing}`}>
                <img src={s.src} alt="" width={96} height={96} loading="lazy" draggable={false} className="h-20 w-full object-contain" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

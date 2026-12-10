"use client";

import React from 'react';
import { Users } from 'lucide-react';
import type { CabinPassenger } from '@/lib/focusApi';

const BUSINESS_ROWS = [1, 2];
const BUSINESS_COLS_LEFT = ['A', 'B'] as const;
const BUSINESS_COLS_RIGHT = ['C', 'D'] as const;

const ECONOMY_ROWS = [3, 4, 5, 6];
const ECONOMY_COLS_LEFT = ['A', 'B', 'C'] as const;
const ECONOMY_COLS_RIGHT = ['D', 'E', 'F'] as const;

export function seatCodeOf(seatLabel: string): string {
  return seatLabel.split('•')[0].trim().toUpperCase();
}

export function formatSeatLabel(code: string): string {
  const row = parseInt(code, 10);
  const col = code.slice(-1).toUpperCase();
  if (row <= 2) return `${code} • Thương gia`;
  if (col === 'A' || col === 'F') return `${code} • Cửa sổ`;
  if (col === 'C' || col === 'D') return `${code} • Lối đi`;
  return `${code} • Phổ thông`;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface SeatMapPickerProps {
  selectedSeat: string;
  passengers: CabinPassenger[];
  onSelect?: (seatLabel: string) => void;
  /** 'pick' for ticket booking, 'live' for viewing fellow passengers in-flight */
  mode?: 'pick' | 'live';
  dark?: boolean;
}

export function SeatMapPicker({
  selectedSeat,
  passengers,
  onSelect,
  mode = 'pick',
  dark = false,
}: SeatMapPickerProps) {
  const myCode = seatCodeOf(selectedSeat);
  const bySeat = new Map<string, CabinPassenger>();
  for (const p of passengers) {
    bySeat.set(seatCodeOf(p.seat), p);
  }

  const renderSeat = (row: number, col: string, isBusiness: boolean) => {
    const code = `${String(row).padStart(2, '0')}${col}`;
    const occupant = bySeat.get(code);
    const isMe = code === myCode || Boolean(occupant?.isMe);
    const takenByOther = Boolean(occupant && !occupant.isMe && code !== myCode);
    const disabled = mode === 'live' || takenByOther;

    const title = isMe
      ? `${formatSeatLabel(code)} (Ghế của bạn)`
      : takenByOther && occupant
        ? `${occupant.name} · Đang học ${occupant.targetMinutes}p${occupant.topic ? ` (${occupant.topic})` : ''}`
        : `${formatSeatLabel(code)} · Trống`;

    return (
      <button
        key={code}
        type="button"
        disabled={disabled}
        title={title}
        onClick={() => !disabled && onSelect?.(formatSeatLabel(code))}
        className={`relative flex flex-col items-center justify-center rounded-xl border text-[10px] font-extrabold transition-all ${
          isBusiness ? 'h-10 w-11' : 'h-9 w-9'
        } ${
          isMe
            ? 'border-amber-400 bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
            : takenByOther
              ? dark
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 cursor-not-allowed'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-not-allowed'
              : dark
                ? 'border-white/15 bg-white/5 text-slate-300 hover:border-[#38bdf8] hover:bg-[#38bdf8]/15 cursor-pointer'
                : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--text-primary)] cursor-pointer'
        }`}
      >
        {takenByOther && occupant ? (
          <>
            <span className="text-[10px] font-black leading-none">{initialsOf(occupant.name)}</span>
            <span className="mt-0.5 text-[8px] opacity-75">{code}</span>
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#060c1c]" />
          </>
        ) : (
          <span>{code}</span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-3">
      {/* Legend */}
      <div className={`flex flex-wrap items-center justify-between gap-2 text-[11px] ${dark ? 'text-slate-300' : 'text-[var(--text-secondary)]'}`}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded border ${dark ? 'border-white/20 bg-white/5' : 'border-[var(--border)] bg-[var(--bg-card)]'}`} />
            Trống
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-amber-400" />
            Ghế bạn chọn ({myCode})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-emerald-500/50 bg-emerald-500/25" />
            Người khác đang học
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-bold text-emerald-500">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> {passengers.length} hành khách trên khoang
        </span>
      </div>

      {/* Airplane Fuselage Seat Map */}
      <div
        className={`mx-auto max-w-md rounded-t-[44px] rounded-b-3xl border px-4 py-4 ${
          dark
            ? 'border-white/10 bg-[#0a132a]'
            : 'border-[var(--border)] bg-[var(--bg-subtle)]'
        }`}
      >
        <div className={`mb-3 text-center text-[10px] font-extrabold uppercase tracking-widest ${dark ? 'text-[#38bdf8]' : 'text-[var(--text-muted)]'}`}>
          Buồng lái · Hạng Thương gia (1–2)
        </div>

        <div className="space-y-2">
          {BUSINESS_ROWS.map((r) => (
            <div key={r} className="flex items-center justify-center gap-3">
              <div className="flex gap-1.5">{BUSINESS_COLS_LEFT.map((c) => renderSeat(r, c, true))}</div>
              <span className={`w-6 text-center text-[10px] font-bold ${dark ? 'text-slate-500' : 'text-[var(--text-muted)]'}`}>{r}</span>
              <div className="flex gap-1.5">{BUSINESS_COLS_RIGHT.map((c) => renderSeat(r, c, true))}</div>
            </div>
          ))}
        </div>

        <div className={`my-3 border-t border-dashed pt-2.5 text-center text-[10px] font-extrabold uppercase tracking-widest ${dark ? 'border-white/10 text-slate-400' : 'border-[var(--border)] text-[var(--text-muted)]'}`}>
          Hạng Phổ thông (3–6) · Cửa sổ ở hai bên
        </div>

        <div className="space-y-1.5">
          {ECONOMY_ROWS.map((r) => (
            <div key={r} className="flex items-center justify-center gap-3">
              <div className="flex gap-1">{ECONOMY_COLS_LEFT.map((c) => renderSeat(r, c, false))}</div>
              <span className={`w-5 text-center text-[10px] font-bold ${dark ? 'text-slate-500' : 'text-[var(--text-muted)]'}`}>{r}</span>
              <div className="flex gap-1">{ECONOMY_COLS_RIGHT.map((c) => renderSeat(r, c, false))}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Live co-passengers list */}
      {passengers.length > 0 && (
        <div className="space-y-1.5">
          <div className={`text-[11px] font-bold ${dark ? 'text-slate-300' : 'text-[var(--text-secondary)]'}`}>
            Hành khách đang cùng học trên chuyến bay:
          </div>
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {passengers.map((p) => (
              <span
                key={p.userId}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                  p.isMe
                    ? 'border-amber-400/50 bg-amber-400/15 font-bold text-amber-300'
                    : dark
                      ? 'border-white/10 bg-white/5 text-slate-200'
                      : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)]'
                }`}
              >
                <span className="font-extrabold text-emerald-400">{seatCodeOf(p.seat)}</span>
                <span className="truncate max-w-28">{p.isMe ? 'Bạn' : p.name}</span>
                {p.topic && <span className="truncate max-w-28 opacity-75">· {p.topic}</span>}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

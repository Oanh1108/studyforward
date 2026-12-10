"use client";

import React, { useId } from 'react';
import { candleLeft, cupLevel, type FocusMode } from '@/lib/focus/modes';

/*
 * The pictures of the focus places. They were drawn as a static mock first (Antigravity), then made to follow the
 * session: the moon crosses the window, the cup fills, the candle burns down. Ids are unique per picture so two of
 * them on one page never clip each other.
 */

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

export function TrainArt({ progress, paused }: { progress: number; paused: boolean }) {
  const id = useId();
  const p = clamp01(progress);
  const moonX = 700 - 560 * p;
  return (
    <svg viewBox="0 0 800 300" role="img" aria-label="Cửa sổ tàu hỏa với núi, đồng lúa và cột điện trôi lùi, trên bàn có cuốn vở và ly trà" data-focus-paused={paused}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#131e38" />
          <stop offset="62%" stopColor="#37324b" />
          <stop offset="100%" stopColor="#c97d4b" />
        </linearGradient>
        <clipPath id={`${id}-win`}>
          <rect x="30" y="16" width="740" height="192" rx="22" />
        </clipPath>
      </defs>
      <rect width="800" height="300" fill="#231c1a" />
      <g clipPath={`url(#${id}-win)`}>
        <rect x="30" y="16" width="740" height="192" fill={`url(#${id}-sky)`} />
        <circle cx={moonX} cy="76" r="24" fill="#f7c57c" opacity="0.85" />
        <g className="fs-anim fs-far">
          <path d="M0 165 L110 88 L230 155 L370 72 L520 150 L660 84 L800 165 L910 88 L1030 155 L1170 72 L1320 150 L1460 84 L1600 165 V215 H0 Z" fill="#272c44" />
        </g>
        <g className="fs-anim fs-mid">
          <rect x="0" y="152" width="1600" height="60" fill="#5e5232" />
          <path d="M0 172 Q200 160 400 172 T800 172 T1200 172 T1600 172 V215 H0 Z" fill="#816d3b" />
          <g fill="#2e3b2e">
            <circle cx="140" cy="150" r="14" /><circle cx="158" cy="153" r="11" /><circle cx="520" cy="149" r="16" />
            <circle cx="940" cy="150" r="14" /><circle cx="958" cy="153" r="11" /><circle cx="1320" cy="149" r="16" />
          </g>
        </g>
        <g className="fs-anim fs-near">
          <path d="M0 64 Q100 84 200 64 T400 64 T600 64 T800 64 T1000 64 T1200 64 T1400 64 T1600 64" fill="none" stroke="#1b151a" strokeWidth="2" />
          <g fill="#1c1518">
            <rect x="196" y="42" width="9" height="170" /><rect x="180" y="58" width="40" height="5" />
            <rect x="596" y="42" width="9" height="170" /><rect x="580" y="58" width="40" height="5" />
            <rect x="996" y="42" width="9" height="170" /><rect x="980" y="58" width="40" height="5" />
            <rect x="1396" y="42" width="9" height="170" /><rect x="1380" y="58" width="40" height="5" />
          </g>
        </g>
      </g>
      <rect x="30" y="16" width="740" height="192" rx="22" fill="none" stroke="#4d3b32" strokeWidth="6" />
      <path d="M0 222 H800 V300 H0 Z" fill="#3a271e" />
      <rect x="0" y="220" width="800" height="8" fill="#593c2d" />
      <g transform="translate(150,234)">
        <rect x="0" y="4" width="210" height="54" rx="6" fill="#211510" />
        <rect x="6" y="0" width="98" height="52" rx="4" fill="#f7ebd8" />
        <rect x="106" y="0" width="98" height="52" rx="4" fill="#efe0c6" />
        <path d="M18 14 H90 M18 24 H84 M18 34 H76 M118 14 H190 M118 24 H182 M118 34 H168" stroke="#9e876e" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="220" y="16" width="76" height="7" rx="3" transform="rotate(-12 220 16)" fill="#eb8c3e" />
      </g>
      <g transform="translate(560,230)">
        <ellipse cx="26" cy="54" rx="34" ry="8" fill="#261812" />
        <path d="M8 14 H44 V43 A14 14 0 0 1 30 56 H22 A14 14 0 0 1 8 43 Z" fill="#efe2cf" />
        <path d="M44 20 H53 A7 7 0 0 1 53 36 H44" fill="none" stroke="#efe2cf" strokeWidth="4" />
        <ellipse cx="26" cy="14" rx="18" ry="4.5" fill="#b4692c" />
        <path className="fs-anim fs-steam" d="M21 6 Q25 -4 21 -12" fill="none" stroke="#f7ebd8" strokeWidth="2" strokeLinecap="round" />
        <path className="fs-anim fs-steam s2" d="M31 7 Q35 -3 31 -11" fill="none" stroke="#f7ebd8" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function CafeArt({ progress, paused }: { progress: number; paused: boolean }) {
  const id = useId();
  const p = clamp01(progress);
  const level = cupLevel(p);
  // the cup holds coffee between y 276 (bottom) and 134 (rim); the surface rises with the level
  const surface = 276 - (276 - 134) * level;
  return (
    <svg viewBox="0 0 560 320" role="img" aria-label={`Quán cà phê ấm cúng có mưa ngoài cửa sổ, ly cà phê đã đầy ${Math.round(p * 100)}%`} data-focus-paused={paused}>
      <defs>
        <clipPath id={`${id}-win`}>
          <rect x="28" y="24" width="236" height="190" rx="18" />
        </clipPath>
        <clipPath id={`${id}-cup`}>
          <path d="M312 134 H448 L436 254 A24 24 0 0 1 412 276 H348 A24 24 0 0 1 324 254 Z" />
        </clipPath>
        <radialGradient id={`${id}-glow`} cx="50%" cy="15%" r="65%">
          <stop offset="0%" stopColor="#f6bd6f" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#1f1715" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="560" height="320" fill="#221916" />
      <rect width="560" height="320" fill={`url(#${id}-glow)`} />
      <g clipPath={`url(#${id}-win)`}>
        <rect x="28" y="24" width="236" height="190" fill="#131e36" />
        <circle cx="92" cy="176" r="18" fill="#eb8c3e" opacity="0.22" />
        <circle cx="195" cy="158" r="24" fill="#f6bd6f" opacity="0.16" />
        <g stroke="#9dc1ff" strokeWidth="2" strokeLinecap="round">
          <line className="fs-anim fs-rain" x1="70" y1="30" x2="62" y2="54" />
          <line className="fs-anim fs-rain d2" x1="120" y1="20" x2="112" y2="48" />
          <line className="fs-anim fs-rain d3" x1="175" y1="36" x2="167" y2="62" />
          <line className="fs-anim fs-rain" x1="225" y1="24" x2="217" y2="50" />
          <line className="fs-anim fs-rain d2" x1="95" y1="70" x2="87" y2="96" />
          <line className="fs-anim fs-rain d3" x1="150" y1="62" x2="142" y2="88" />
          <line className="fs-anim fs-rain" x1="205" y1="74" x2="197" y2="100" />
        </g>
      </g>
      <rect x="28" y="24" width="236" height="190" rx="18" fill="none" stroke="#5a3f30" strokeWidth="6" />
      <line x1="146" y1="24" x2="146" y2="214" stroke="#5a3f30" strokeWidth="4" />
      <line x1="28" y1="126" x2="264" y2="126" stroke="#5a3f30" strokeWidth="4" />
      <rect x="0" y="254" width="560" height="66" fill="#3b261c" />
      <rect x="0" y="252" width="560" height="6" fill="#5b3d2d" />
      <ellipse cx="380" cy="282" rx="88" ry="12" fill="#271913" />
      <path d="M444 156 H468 A24 24 0 0 1 468 214 H440" fill="none" stroke="#e9d8c4" strokeWidth="9" strokeLinecap="round" />
      <g clipPath={`url(#${id}-cup)`}>
        <rect x="305" y="130" width="150" height="150" fill="rgba(255,244,230,0.09)" />
        <rect x="305" y={surface} width="150" height={290 - surface} fill="#6f3b1e" />
        <ellipse cx="380" cy={surface} rx="68" ry="8" fill="#c77a3a" />
      </g>
      <path d="M312 134 H448 L436 254 A24 24 0 0 1 412 276 H348 A24 24 0 0 1 324 254 Z" fill="none" stroke="#e9d8c4" strokeWidth="5" />
      <line x1="290" y1="144" x2="306" y2="144" stroke="#f6bd6f" strokeWidth="2" strokeDasharray="3 3" />
      <text x="284" y="148" textAnchor="end" fill="#f6bd6f" fontSize="11" fontWeight="700">Đầy</text>
      <line x1="290" y1={surface} x2="314" y2={surface} stroke="#fbf2e6" strokeWidth="2" />
      <text x="284" y={surface + 4} textAnchor="end" fill="#fbf2e6" fontSize="12" fontWeight="700">{Math.round(p * 100)}%</text>
      <g fill="none" stroke="#fbf2e6" strokeWidth="3" strokeLinecap="round">
        <path className="fs-anim fs-steam" d="M352 118 Q342 98 354 80" />
        <path className="fs-anim fs-steam s2" d="M380 116 Q392 94 378 72" />
        <path className="fs-anim fs-steam s3" d="M408 118 Q398 98 410 80" />
      </g>
    </svg>
  );
}

export function LibraryArt({ progress, paused }: { progress: number; paused: boolean }) {
  const id = useId();
  const p = clamp01(progress);
  const left = candleLeft(p);
  const bottom = 248;
  const fullHeight = 126;
  const top = bottom - fullHeight * left;
  // the drawing was made with the candle top at y=172: the wick, the drips and the flame move with the top
  const shift = top - 172;
  return (
    <svg viewBox="0 0 560 320" role="img" aria-label={`Thư viện đêm, ngọn nến còn ${Math.round(left * 100)}%`} data-focus-paused={paused}>
      <defs>
        <radialGradient id={`${id}-lamp`} cx="27%" cy="35%" r="55%">
          <stop offset="0%" stopColor="#f6c46d" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#11182b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-candle`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffcf78" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffcf78" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="560" height="320" fill="#121829" />
      <rect x="22" y="24" width="166" height="226" rx="10" fill="#241b17" stroke="#47352b" strokeWidth="3" />
      <line x1="22" y1="98" x2="188" y2="98" stroke="#47352b" strokeWidth="5" />
      <line x1="22" y1="172" x2="188" y2="172" stroke="#47352b" strokeWidth="5" />
      <g>
        <rect x="34" y="42" width="18" height="53" rx="2" fill="#8f4f32" /><rect x="55" y="50" width="14" height="45" rx="2" fill="#c98542" />
        <rect x="72" y="38" width="20" height="57" rx="2" fill="#3a4c6e" /><rect x="96" y="48" width="16" height="47" rx="2" fill="#6b4b3e" />
        <rect x="116" y="44" width="18" height="51" rx="2" fill="#a86739" /><rect x="138" y="52" width="15" height="43" rx="2" fill="#465878" />
        <rect x="36" y="118" width="22" height="51" rx="2" fill="#4d3d35" /><rect x="62" y="110" width="16" height="59" rx="2" fill="#b7723b" />
        <rect x="82" y="122" width="20" height="47" rx="2" fill="#31415e" /><rect x="106" y="114" width="18" height="55" rx="2" fill="#825135" />
      </g>
      <rect x="356" y="26" width="176" height="176" rx="18" fill="#0d152b" stroke="#443832" strokeWidth="5" />
      <circle cx="482" cy="72" r="20" fill="#f7cb7c" />
      <circle cx="491" cy="66" r="17" fill="#0d152b" />
      <g fill="#fbf2e6">
        <circle className="fs-anim fs-star" cx="388" cy="56" r="2.2" /><circle className="fs-anim fs-star t2" cx="426" cy="46" r="1.8" />
        <circle className="fs-anim fs-star" cx="408" cy="96" r="1.6" /><circle className="fs-anim fs-star t2" cx="456" cy="116" r="2" />
        <circle className="fs-anim fs-star" cx="504" cy="128" r="1.7" /><circle className="fs-anim fs-star t2" cx="384" cy="144" r="1.9" />
      </g>
      <rect width="560" height="320" fill={`url(#${id}-lamp)`} />
      <rect x="0" y="250" width="560" height="70" fill="#2c1f19" />
      <rect x="0" y="248" width="560" height="6" fill="#4f3729" />
      <path d="M98 250 H156 L146 238 H108 Z" fill="#8c6438" />
      <path d="M127 238 V152 L162 124" fill="none" stroke="#b98a50" strokeWidth="6" strokeLinecap="round" />
      <polygon points="130,136 206,136 184,104 152,104" fill="#e59a45" />
      <polygon points="130,136 206,136 242,250 96,250" fill="#f6c46d" opacity="0.16" />
      <circle cx="294" cy={top - 14} r="46" fill={`url(#${id}-candle)`} />
      <rect x="274" y="122" width="40" height="126" rx="6" fill="none" stroke="#f6bd6f" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 4" />
      <text x="322" y="128" fill="#d1c2b0" fontSize="11">Bắt đầu</text>
      <text x="322" y={top + 4} fill="#f6bd6f" fontSize="11" fontWeight="700">Còn {Math.round(left * 100)}%</text>
      <rect x="274" y={top} width="40" height={bottom - top} rx="6" fill="#f7ebd8" />
      <g transform={`translate(0 ${shift})`}>
        <path d="M278 176 Q283 192 287 180 Q293 198 299 180 Q306 188 310 176" fill="#e8d4b7" />
        <line x1="294" y1="164" x2="294" y2="173" stroke="#2c1f19" strokeWidth="2.5" />
        <path className="fs-anim fs-flame" d="M294 140 C303 151 302 166 294 166 C286 166 285 151 294 140 Z" fill="#eb8c3e" />
        <path className="fs-anim fs-flame" d="M294 149 C298 155 298 164 294 164 C290 164 290 155 294 149 Z" fill="#fff1c4" />
      </g>
      <rect x="262" y="246" width="64" height="10" rx="5" fill="#9a703e" />
    </svg>
  );
}

/** The small picture on a card of the hub. */
export function ModeThumb({ mode }: { mode: FocusMode }) {
  return (
    <svg className="fs-thumb" viewBox="0 0 68 48" aria-hidden="true">
      {mode === 'flight' && (
        <>
          <rect width="68" height="48" fill="#172442" />
          <circle cx="52" cy="13" r="6" fill="#f6bd6f" opacity=".85" />
          <path d="M12 28 L34 23 L48 16 L51 19 L40 27 L46 33 L41 34 L33 28 L20 31 Z" fill="#fbf2e6" />
          <ellipse cx="20" cy="42" rx="16" ry="5" fill="#2c3e66" />
        </>
      )}
      {mode === 'train' && (
        <>
          <rect width="68" height="48" fill="#1b233a" />
          <polygon points="0,34 18,16 36,34" fill="#323d59" />
          <polygon points="24,34 46,13 68,34" fill="#27314a" />
          <rect y="34" width="68" height="14" fill="#7c5634" />
          <rect x="10" y="25" width="48" height="12" rx="4" fill="#eb8c3e" />
          <rect x="16" y="28" width="10" height="5" rx="1.5" fill="#fbf2e6" />
          <rect x="30" y="28" width="10" height="5" rx="1.5" fill="#fbf2e6" />
          <rect x="44" y="28" width="10" height="5" rx="1.5" fill="#fbf2e6" />
        </>
      )}
      {mode === 'cafe' && (
        <>
          <rect width="68" height="48" fill="#251b18" />
          <path d="M22 19 h20 v15 a8 8 0 0 1 -8 8 h-4 a8 8 0 0 1 -8 -8 z" fill="#4a3126" stroke="#f6bd6f" strokeWidth="2" />
          <path d="M42 22 h5 a4 4 0 0 1 0 9 h-5" fill="none" stroke="#f6bd6f" strokeWidth="2" />
          <path d="M28 15 q2-4 0-7 M35 15 q2-4 0-7" fill="none" stroke="#fbf2e6" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {mode === 'library' && (
        <>
          <rect width="68" height="48" fill="#121a30" />
          <circle cx="52" cy="13" r="6" fill="#f6bd6f" />
          <circle cx="55" cy="11" r="5" fill="#121a30" />
          <rect x="26" y="24" width="12" height="19" rx="2" fill="#fbf2e6" />
          <path d="M32 13 C36 18 35 23 32 23 C29 23 28 18 32 13 Z" fill="#eb8c3e" />
        </>
      )}
    </svg>
  );
}

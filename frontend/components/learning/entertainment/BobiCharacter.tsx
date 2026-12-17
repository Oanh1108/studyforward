"use client";

import React from 'react';
import type { FarmerGender } from './FarmIntroModal';

export type BobiAction = 'idle' | 'walk' | 'water' | 'sickle';

interface BobiCharacterProps {
  character?: FarmerGender;
  x: number;
  y: number;
  facing: 'left' | 'right';
  action: BobiAction;
  walkPhase: number;
  actionPhase: number;
}

/**
 * Nhân vật Bobi sử dụng trực tiếp sprite vẽ tay (/images/bobi-farmer.png),
 * kết hợp bóng đổ mờ, hiệu ứng nhún khi bước, lật hướng trái/phải,
 * thu phóng theo độ cao bậc thang 2.5D và hiệu ứng tưới nước / gặt hái.
 */
export function BobiCharacter({ character = 'sam', x, y, facing, action, walkPhase, actionPhase }: BobiCharacterProps) {
  // Độ cao bậc thang theo tọa độ y% (càng lên đồi trên càng nhỏ nhẹ để tạo chiều sâu 2.5D)
  const depthScale = Math.min(1.16, Math.max(0.74, 0.72 + (y / 100) * 0.44));

  const isWalking = action === 'walk';
  const bounce = isWalking ? Math.abs(Math.sin(walkPhase)) * 5 : Math.sin(actionPhase * 2.2) * 1.2;
  const walkTilt = isWalking ? Math.sin(walkPhase) * 4 : 0;
  const actionTilt =
    action === 'water'
      ? -8 - Math.sin(actionPhase * 6) * 2.5
      : action === 'sickle'
        ? Math.sin(actionPhase * 9) * 9
        : 0;
  const totalTilt = walkTilt + actionTilt;

  // Ảnh gốc Sam hướng sang trái, ảnh gốc Mia hướng sang phải
  const flipX =
    character === 'sam'
      ? facing === 'right'
        ? -1
        : 1
      : facing === 'left'
        ? -1
        : 1;

  return (
    <div
      style={{
        left: `${x}%`,
        top: `${y}%`,
        transform: `translate(-50%, -90%) scale(${depthScale.toFixed(3)})`,
      }}
      className="pointer-events-none absolute z-20 will-change-transform"
    >
      {/* Bóng đổ mờ dưới chân */}
      <div
        style={{
          transform: `translateX(-50%) scale(${(1 - bounce * 0.025).toFixed(3)})`,
        }}
        className="absolute bottom-1 left-1/2 h-3.5 w-14 rounded-full bg-[#2a1d11]/35 blur-[3px]"
      />

      {/* Sprite nhân vật + lật hướng + nhún bước đi */}
      <div
        style={{
          transform: `translateY(${-bounce.toFixed(2)}px) scaleX(${flipX}) rotate(${totalTilt.toFixed(2)}deg)`,
          transformOrigin: '50% 90%',
        }}
        className="relative h-[112px] w-[112px]"
      >
        {character === 'sam' ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/images/bobi-farmer.png"
            alt="Nông dân Sam"
            draggable={false}
            className="h-full w-full select-none object-contain drop-shadow-[0_3px_5px_rgba(45,30,10,0.28)]"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/images/mia-farmer.png"
            alt="Nông dân Mia"
            draggable={false}
            className="h-full w-full select-none object-contain drop-shadow-[0_3px_5px_rgba(45,30,10,0.28)]"
          />
        )}

        {/* Tia nước từ vòi bình tưới khi thao tác tưới */}
        {action === 'water' && (
          <svg
            viewBox="0 0 40 40"
            className={`pointer-events-none absolute top-[58%] h-10 w-10 overflow-visible ${
              character === 'sam' ? '-left-3' : '-right-3 scale-x-[-1]'
            }`}
            aria-hidden="true"
          >
            <g stroke="#7ee0f7" strokeWidth="2" strokeLinecap="round" opacity="0.9">
              <line x1="22" y1="6" x2="8" y2="24" strokeDasharray="3 3" />
              <line x1="24" y1="10" x2="12" y2="30" strokeDasharray="3 3" />
              <line x1="20" y1="4" x2="4" y2="19" strokeDasharray="2.5 3" />
            </g>
            <circle cx="9" cy="28" r="2" fill="#b8f2ff" opacity="0.85" />
            <circle cx="14" cy="33" r="1.6" fill="#b8f2ff" opacity="0.75" />
          </svg>
        )}

        {/* Vệt sáng liềm gặt khi thao tác thu hoạch */}
        {action === 'sickle' && (
          <svg
            viewBox="0 0 48 48"
            className="pointer-events-none absolute -left-2 top-[44%] h-12 w-12 overflow-visible"
            aria-hidden="true"
          >
            <path
              d="M34 10 C18 8, 8 20, 14 34"
              fill="none"
              stroke="#fff3b0"
              strokeWidth="3"
              strokeLinecap="round"
              opacity={0.55 + Math.abs(Math.sin(actionPhase * 9)) * 0.45}
            />
          </svg>
        )}
      </div>
    </div>
  );
}

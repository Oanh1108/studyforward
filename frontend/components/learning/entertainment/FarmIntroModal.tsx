"use client";

import React, { useRef, useState } from 'react';
import { Camera, Dices, Sprout } from 'lucide-react';

export type FarmerGender = 'sam' | 'mia';

export interface FarmProfile {
  character: FarmerGender;
  playerName: string;
  farmName: string;
  avatarUrl?: string;
}

const BOY_NAMES = ['Sam', 'Bobi', 'Leo', 'Tôm', 'Mít', 'Khang'];
const GIRL_NAMES = ['Mia', 'Na', 'Bông', 'Mây', 'Linh', 'Hân'];

const FARM_NAMES = [
  'Thung Lũng Xanh',
  'Đồi Nắng Mới',
  'Vườn Mây Trắng',
  'Suối Nguồn Yên Bình',
  'Cánh Đồng Vàng',
  'Nông Trại Hạt Giống',
];

/** Minh họa cô gái Mia đồng bộ phong cách với chàng trai Sam (bobi-farmer.png). */
export function MiaIllustration({ className = 'h-full w-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 140" className={`${className} overflow-visible drop-shadow-sm`} aria-hidden="true">
      <defs>
        <pattern id="miaPlaid" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#d9a86c" />
          <path d="M0 3 H6 M3 0 V6" stroke="#9e6334" strokeWidth="1.2" opacity="0.65" />
        </pattern>
      </defs>

      {/* Balo sau lưng */}
      <rect x="33" y="58" width="16" height="24" rx="6" fill="#9c6644" stroke="#4a2e16" strokeWidth="1.8" />

      {/* Hai bím tóc nâu buộc nơ cam */}
      <g>
        <ellipse cx="42" cy="52" rx="4.5" ry="9" transform="rotate(14 42 52)" fill="#6f4518" stroke="#3b2310" strokeWidth="1.4" />
        <ellipse cx="78" cy="52" rx="4.5" ry="9" transform="rotate(-14 78 52)" fill="#6f4518" stroke="#3b2310" strokeWidth="1.4" />
        <circle cx="40" cy="59" r="2.6" fill="#f77f00" />
        <circle cx="80" cy="59" r="2.6" fill="#f77f00" />
      </g>

      {/* Chân & ủng nâu */}
      <rect x="47" y="96" width="10" height="22" rx="3" fill="#3d6a9c" stroke="#233d5c" strokeWidth="1.6" />
      <rect x="63" y="96" width="10" height="22" rx="3" fill="#4d7eb5" stroke="#233d5c" strokeWidth="1.6" />
      <rect x="46" y="116" width="13" height="10" rx="3" fill="#7f4f24" stroke="#3b2310" strokeWidth="1.6" />
      <rect x="62" y="116" width="13" height="10" rx="3" fill="#8d5b34" stroke="#3b2310" strokeWidth="1.6" />

      {/* Tay trái vẫy chào */}
      <g transform="translate(36, 66) rotate(32)">
        <rect x="-4" y="-18" width="8" height="20" rx="4" fill="url(#miaPlaid)" stroke="#4a2e16" strokeWidth="1.5" />
        <circle cx="0" cy="-20" r="4.5" fill="#7f4f24" stroke="#3b2310" strokeWidth="1.3" />
      </g>

      {/* Thân áo caro & quần yếm xanh có miếng vá */}
      <rect x="44" y="60" width="32" height="24" rx="7" fill="url(#miaPlaid)" stroke="#4a2e16" strokeWidth="1.6" />
      <path d="M45 72 H75 L76 98 H44 Z" fill="#4d7eb5" stroke="#233d5c" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="48" y="61" width="5" height="13" fill="#4d7eb5" stroke="#233d5c" strokeWidth="1.2" />
      <rect x="67" y="61" width="5" height="13" fill="#4d7eb5" stroke="#233d5c" strokeWidth="1.2" />
      <circle cx="50.5" cy="73" r="1.7" fill="#ffd166" />
      <circle cx="69.5" cy="73" r="1.7" fill="#ffd166" />
      <rect x="54" y="77" width="12" height="8" rx="2" fill="#3d6a9c" stroke="#233d5c" strokeWidth="1.1" />
      <rect x="48" y="87" width="7" height="6" rx="1" fill="#c89d60" stroke="#4a2e16" strokeWidth="1" />

      {/* Khăn quàng cổ cam */}
      <path d="M45 60 Q60 68 75 60 Q68 70 60 69 Q52 70 45 60 Z" fill="#f77f00" stroke="#7c3600" strokeWidth="1.4" />

      {/* Tay phải cầm bình tưới kim loại */}
      <g transform="translate(79, 64) rotate(-14)">
        <rect x="-4" y="0" width="8" height="20" rx="4" fill="url(#miaPlaid)" stroke="#4a2e16" strokeWidth="1.5" />
        <circle cx="0" cy="21" r="4.2" fill="#7f4f24" stroke="#3b2310" strokeWidth="1.3" />
        <g transform="translate(2, 20)">
          <path d="M-2 -4 C-6 -4, -6 6, 0 6" fill="none" stroke="#6c757d" strokeWidth="2" />
          <rect x="0" y="-2" width="15" height="13" rx="3" fill="#adb5bd" stroke="#495057" strokeWidth="1.4" />
          <path d="M15 6 L24 -1 L26 2 L16 9 Z" fill="#ced4da" stroke="#495057" strokeWidth="1.2" />
        </g>
      </g>

      {/* Khuôn mặt & tóc mái */}
      <circle cx="60" cy="43" r="16" fill="#ffd7ba" stroke="#5c3c24" strokeWidth="1.6" />
      <path d="M44 40 C45 27, 75 27, 76 40 C70 34, 64 35, 60 38 C55 35, 49 35, 44 40 Z" fill="#6f4518" stroke="#3b2310" strokeWidth="1.4" />
      <circle cx="54" cy="44" r="2.1" fill="#2b1d12" />
      <circle cx="66" cy="44" r="2.1" fill="#2b1d12" />
      <ellipse cx="50" cy="48" rx="3" ry="1.6" fill="#f28482" opacity="0.55" />
      <ellipse cx="70" cy="48" rx="3" ry="1.6" fill="#f28482" opacity="0.55" />
      <path d="M56 50 Q60 54 64 50" fill="none" stroke="#5c3c24" strokeWidth="1.5" strokeLinecap="round" />

      {/* Mũ rơm gắn lá xanh */}
      <g transform="translate(60, 29)">
        <ellipse cx="0" cy="4" rx="25" ry="7" fill="#e9c46a" stroke="#6f4518" strokeWidth="1.6" />
        <path d="M-14 3 C-13 -12, 13 -12, 14 3 Z" fill="#f4d35e" stroke="#6f4518" strokeWidth="1.6" />
        <path d="M-14 1.5 Q0 5 14 1.5" fill="none" stroke="#9e5a2b" strokeWidth="3" />
        <path d="M11 0 C18 -6, 25 -2, 20 4 C16 5, 12 3, 11 0 Z" fill="#52b788" stroke="#1b4332" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

interface FarmIntroModalProps {
  initialProfile: FarmProfile;
  onStart: (profile: FarmProfile) => void;
}

export function FarmIntroModal({ initialProfile, onStart }: FarmIntroModalProps) {
  const [character, setCharacter] = useState<FarmerGender>(initialProfile.character);
  const [playerName, setPlayerName] = useState(initialProfile.playerName);
  const [farmName, setFarmName] = useState(initialProfile.farmName);
  const [customAvatar, setCustomAvatar] = useState<string | undefined>(initialProfile.avatarUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectCharacter = (next: FarmerGender) => {
    setCharacter(next);
    const trimmed = playerName.trim();
    if (!trimmed || BOY_NAMES.includes(trimmed) || GIRL_NAMES.includes(trimmed)) {
      setPlayerName(next === 'sam' ? 'Sam' : 'Mia');
    }
  };

  const randomizePlayerName = () => {
    const pool = character === 'sam' ? BOY_NAMES : GIRL_NAMES;
    const others = pool.filter((n) => n !== playerName);
    const picked = others[Math.floor(Math.random() * others.length)] ?? pool[0];
    setPlayerName(picked);
  };

  const randomizeFarm = () => {
    const others = FARM_NAMES.filter((n) => n !== farmName);
    const picked = others[Math.floor(Math.random() * others.length)] ?? FARM_NAMES[0];
    setFarmName(picked);
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCustomAvatar(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart({
      character,
      playerName: playerName.trim() || (character === 'sam' ? 'Sam' : 'Mia'),
      farmName: farmName.trim() || 'Thung Lũng Xanh',
      avatarUrl: customAvatar,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#5c7a3d] p-3 sm:p-6">
      {/* Nền ảnh nông trại khởi đầu làm mờ nhẹ */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/farm-starter-bg.jpg"
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full scale-105 object-cover blur-[3px] brightness-95"
      />
      <div className="pointer-events-none fixed inset-0 bg-amber-950/15" />

      {/* Hộp thoại gỗ & giấy da */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 my-auto w-full max-w-[660px] rounded-[28px] border-[5px] border-[#7c4d2b] bg-[#f7edd8] px-4 pb-6 pt-8 text-[#4a2e16] shadow-[0_20px_50px_rgba(35,20,8,0.45)] sm:px-7"
      >
        {/* Bảng gỗ tiêu đề phía trên */}
        <div className="absolute -top-6 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-2xl border-[3px] border-[#5c361a] bg-gradient-to-b from-[#a4683a] to-[#7f4b24] px-5 py-2 shadow-lg">
          <Sprout className="h-5 w-5 text-emerald-300" aria-hidden />
          <h1 className="text-base font-black tracking-wide text-[#fff7e2] drop-shadow sm:text-xl">
            CHÀO MỪNG ĐẾN VỚI NÔNG TRẠI!
          </h1>
          <Sprout className="h-5 w-5 text-emerald-300" aria-hidden />
        </div>

        <p className="mt-1 text-center text-xs font-extrabold tracking-wide text-[#5c3c24] sm:text-sm">
          HÃY CHỌN NHÂN VẬT &amp; ĐẶT TÊN NÔNG TRẠI CỦA BẠN
        </p>

        {/* 2 Thẻ chọn nhân vật */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-5">
          {/* Thẻ Chàng trai (Sam) */}
          <button
            type="button"
            onClick={() => selectCharacter('sam')}
            aria-pressed={character === 'sam'}
            className={`group relative flex cursor-pointer flex-col items-center rounded-2xl border-[3px] p-3 transition-all ${
              character === 'sam'
                ? 'border-[#d49a2a] bg-gradient-to-b from-[#fff5cf] to-[#fae19c] shadow-[0_0_24px_rgba(245,180,50,0.5)]'
                : 'border-[#9c6644] bg-[#efe1c6]/85 hover:border-[#b88b58] hover:bg-[#f7edd8]'
            }`}
          >
            <span className="-mt-6 rounded-full border-2 border-[#6f4518] bg-[#9c6644] px-4 py-0.5 text-xs font-black text-[#fff7e2] shadow">
              CHÀNG TRAI
            </span>
            <div className="my-2 h-36 w-36 sm:h-44 sm:w-44">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/bobi-farmer.png"
                alt="Chàng trai Sam"
                draggable={false}
                className="h-full w-full object-contain drop-shadow-md transition-transform group-hover:scale-105"
              />
            </div>
            <span className="rounded-xl border-2 border-[#6f4518] bg-[#b07443] px-6 py-0.5 text-sm font-black text-[#fff7e2] shadow-sm">
              {character === 'sam' ? playerName.trim() || 'Sam' : 'Sam'}
            </span>
          </button>

          {/* Thẻ Cô gái (Mia) */}
          <button
            type="button"
            onClick={() => selectCharacter('mia')}
            aria-pressed={character === 'mia'}
            className={`group relative flex cursor-pointer flex-col items-center rounded-2xl border-[3px] p-3 transition-all ${
              character === 'mia'
                ? 'border-[#d49a2a] bg-gradient-to-b from-[#fff5cf] to-[#fae19c] shadow-[0_0_24px_rgba(245,180,50,0.5)]'
                : 'border-[#9c6644] bg-[#efe1c6]/85 hover:border-[#b88b58] hover:bg-[#f7edd8]'
            }`}
          >
            <span className="-mt-6 rounded-full border-2 border-[#6f4518] bg-[#9c6644] px-4 py-0.5 text-xs font-black text-[#fff7e2] shadow">
              CÔ GÁI
            </span>
            <div className="my-2 h-36 w-36 sm:h-44 sm:w-44">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mia-farmer.png"
                alt="Cô gái Mia"
                draggable={false}
                className="h-full w-full object-contain drop-shadow-md transition-transform group-hover:scale-105"
              />
            </div>
            <span className="rounded-xl border-2 border-[#6f4518] bg-[#b07443] px-6 py-0.5 text-sm font-black text-[#fff7e2] shadow-sm">
              {character === 'mia' ? playerName.trim() || 'Mia' : 'Mia'}
            </span>
          </button>
        </div>

        {/* Form nhập tên người chơi & tên nông trại */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border-2 border-[#8d5b34] bg-[#c99764] p-2 shadow-inner">
            <label htmlFor="player-name-input" className="block px-1 pb-1 text-xs font-extrabold text-[#fff7e2] drop-shadow-sm">
              Tên của bạn:
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="player-name-input"
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border-2 border-[#a47148] bg-[#fdf6e7] px-3 py-1.5 text-sm font-bold text-[#4a2e16] outline-none focus:border-[#e07a2b]"
              />
              <button
                type="button"
                onClick={randomizePlayerName}
                title="Đổi tên nhân vật ngẫu nhiên"
                aria-label="Đổi tên nhân vật ngẫu nhiên"
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl border-2 border-[#8d5b34] bg-[#fdf6e7] text-[#6f4518] shadow hover:bg-white active:scale-95"
              >
                <Dices className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#8d5b34] bg-[#c99764] p-2 shadow-inner">
            <label htmlFor="farm-name-input" className="block px-1 pb-1 text-xs font-extrabold text-[#fff7e2] drop-shadow-sm">
              Tên nông trại:
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="farm-name-input"
                type="text"
                maxLength={32}
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border-2 border-[#a47148] bg-[#fdf6e7] px-3 py-1.5 text-sm font-bold text-[#4a2e16] outline-none focus:border-[#e07a2b]"
              />
              <button
                type="button"
                onClick={randomizeFarm}
                title="Đổi tên nông trại ngẫu nhiên"
                aria-label="Đổi tên nông trại ngẫu nhiên"
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl border-2 border-[#8d5b34] bg-[#fdf6e7] text-[#6f4518] shadow hover:bg-white active:scale-95"
              >
                <Dices className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        {/* Hộp thoại cốt truyện */}
        <div className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-[#c2a378] bg-[#fdf6e7] p-3 shadow-sm">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Chọn ảnh đại diện từ thư viện"
              aria-label="Chọn ảnh đại diện từ thư viện"
              className="group relative block h-16 w-16 cursor-pointer overflow-hidden rounded-full border-2 border-[#8d5b34] bg-[#f4e4c1] shadow-sm transition-transform hover:scale-105"
            >
              {customAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={customAvatar} alt={playerName || 'Avatar'} className="h-full w-full object-cover" />
              ) : character === 'sam' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/bobi-farmer.png"
                  alt="Sam"
                  className="h-full w-full origin-[52%_5%] scale-[2.5] object-contain"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/mia-farmer.png"
                  alt="Mia"
                  className="h-full w-full origin-[52%_5%] scale-[2.5] object-contain"
                />
              )}
              <span className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/15" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Thay ảnh đại diện"
              aria-label="Thay ảnh đại diện"
              className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 cursor-pointer place-items-center rounded-full border-2 border-[#fdf6e7] bg-[#8d5b34] text-[#fff7e2] shadow hover:bg-[#6f4518]"
            >
              <Camera className="h-3 w-3" aria-hidden />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarFile}
              className="hidden"
            />
          </div>
          <p className="text-xs font-semibold leading-relaxed text-[#4a2e16] sm:text-[13px]">
            “Xin chào! Tớ là người lữ hành mang theo chiếc ba lô đầy hạt giống đi tìm vùng đất yên bình... Hãy cùng tớ bắt đầu vụ mùa đầu tiên nhé!”
          </p>
        </div>

        {/* Nút Bắt đầu vụ mùa */}
        <div className="mt-5 flex justify-center">
          <button
            type="submit"
            className="flex cursor-pointer items-center gap-2 rounded-full border-[3px] border-[#3d6b24] bg-gradient-to-b from-[#8ac94b] to-[#569428] px-8 py-2.5 text-base font-black tracking-wide text-white shadow-[0_6px_0_#3d6b24] transition-all hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_#3d6b24]"
          >
            <Sprout className="h-5 w-5 text-lime-200" aria-hidden />
            BẮT ĐẦU VỤ MÙA
            <Sprout className="h-5 w-5 text-lime-200" aria-hidden />
          </button>
        </div>
      </form>
    </div>
  );
}

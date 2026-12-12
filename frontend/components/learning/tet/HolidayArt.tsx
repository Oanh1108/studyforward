"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Sparkles, Volume2 } from "lucide-react";
import type { HolidayTheme2027 } from "@/lib/holidayThemes2027";

interface HolidayWord {
  word: string;
  ipa: string;
  meaning: string;
}

const HOLIDAY_WORDS: Record<string, { heading: string; sub: string; words: HolidayWord[] }> = {
  christmas_2027: {
    heading: "Góc từ vựng Giáng Sinh",
    sub: "Nghe phát âm và ghi nhớ 3 từ vựng chủ đề Noel hôm nay.",
    words: [
      { word: "ornament", ipa: "/ˈɔːrnəmənt/", meaning: "đồ trang trí cây thông" },
      { word: "festive", ipa: "/ˈfestɪv/", meaning: "mang không khí lễ hội" },
      { word: "gratitude", ipa: "/ˈɡrætɪtjuːd/", meaning: "lòng biết ơn, tri ân" },
    ],
  },
  new_year_2027: {
    heading: "Góc từ vựng Năm Mới 2027",
    sub: "Khởi động mục tiêu tiếng Anh đầu năm với 3 từ khóa truyền cảm hứng.",
    words: [
      { word: "resolution", ipa: "/ˌrezəˈluːʃən/", meaning: "mục tiêu, quyết tâm năm mới" },
      { word: "milestone", ipa: "/ˈmaɪlstoʊn/", meaning: "cột mốc quan trọng" },
      { word: "flourish", ipa: "/ˈflɜːrɪʃ/", meaning: "phát triển rực rỡ" },
    ],
  },
  womens_day_2027: {
    heading: "Góc từ vựng Quốc tế Phụ nữ 8/3",
    sub: "Những từ vựng tôn vinh bản lĩnh, sự tinh tế và nguồn cảm hứng.",
    words: [
      { word: "resilient", ipa: "/rɪˈzɪliənt/", meaning: "kiên cường, bền bỉ" },
      { word: "empathy", ipa: "/ˈempəθi/", meaning: "sự thấu cảm" },
      { word: "graceful", ipa: "/ˈɡreɪsfl/", meaning: "duyên dáng, thanh lịch" },
    ],
  },
  reunification_2027: {
    heading: "Góc từ vựng Đại lễ 30/4 – 1/5",
    sub: "Mở rộng vốn từ về lịch sử, hòa bình và tinh thần đoàn kết.",
    words: [
      { word: "unity", ipa: "/ˈjuːnəti/", meaning: "sự đoàn kết, thống nhất" },
      { word: "heritage", ipa: "/ˈherɪtɪdʒ/", meaning: "di sản văn hóa" },
      { word: "harmony", ipa: "/ˈhɑːrməni/", meaning: "hòa bình, hòa hợp" },
    ],
  },
  national_day_2027: {
    heading: "Góc từ vựng Quốc khánh 2/9",
    sub: "Luyện phát âm nhanh 3 từ vựng chủ đề niềm tự hào dân tộc.",
    words: [
      { word: "independence", ipa: "/ˌɪndɪˈpendəns/", meaning: "nền độc lập" },
      { word: "prosperity", ipa: "/prɒˈsperəti/", meaning: "sự thịnh vượng" },
      { word: "patriotism", ipa: "/ˈpætriətɪzəm/", meaning: "lòng yêu nước" },
    ],
  },
  mid_autumn_2027: {
    heading: "Góc từ vựng Đêm hội Trăng Rằm",
    sub: "Khám phá từ vựng ấm áp về đêm thu và sự sum họp gia đình.",
    words: [
      { word: "lantern", ipa: "/ˈlæntərn/", meaning: "đèn lồng" },
      { word: "reunion", ipa: "/riːˈjuːniən/", meaning: "cuộc sum họp, đoàn viên" },
      { word: "moonlight", ipa: "/ˈmuːnlaɪt/", meaning: "ánh trăng rằm" },
    ],
  },
  teachers_day_2027: {
    heading: "Góc từ vựng Tri ân 20/11",
    sub: "Những từ vựng ý nghĩa dành tặng thầy cô và hành trình tri thức.",
    words: [
      { word: "mentor", ipa: "/ˈmentɔːr/", meaning: "người dẫn dắt, cố vấn" },
      { word: "dedication", ipa: "/ˌdedɪˈkeɪʃən/", meaning: "sự tận tụy, cống hiến" },
      { word: "wisdom", ipa: "/ˈwɪzdəm/", meaning: "trí tuệ, sự thông thái" },
    ],
  },
};

const ART_MOTION_CSS = `
@keyframes sf-twinkle { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.38;transform:scale(.78)} }
@keyframes sf-swing { 0%,100%{transform:rotate(-4.5deg)} 50%{transform:rotate(4.5deg)} }
@keyframes sf-swing-alt { 0%,100%{transform:rotate(3.5deg)} 50%{transform:rotate(-3.5deg)} }
@keyframes sf-float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-7px)} }
@keyframes sf-drift { 0%,100%{transform:translateX(0)} 50%{transform:translateX(12px)} }
@keyframes sf-spin-slow { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
@keyframes sf-burst { 0%,100%{transform:scale(.93);opacity:.76} 50%{transform:scale(1.07);opacity:1} }
@keyframes sf-rise { 0%{transform:translateY(10px) scale(.8);opacity:0} 35%{opacity:1} 100%{transform:translateY(-18px) scale(1.1);opacity:0} }
@keyframes sf-snow { 0%{transform:translateY(-10px);opacity:0} 20%{opacity:.9} 85%{opacity:.85} 100%{transform:translateY(28px);opacity:0} }
.sf-twinkle-a { transform-box:fill-box; transform-origin:center; animation:sf-twinkle 1.6s ease-in-out infinite; }
.sf-twinkle-b { transform-box:fill-box; transform-origin:center; animation:sf-twinkle 1.6s ease-in-out .8s infinite; }
.sf-twinkle-c { transform-box:fill-box; transform-origin:center; animation:sf-twinkle 2.1s ease-in-out .4s infinite; }
.sf-swing { transform-box:fill-box; transform-origin:top center; animation:sf-swing 3.4s ease-in-out infinite; }
.sf-swing-alt { transform-box:fill-box; transform-origin:top center; animation:sf-swing-alt 3.8s ease-in-out infinite; }
.sf-float { animation:sf-float 3.4s ease-in-out infinite; }
.sf-drift { animation:sf-drift 5.5s ease-in-out infinite; }
.sf-spin-slow { transform-box:fill-box; transform-origin:center; animation:sf-spin-slow 26s linear infinite; }
.sf-burst { transform-box:fill-box; transform-origin:center; animation:sf-burst 2.5s ease-in-out infinite; }
.sf-rise { transform-box:fill-box; transform-origin:center; animation:sf-rise 2.8s ease-in-out infinite; }
.sf-rise-delay { transform-box:fill-box; transform-origin:center; animation:sf-rise 3.1s ease-in-out 1.1s infinite; }
.sf-snow { animation:sf-snow 3.4s linear infinite; }
.sf-snow-delay { animation:sf-snow 3.8s linear 1.4s infinite; }
@media (prefers-reduced-motion:reduce){
  .sf-twinkle-a,.sf-twinkle-b,.sf-twinkle-c,.sf-swing,.sf-swing-alt,.sf-float,.sf-drift,.sf-spin-slow,.sf-burst,.sf-rise,.sf-rise-delay,.sf-snow,.sf-snow-delay{animation:none!important}
}
`;

function speakWord(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  } catch {
    /* ignore */
  }
}

/**
 * null until the browser has been asked (so server and first client render match), then true/false:
 * false when the visitor prefers reduced motion or has Data Saver on, so no video is downloaded for them.
 */
function useVideoAllowed(): boolean | null {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
      setAllowed(!reduceMotion.matches && !saveData);
    };
    sync();
    reduceMotion.addEventListener("change", sync);
    return () => reduceMotion.removeEventListener("change", sync);
  }, []);
  return allowed;
}

/**
 * Looping Christmas tree video for the Hero. Pexels clip 19403780 (Pexels licence, free for commercial use), cropped
 * square, 640px, no sound, end cross-faded into the start. The clip is on black, so "screen" blending lets the dark
 * green card show through, and the mask fades the edges (the camera zooms in, so the picture can fill the frame).
 */
function ChristmasHeroVideo() {
  return (
    <>
      {/* One video for every screen size: a dimmed backdrop on phones, the framed box on the right from md up. */}
      <video
        className="absolute bottom-0 right-0 h-full w-full object-cover mix-blend-screen opacity-60 md:opacity-100 md:[mask-image:radial-gradient(ellipse_72%_78%_at_62%_52%,black_42%,transparent_100%)]"
        src="/videos/xmas-hero.mp4"
        poster="/images/xmas-hero-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        tabIndex={-1}
      />
      {/* Phones only: darkens the backdrop so the greeting and button stay readable. */}
      <div className="absolute inset-0 bg-[var(--hero-a)]/45 md:hidden" />
    </>
  );
}

/** Rich, multi-layered animated SVG artwork rendered on the Hero for non-Tết 2027 holidays. */
export function HolidayHeroArt({ holiday }: { holiday: HolidayTheme2027 }) {
  const videoAllowed = useVideoAllowed();
  const showVideo = holiday.id === "christmas_2027" && videoAllowed === true;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute overflow-hidden ${
        showVideo
          ? "inset-0 md:left-auto md:right-0 md:w-[18rem] md:[mask-image:linear-gradient(to_right,transparent,black_40%)] xl:w-[25rem] xl:[mask-image:none]"
          : "inset-y-0 right-0 hidden w-[25rem] origin-bottom-right scale-[0.8] [mask-image:linear-gradient(to_right,transparent,black_40%)] md:block xl:scale-100 xl:[mask-image:none]"
      }`}
    >
      <style href="sf-holiday-art-motion" precedence="default">{ART_MOTION_CSS}</style>
      {/* Ambient pulsing festive glow */}
      <div className="sf-float absolute -right-8 -top-10 h-60 w-60 rounded-full bg-amber-300/20 blur-3xl" />
      <div className="absolute bottom-0 right-24 h-44 w-44 rounded-full bg-white/10 blur-2xl" />

      {showVideo && <ChristmasHeroVideo />}
      {/* The drawn tree stays as the fallback for visitors who should not get a video */}
      {holiday.id === "christmas_2027" && videoAllowed === false && (
        <svg viewBox="0 0 380 280" className="absolute bottom-0 right-1 h-72 w-[24.5rem] drop-shadow-xl">
          {/* Top pine garland + blinking fairy lights */}
          <path d="M20,10 Q110,42 200,12 Q290,42 375,10" fill="none" stroke="#166534" strokeWidth="10" strokeLinecap="round" />
          <path d="M20,10 Q110,42 200,12 Q290,42 375,10" fill="none" stroke="#22c55e" strokeWidth="3" strokeDasharray="4 6" strokeLinecap="round" opacity="0.6" />
          <circle cx="52" cy="21" r="4.5" fill="#fbbf24" className="sf-twinkle-a" />
          <circle cx="95" cy="27" r="4.5" fill="#ef4444" className="sf-twinkle-b" />
          <circle cx="142" cy="24" r="4.5" fill="#38bdf8" className="sf-twinkle-c" />
          <circle cx="195" cy="14" r="5" fill="#fde047" className="sf-twinkle-a" />
          <circle cx="248" cy="24" r="4.5" fill="#ef4444" className="sf-twinkle-b" />
          <circle cx="298" cy="27" r="4.5" fill="#38bdf8" className="sf-twinkle-c" />
          <circle cx="345" cy="19" r="4.5" fill="#fbbf24" className="sf-twinkle-a" />

          {/* Hanging golden bell with red bow */}
          <g className="sf-swing" style={{ transformOrigin: "82px 26px" }}>
            <path d="M82 26v12" stroke="#fde047" strokeWidth="2" />
            <path d="M68 58c0-10 6-18 14-18s14 8 14 18l4 6H64l4-6z" fill="#fbbf24" />
            <circle cx="82" cy="66" r="3.5" fill="#f59e0b" />
            <circle cx="77" cy="40" r="4" fill="#dc2626" />
            <circle cx="87" cy="40" r="4" fill="#dc2626" />
          </g>

          {/* Ground snow hills */}
          <ellipse cx="220" cy="272" rx="165" ry="26" fill="rgba(255,255,255,0.22)" />
          <ellipse cx="115" cy="275" rx="95" ry="18" fill="rgba(255,255,255,0.14)" />

          {/* Cute Snowman on left of tree */}
          <g className="sf-swing-alt" style={{ transformOrigin: "102px 258px" }}>
            {/* Body */}
            <circle cx="102" cy="236" r="24" fill="#f8fafc" />
            <circle cx="102" cy="202" r="17" fill="#ffffff" />
            {/* Scarf */}
            <rect x="86" y="213" width="32" height="7" rx="3.5" fill="#dc2626" />
            <rect x="108" y="217" width="7" height="16" rx="3" fill="#b91c1c" />
            {/* Face */}
            <circle cx="96" cy="198" r="2" fill="#0f172a" />
            <circle cx="108" cy="198" r="2" fill="#0f172a" />
            <polygon points="102,201 114,204 102,206" fill="#f97316" />
            {/* Buttons */}
            <circle cx="102" cy="230" r="2.2" fill="#dc2626" />
            <circle cx="102" cy="240" r="2.2" fill="#166534" />
            {/* Santa hat */}
            <path d="M87 190 Q102 164 118 188 Z" fill="#dc2626" />
            <rect x="85" y="187" width="34" height="6" rx="3" fill="#ffffff" />
            <circle cx="105" cy="168" r="4.5" fill="#ffffff" />
          </g>

          {/* 4-Tier Detailed Christmas Tree */}
          <rect x="234" y="220" width="24" height="36" rx="4" fill="#78350f" />
          <polygon points="246,44 196,104 296,104" fill="#16a34a" />
          <polygon points="246,76 182,144 310,144" fill="#15803d" />
          <polygon points="246,112 166,188 326,188" fill="#166534" />
          <polygon points="246,148 150,228 342,228" fill="#14532d" />

          {/* Gold tinsel garlands */}
          <path d="M208,96 Q246,114 284,96" fill="none" stroke="#fde047" strokeWidth="2.5" strokeDasharray="3 3" opacity="0.85" />
          <path d="M190,136 Q246,158 302,136" fill="none" stroke="#fbbf24" strokeWidth="2.8" strokeDasharray="3 3" opacity="0.85" />
          <path d="M174,178 Q246,204 318,178" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="3 3" opacity="0.85" />

          {/* Glowing Star Topper */}
          <circle cx="246" cy="36" r="22" fill="rgba(251,191,36,0.3)" className="sf-twinkle-a" />
          <path d="M246 18l5.5 11.5 12.7 1.8-9.2 9 2.2 12.6-11.2-5.9-11.2 5.9 2.2-12.6-9.2-9 12.7-1.8z" fill="#fbbf24" className="sf-twinkle-a" />

          {/* Ornaments & Candy Canes */}
          <circle cx="232" cy="88" r="5.5" fill="#ef4444" className="sf-twinkle-b" />
          <circle cx="262" cy="94" r="5" fill="#38bdf8" className="sf-twinkle-a" />
          <circle cx="212" cy="128" r="6" fill="#fbbf24" className="sf-twinkle-c" />
          <circle cx="246" cy="124" r="6" fill="#ef4444" className="sf-twinkle-a" />
          <circle cx="282" cy="132" r="5.5" fill="#f472b6" className="sf-twinkle-b" />
          <circle cx="196" cy="172" r="6.5" fill="#38bdf8" className="sf-twinkle-a" />
          <circle cx="236" cy="168" r="6" fill="#fde047" className="sf-twinkle-b" />
          <circle cx="274" cy="174" r="6.5" fill="#ef4444" className="sf-twinkle-c" />
          <circle cx="304" cy="178" r="5.5" fill="#fbbf24" className="sf-twinkle-a" />
          <circle cx="182" cy="212" r="7" fill="#ef4444" className="sf-twinkle-b" />
          <circle cx="222" cy="208" r="6.5" fill="#fbbf24" className="sf-twinkle-a" />
          <circle cx="264" cy="212" r="6.5" fill="#38bdf8" className="sf-twinkle-c" />
          <circle cx="308" cy="214" r="6.5" fill="#fb7185" className="sf-twinkle-b" />

          {/* Wrapped Gift Boxes */}
          <g className="sf-float">
            <rect x="150" y="228" width="40" height="32" rx="5" fill="#dc2626" />
            <rect x="167" y="228" width="6" height="32" fill="#fbbf24" />
            <rect x="150" y="241" width="40" height="6" fill="#fbbf24" />
            <rect x="164" y="224" width="12" height="5" rx="2.5" fill="#fde047" />
          </g>
          <rect x="292" y="232" width="38" height="28" rx="5" fill="#f59e0b" />
          <rect x="308" y="232" width="6" height="28" fill="#fef3c7" />
          <rect x="292" y="243" width="38" height="6" fill="#fef3c7" />
          <rect x="334" y="239" width="28" height="21" rx="4" fill="#0ea5e9" />
          <rect x="345" y="239" width="5" height="21" fill="#ffffff" />

          {/* Animated falling snow dots */}
          <g className="sf-snow">
            <circle cx="44" cy="70" r="3" fill="rgba(255,255,255,0.85)" />
            <circle cx="152" cy="54" r="2.5" fill="rgba(255,255,255,0.75)" />
            <circle cx="332" cy="64" r="3.5" fill="rgba(255,255,255,0.85)" />
            <circle cx="358" cy="138" r="2.5" fill="rgba(186,230,253,0.9)" />
          </g>
          <g className="sf-snow-delay">
            <circle cx="122" cy="95" r="3" fill="rgba(255,255,255,0.8)" />
            <circle cx="312" cy="96" r="2.5" fill="rgba(253,224,71,0.85)" />
            <circle cx="36" cy="154" r="3" fill="rgba(255,255,255,0.75)" />
          </g>
        </svg>
      )}

      {holiday.id === "new_year_2027" && (
        <svg viewBox="0 0 380 280" className="absolute bottom-0 right-1 h-72 w-[24.5rem] drop-shadow-xl">
          {/* Secondary firework left */}
          <g stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" className="sf-burst" style={{ transformOrigin: "92px 86px" }}>
            <line x1="92" y1="54" x2="92" y2="38" />
            <line x1="92" y1="118" x2="92" y2="134" />
            <line x1="60" y1="86" x2="44" y2="86" />
            <line x1="124" y1="86" x2="140" y2="86" />
            <line x1="69" y1="63" x2="58" y2="52" />
            <line x1="115" y1="109" x2="126" y2="120" />
            <line x1="115" y1="63" x2="126" y2="52" />
            <line x1="69" y1="109" x2="58" y2="120" />
          </g>
          {/* Main golden firework */}
          <circle cx="242" cy="128" r="88" fill="rgba(251,191,36,0.1)" stroke="rgba(251,191,36,0.4)" strokeDasharray="7 6" strokeWidth="2" className="sf-spin-slow" />
          <g stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" className="sf-burst">
            <line x1="242" y1="56" x2="242" y2="24" />
            <line x1="242" y1="200" x2="242" y2="232" />
            <line x1="170" y1="128" x2="138" y2="128" />
            <line x1="314" y1="128" x2="346" y2="128" />
            <line x1="191" y1="77" x2="168" y2="54" />
            <line x1="293" y1="179" x2="316" y2="202" />
            <line x1="293" y1="77" x2="316" y2="54" />
            <line x1="191" y1="179" x2="168" y2="202" />
          </g>
          {/* Champagne glasses & 2027 Medallion */}
          <g className="sf-float">
            <rect x="166" y="96" width="152" height="64" rx="20" fill="rgba(15,23,42,0.72)" stroke="#fbbf24" strokeWidth="2.5" />
            <text x="242" y="135" textAnchor="middle" fill="#fde68a" fontSize="34" fontWeight="900" fontFamily="sans-serif">2027</text>
            <text x="242" y="151" textAnchor="middle" fill="#93c5fd" fontSize="9.5" fontWeight="800" letterSpacing="2">HAPPY NEW YEAR</text>
          </g>
          {/* Confetti & sparks */}
          <circle cx="62" cy="182" r="4.5" fill="#f472b6" className="sf-rise" />
          <circle cx="118" cy="212" r="5" fill="#fde047" className="sf-rise-delay" />
          <circle cx="332" cy="64" r="4.5" fill="#38bdf8" className="sf-twinkle-a" />
          <circle cx="348" cy="214" r="5" fill="#fbbf24" className="sf-twinkle-b" />
          <rect x="142" y="218" width="10" height="5" rx="2" fill="#38bdf8" transform="rotate(25 142 218)" className="sf-rise" />
          <rect x="296" y="222" width="10" height="5" rx="2" fill="#f472b6" transform="rotate(-20 296 222)" className="sf-rise-delay" />
        </svg>
      )}

      {holiday.id === "mid_autumn_2027" && (
        <svg viewBox="0 0 380 280" className="absolute bottom-0 right-1 h-72 w-[24.5rem] drop-shadow-xl">
          {/* Glowing Full Moon with banyan tree silhouette */}
          <circle cx="256" cy="116" r="82" fill="rgba(253,224,71,0.18)" className="sf-burst" />
          <circle cx="256" cy="116" r="68" fill="#fde047" />
          <circle cx="276" cy="96" r="14" fill="#f59e0b" opacity="0.22" />
          <circle cx="230" cy="134" r="18" fill="#f59e0b" opacity="0.16" />
          {/* Cute Moon Rabbit silhouette */}
          <ellipse cx="266" cy="154" rx="14" ry="10" fill="#d97706" opacity="0.32" />
          <ellipse cx="260" cy="138" rx="4" ry="11" fill="#d97706" opacity="0.32" transform="rotate(-12 260 138)" />
          <ellipse cx="268" cy="138" rx="4" ry="11" fill="#d97706" opacity="0.32" transform="rotate(10 268 138)" />

          {/* Drifting clouds */}
          <rect x="118" y="162" width="114" height="22" rx="11" fill="rgba(255,255,255,0.25)" className="sf-drift" />
          <rect x="220" y="186" width="120" height="22" rx="11" fill="rgba(255,255,255,0.2)" className="sf-drift" />

          {/* Swinging Star Lantern */}
          <g className="sf-swing">
            <line x1="128" y1="6" x2="128" y2="76" stroke="#fde68a" strokeWidth="2.5" />
            <path d="M128 70l9 19 21 3-15 14.8 3.6 21-18.6-9.8-18.6 9.8 3.6-21L98 92l21-3z" fill="#dc2626" stroke="#fde047" strokeWidth="3" />
            <line x1="128" y1="124" x2="128" y2="148" stroke="#fbbf24" strokeWidth="2.5" />
          </g>

          {/* Second Round Lantern */}
          <g className="sf-swing-alt">
            <line x1="66" y1="6" x2="66" y2="104" stroke="#fde68a" strokeWidth="2" />
            <ellipse cx="66" cy="126" rx="22" ry="26" fill="#ea580c" stroke="#fde047" strokeWidth="2.5" />
            <rect x="54" y="98" width="24" height="5" rx="2" fill="#fbbf24" />
            <rect x="54" y="150" width="24" height="5" rx="2" fill="#fbbf24" />
            <line x1="66" y1="155" x2="66" y2="176" stroke="#fbbf24" strokeWidth="2.5" />
          </g>

          {/* Twinkling fireflies */}
          <circle cx="174" cy="52" r="3.5" fill="#fffbeb" className="sf-twinkle-a" />
          <circle cx="342" cy="56" r="4" fill="#fde68a" className="sf-twinkle-b" />
          <circle cx="332" cy="222" r="3.5" fill="#fde047" className="sf-rise" />
        </svg>
      )}

      {(holiday.id === "reunification_2027" || holiday.id === "national_day_2027") && (
        <svg viewBox="0 0 380 280" className="absolute bottom-0 right-1 h-72 w-[24.5rem] drop-shadow-xl">
          {/* Ceremonial rays */}
          <circle cx="240" cy="138" r="96" fill="rgba(251,191,36,0.1)" stroke="rgba(253,224,71,0.4)" strokeDasharray="8 6" strokeWidth="2.5" className="sf-spin-slow" />
          <circle cx="240" cy="138" r="74" fill="rgba(251,191,36,0.14)" />
          {/* Waving Red & Gold Ribbons */}
          <path d="M52,220 Q120,160 185,205 T345,175" fill="none" stroke="#fbbf24" strokeWidth="6" strokeLinecap="round" opacity="0.65" className="sf-drift" />
          <path d="M40,236 Q115,180 185,222 T355,195" fill="none" stroke="#ef4444" strokeWidth="6" strokeLinecap="round" opacity="0.7" className="sf-drift" />
          {/* Glowing Golden Star */}
          <path d="M240 62l20 40 44 6.5-32 31 7.5 44-39.5-20.8-39.5 20.8 7.5-44-32-31 44-6.5z" fill="#fbbf24" className="sf-burst" />
          {/* Rising sparkles */}
          <circle cx="102" cy="78" r="5" fill="#fde047" className="sf-twinkle-a" />
          <circle cx="338" cy="82" r="4.5" fill="#fde047" className="sf-twinkle-b" />
          <circle cx="128" cy="196" r="4.5" fill="#fef08a" className="sf-rise" />
          <circle cx="322" cy="228" r="4.5" fill="#fde047" className="sf-rise-delay" />
        </svg>
      )}

      {holiday.id === "womens_day_2027" && (
        <svg viewBox="0 0 380 280" className="absolute bottom-0 right-1 h-72 w-[24.5rem] drop-shadow-xl">
          <circle cx="235" cy="138" r="88" fill="rgba(255,255,255,0.14)" className="sf-burst" />
          <g className="sf-swing" style={{ transformOrigin: "235px 256px" }}>
            {/* Leaves & Stems */}
            <path d="M235 256 L235 120" stroke="#4ade80" strokeWidth="6" strokeLinecap="round" />
            <path d="M235 256 Q190 184 172 142" fill="none" stroke="#4ade80" strokeWidth="5" strokeLinecap="round" />
            <path d="M235 256 Q280 184 298 144" fill="none" stroke="#4ade80" strokeWidth="5" strokeLinecap="round" />
            <ellipse cx="196" cy="202" rx="18" ry="8" fill="#22c55e" transform="rotate(-30 196 202)" />
            <ellipse cx="274" cy="198" rx="18" ry="8" fill="#22c55e" transform="rotate(30 274 198)" />
            {/* Bouquet Wrap & Ribbon */}
            <polygon points="188,210 282,210 250,272 220,272" fill="#fce7f3" opacity="0.92" />
            <rect x="218" y="232" width="34" height="8" rx="4" fill="#fbbf24" />
            {/* Layered Roses */}
            <circle cx="235" cy="108" r="32" fill="#fb7185" />
            <circle cx="235" cy="108" r="20" fill="#fda4af" />
            <circle cx="235" cy="108" r="9" fill="#ffe4e6" />
            <circle cx="172" cy="138" r="25" fill="#f472b6" />
            <circle cx="172" cy="138" r="14" fill="#fbcfe8" />
            <circle cx="298" cy="140" r="25" fill="#fb7185" />
            <circle cx="298" cy="140" r="14" fill="#fecdd3" />
          </g>
          {/* Floating petals & hearts */}
          <circle cx="96" cy="88" r="5" fill="#fde047" className="sf-twinkle-a" />
          <circle cx="342" cy="76" r="4.5" fill="#fbcfe8" className="sf-twinkle-b" />
          <circle cx="122" cy="198" r="5.5" fill="#fda4af" className="sf-rise" />
          <circle cx="328" cy="212" r="5" fill="#fde047" className="sf-rise-delay" />
        </svg>
      )}

      {holiday.id === "teachers_day_2027" && (
        <svg viewBox="0 0 380 280" className="absolute bottom-0 right-1 h-72 w-[24.5rem] drop-shadow-xl">
          <circle cx="238" cy="138" r="84" fill="rgba(255,255,255,0.12)" className="sf-burst" />
          {/* Floating Open Book */}
          <g className="sf-float">
            <path d="M138 206 Q188 188 238 206 L238 128 Q188 110 138 128 Z" fill="#fef3c7" stroke="#f59e0b" strokeWidth="3.5" />
            <path d="M338 206 Q288 188 238 206 L238 128 Q288 110 338 128 Z" fill="#fffbeb" stroke="#f59e0b" strokeWidth="3.5" />
            {/* Page lines */}
            <line x1="156" y1="146" x2="220" y2="142" stroke="#d97706" strokeWidth="2.5" opacity="0.4" />
            <line x1="156" y1="164" x2="220" y2="160" stroke="#d97706" strokeWidth="2.5" opacity="0.4" />
            <line x1="256" y1="142" x2="320" y2="146" stroke="#d97706" strokeWidth="2.5" opacity="0.4" />
            <line x1="256" y1="160" x2="320" y2="164" stroke="#d97706" strokeWidth="2.5" opacity="0.4" />
          </g>
          {/* Rising golden knowledge stars & autumn leaves */}
          <path d="M238 46l6 15 15 6-15 6-6 15-6-15-15-6 15-6z" fill="#fbbf24" className="sf-rise" />
          <path d="M168 72l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#fde047" className="sf-rise-delay" />
          <circle cx="308" cy="76" r="5" fill="#fbbf24" className="sf-twinkle-a" />
          <circle cx="96" cy="112" r="4.5" fill="#fde68a" className="sf-twinkle-b" />
        </svg>
      )}
    </div>
  );
}

/** Interactive seasonal vocabulary spotlight card shown below the Dashboard shortcuts on non-Tết holidays. */
export function HolidayStudySpotlight({
  holiday,
  onOpenVocab,
}: {
  holiday: HolidayTheme2027;
  onOpenVocab: () => void;
}) {
  const pack = HOLIDAY_WORDS[holiday.id] ?? HOLIDAY_WORDS.christmas_2027;
  const [activeIdx, setActiveIdx] = useState(0);

  return (
    <section
      aria-label={pack.heading}
      className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand-light)] text-base motion-safe:animate-[tet-bob_3.2s_ease-in-out_infinite]">
            {holiday.emoji}
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{pack.heading}</h3>
            <p className="text-xs text-[var(--text-muted)]">{pack.sub}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenVocab}
          className="inline-flex min-h-8 items-center gap-1 rounded-full bg-[var(--brand)] px-3.5 text-xs font-bold text-[var(--on-brand)] hover:bg-[var(--brand-hover)] cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Kho từ vựng
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {pack.words.map((item, idx) => {
          const selected = activeIdx === idx;
          return (
            <button
              key={item.word}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                speakWord(item.word);
              }}
              className={`group flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                selected
                  ? "border-[var(--brand)] bg-[var(--brand-light)]/50 shadow-xs"
                  : "border-[var(--border)] bg-[var(--bg-subtle)]/50 hover:border-[var(--brand)]"
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[var(--text-primary)]">{item.word}</p>
                <p className="text-[11px] font-medium text-[var(--text-muted)]">{item.ipa}</p>
                <p className="mt-1 text-xs font-semibold text-[var(--text-secondary)]">{item.meaning}</p>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--brand-text)] shadow-2xs group-hover:scale-105 transition-transform">
                <Volume2 className="h-3.5 w-3.5" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

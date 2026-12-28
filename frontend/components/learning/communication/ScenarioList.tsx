"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import {
  Briefcase, ChevronRight, MessagesSquare, Coffee, Hand, Hotel, MapPin, Plane, ShoppingBag, UtensilsCrossed, ShoppingCart, Pill, Stethoscope, Landmark, Package, Scissors, House, Smartphone, TrainFront, CarTaxiFront, BookUser, Luggage, Car, Compass, BellRing, Ticket, IdCard, Users, PhoneCall, CalendarDays, Presentation, Headset, Laptop, Backpack, BookOpen, GraduationCap, Sun, PartyPopper, Palette, Dumbbell, DoorOpen, Clapperboard,
} from 'lucide-react';
import { SCENARIO_GROUPS, type Level, type Scenario, type ScenarioGroup } from '@/lib/communication/conversation';
import { focusRing } from '../dictation/PracticeParts';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';

export const SCENARIO_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'coffee-shop': Coffee,
  airport: Plane,
  hotel: Hotel,
  interview: Briefcase,
  shopping: ShoppingBag,
  meeting: Hand,
  restaurant: UtensilsCrossed,
  directions: MapPin,
  supermarket: ShoppingCart,
  pharmacy: Pill,
  doctor: Stethoscope,
  bank: Landmark,
  'post-office': Package,
  haircut: Scissors,
  renting: House,
  'phone-repair': Smartphone,
  'train-station': TrainFront,
  taxi: CarTaxiFront,
  immigration: BookUser,
  'lost-luggage': Luggage,
  'car-rental': Car,
  tour: Compass,
  'hotel-problem': BellRing,
  museum: Ticket,
  'first-day': IdCard,
  'team-meeting': Users,
  'work-call': PhoneCall,
  'time-off': CalendarDays,
  presentation: Presentation,
  'complaint-call': Headset,
  'it-support': Laptop,
  classmate: Backpack,
  library: BookOpen,
  teacher: GraduationCap,
  weekend: Sun,
  party: PartyPopper,
  hobbies: Palette,
  gym: Dumbbell,
  neighbor: DoorOpen,
  movie: Clapperboard,
};

const SCENARIO_IMAGES: Record<string, string> = {
  'coffee-shop': '/images/communication/coffee-shop.jpg',
  airport: '/images/focus/flight.jpg',
  hotel: '/images/communication/hotel.jpg',
  interview: '/images/communication/interview.jpg',
  shopping: '/images/speaking/shopping.jpg',
  meeting: '/images/speaking/intro.jpg',
  restaurant: '/images/speaking/restaurant.jpg',
  directions: '/images/speaking/transport.jpg',
  supermarket: '/images/communication/supermarket.jpg',
  pharmacy: '/images/communication/pharmacy.jpg',
  doctor: '/images/communication/doctor.jpg',
  bank: '/images/communication/bank.jpg',
  'post-office': '/images/communication/post-office.jpg',
  haircut: '/images/communication/haircut.jpg',
  renting: '/images/communication/renting.jpg',
  'phone-repair': '/images/communication/phone-repair.jpg',
  'train-station': '/images/communication/train-station.jpg',
  taxi: '/images/communication/taxi.jpg',
  immigration: '/images/communication/immigration.jpg',
  'lost-luggage': '/images/speaking/travel.jpg',
  'car-rental': '/images/speaking/transport.jpg',
  tour: '/images/speaking/weather.jpg',
  'hotel-problem': '/images/speaking/travel.jpg',
  museum: '/images/speaking/hobbies.jpg',
  'first-day': '/images/speaking/work.jpg',
  'team-meeting': '/images/speaking/work.jpg',
  'work-call': '/images/speaking/tech.jpg',
  'time-off': '/images/speaking/daily.jpg',
  presentation: '/images/speaking/study.jpg',
  'complaint-call': '/images/speaking/shopping.jpg',
  'it-support': '/images/speaking/tech.jpg',
  classmate: '/images/speaking/study.jpg',
  library: '/images/focus/library.jpg',
  teacher: '/images/speaking/study.jpg',
  weekend: '/images/speaking/weather.jpg',
  party: '/images/speaking/family.jpg',
  hobbies: '/images/speaking/hobbies.jpg',
  gym: '/images/speaking/health.jpg',
  neighbor: '/images/speaking/family.jpg',
  movie: '/images/speaking/hobbies.jpg',
};

const FILTERS: ('all' | Level)[] = ['all', 'A2', 'B1', 'B2'];

export function ScenarioList({ scenarios, unfinished, onOpen }: { scenarios: Scenario[]; unfinished: Set<string>; onOpen: (scenario: Scenario) => void }) {
  const t = useT();
  const { currentLanguage } = useAuth();
  const [level, setLevel] = useState<'all' | Level>('all');
  const [group, setGroup] = useState<'all' | ScenarioGroup>('all');
  const shown = scenarios.filter((s) => (level === 'all' || s.level === level) && (group === 'all' || s.group === group));

  return (
    <div className="space-y-6 animate-fade-up">
      <header className="flex flex-wrap items-center justify-between gap-4 py-1">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">{t('Luyện giao tiếp AI')}</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{t('Đóng vai trong tình huống thật, nói hoặc gõ, được góp ý ngay.')}</p>
        </div>
        <div role="group" aria-label={t('Lọc theo trình độ')} className="inline-flex gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1 shadow-2xs">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={level === f}
              onClick={() => setLevel(f)}
              className={`min-h-9 rounded-full px-4 text-sm font-semibold transition-colors cursor-pointer ${focusRing} ${level === f ? 'bg-[var(--brand)] text-[var(--on-brand)] shadow-xs' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              {f === 'all' ? t('Tất cả') : f}
            </button>
          ))}
        </div>
      </header>

      <div role="group" aria-label={t('Lọc theo chủ đề')} className="flex flex-wrap gap-2">
        {(['all', ...Object.keys(SCENARIO_GROUPS)] as ('all' | ScenarioGroup)[]).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={group === g}
            onClick={() => setGroup(g)}
            className={`min-h-9 rounded-full border px-4 text-sm font-semibold transition-colors cursor-pointer ${focusRing} ${group === g ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
          >
            {g === 'all' ? t('Mọi chủ đề') : t(SCENARIO_GROUPS[g])}
          </button>
        ))}
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {shown.map((s) => {
          const Icon = SCENARIO_ICONS[s.id] ?? MessagesSquare;
          const running = unfinished.has(s.id);
          const cover = SCENARIO_IMAGES[s.id] ?? '/images/speaking/intro.jpg';
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onOpen(s)}
                className={`group flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] text-left shadow-[var(--shadow-sm)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-[var(--shadow-md)] cursor-pointer ${focusRing} ${running ? 'border-[var(--brand)]' : 'border-[var(--border)]'}`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]">
                  <Image
                    src={cover}
                    alt={t(s.title)}
                    width={480}
                    height={300}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-card)]/90 text-[var(--brand-text)] shadow-xs backdrop-blur-xs">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="absolute right-3 top-3 rounded-full bg-black/65 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur-xs">
                    {s.level}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  {currentLanguage === 'en' && <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{s.tag}</span>}
                  <span className="mt-1 text-base font-bold text-[var(--text-primary)]">{t(s.title)}</span>
                  <span className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{t(s.desc)}</span>
                  <span className="mt-auto flex w-full items-center justify-between pt-4 text-sm font-bold text-[var(--brand-text)]">
                    <span className="text-xs">{running ? `● ${t('Đang trò chuyện dở')}` : ''}</span>
                    <span className="inline-flex items-center gap-1">
                      {running ? t('Tiếp tục') : t('Bắt đầu')} <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="py-10 text-center text-sm text-[var(--text-secondary)]">{t('Chưa có tình huống nào ở trình độ này.')}</p>}
    </div>
  );
}

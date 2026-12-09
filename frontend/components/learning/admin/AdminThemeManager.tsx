"use client";

import React, { useEffect, useState } from 'react';
import { Calendar, Check, Loader2, Music, Palette, Sparkles, VolumeX } from 'lucide-react';
import {
  HOLIDAYS_2027,
  fetchPublicSiteTheme,
  readCachedSiteTheme,
  resolveActiveHoliday,
  updateAdminSiteTheme,
  type HolidayMode,
  type SiteThemeConfig,
} from '@/lib/holidayThemes2027';
import { AdminMusicManager } from './AdminMusicManager';
import { toast } from '@/lib/toastStore';
import { paletteVars } from '@/lib/palette';

/** Admin control panel for managing 2027 seasonal & holiday UI themes across StudyForward. */
export function AdminThemeManager() {
  const [config, setConfig] = useState<SiteThemeConfig>(() => readCachedSiteTheme());
  const [greetingDraft, setGreetingDraft] = useState(() => readCachedSiteTheme().customGreeting);
  const [savingMode, setSavingMode] = useState<string | null>(null);

  useEffect(() => {
    fetchPublicSiteTheme()
      .then((fresh) => {
        setConfig(fresh);
        setGreetingDraft(fresh.customGreeting);
      })
      .catch(() => {});
  }, []);

  const activeHoliday = resolveActiveHoliday(config.mode, new Date());

  const applyPatch = async (
    patch: Partial<Pick<SiteThemeConfig, 'mode' | 'musicEnabled' | 'customGreeting'>>,
    tag: string,
    successMsg: string,
  ) => {
    setSavingMode(tag);
    try {
      const updated = await updateAdminSiteTheme(patch);
      setConfig(updated);
      if (patch.customGreeting !== undefined) setGreetingDraft(updated.customGreeting);
      toast.success(successMsg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không cập nhật được chủ đề.');
    } finally {
      setSavingMode(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top Status & Mode Bar */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 md:p-6 shadow-xs space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-light)] px-3 py-1 text-xs font-extrabold text-[var(--brand-text)]">
              <Palette className="h-3.5 w-3.5" />
              Quản lý Giao diện Chủ đề &amp; Lễ hội 2026 – 2027
            </div>
            <h2 className="mt-2 text-lg md:text-xl font-black text-[var(--text-primary)]">
              Đang hiển thị cho toàn bộ học viên:{' '}
              <span className="text-[var(--brand-text)]">
                {activeHoliday ? `${activeHoliday.emoji} ${activeHoliday.name}` : 'Giao diện Mặc định (Thường ngày)'}
              </span>
            </h2>
            <p className="mt-1 text-xs md:text-sm text-[var(--text-secondary)]">
              Chế độ vận hành hiện tại:{' '}
              <strong>
                {config.mode === 'auto'
                  ? 'Tự động theo lịch lễ hội 2026 – 2027'
                  : config.mode === 'default'
                    ? 'Tắt toàn bộ chủ đề lễ hội (Mặc định)'
                    : 'Đang khóa thủ công vào 1 dịp lễ'}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => applyPatch({ mode: 'auto' }, 'auto', 'Đã chuyển sang chế độ Tự động theo lịch 2026 – 2027')}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                config.mode === 'auto'
                  ? 'bg-[var(--brand)] text-white shadow-sm'
                  : 'border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
              }`}
            >
              {savingMode === 'auto' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calendar className="h-4 w-4" />}
              Tự động theo lịch
            </button>

            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => applyPatch({ mode: 'default' }, 'default', 'Đã chuyển toàn trang về Giao diện Mặc định')}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                config.mode === 'default'
                  ? 'bg-slate-800 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                  : 'border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {savingMode === 'default' && <Loader2 className="h-4 w-4 animate-spin" />}
              Giao diện Mặc định
            </button>

            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() =>
                applyPatch(
                  { musicEnabled: !config.musicEnabled },
                  'music',
                  !config.musicEnabled ? 'Đã bật nhạc nền cho hệ thống' : 'Đã tắt nhạc nền mặc định',
                )
              }
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                config.musicEnabled
                  ? 'border-amber-400/60 bg-amber-400/15 text-amber-800 dark:text-amber-200'
                  : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
              }`}
            >
              {config.musicEnabled ? <Music className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {config.musicEnabled ? 'Nhạc nền: Bật' : 'Nhạc nền: Tắt'}
            </button>
          </div>
        </div>

        {/* Custom Banner Greeting Override */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyPatch(
              { customGreeting: greetingDraft },
              'greeting',
              greetingDraft.trim() ? 'Đã lưu lời chúc tùy chỉnh trên Banner!' : 'Đã đặt lại lời chúc mặc định theo lễ!',
            );
          }}
          className="flex flex-col gap-2.5 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-end"
        >
          <label className="flex-1 space-y-1">
            <span className="block text-xs font-bold text-[var(--text-secondary)]">
              Lời chúc tùy chỉnh trên Hero &amp; trang Đăng nhập (để trống nếu muốn tự động đếm ngược ngày lễ)
            </span>
            <input
              type="text"
              maxLength={140}
              value={greetingDraft}
              onChange={(e) => setGreetingDraft(e.target.value)}
              placeholder={activeHoliday ? activeHoliday.defaultGreeting : 'Ví dụ: Chúc mừng năm mới 2027 · Bứt phá TOEIC 800+!'}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-base)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
            />
          </label>
          <div className="flex items-center gap-2">
            {greetingDraft && (
              <button
                type="button"
                onClick={() => {
                  setGreetingDraft('');
                  applyPatch({ customGreeting: '' }, 'greeting-clear', 'Đã khôi phục câu đếm ngược mặc định');
                }}
                className="h-10 rounded-xl border border-[var(--border)] px-3 text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Đặt lại mặc định
              </button>
            )}
            <button
              type="submit"
              disabled={savingMode !== null}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 text-xs sm:text-sm font-bold text-white hover:bg-[var(--brand-hover)] cursor-pointer"
            >
              {savingMode === 'greeting' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Lưu lời chúc
            </button>
          </div>
        </form>
      </section>

      {/* 2027 Holiday Themes Catalog Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-[var(--text-primary)]">
            Bộ sưu tập 8 Chủ đề Dịp lễ (2026 – 2027)
          </h3>
          <span className="text-xs text-[var(--text-muted)]">
            Bấm “Kích hoạt ngay” để đổi giao diện toàn trang ngay lập tức
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {HOLIDAYS_2027.map((h) => {
            const isManualSelected = config.mode === h.id;
            const isCurrentlyRendered = activeHoliday?.id === h.id;
            const preview = paletteVars(h.palette, 'light');

            return (
              <div
                key={h.id}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--bg-card)] transition-all ${
                  isCurrentlyRendered
                    ? 'border-[var(--brand)] ring-2 ring-[var(--brand-light)] shadow-md'
                    : 'border-[var(--border)] hover:shadow-sm'
                }`}
              >
                <div>
                  {/* Live Gradient Preview Header */}
                  <div className="relative p-4 text-white" style={{ backgroundImage: `linear-gradient(135deg, ${preview['--hero-a']}, ${preview['--hero-b']}, ${preview['--hero-c']})` }}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-2xl leading-none">{h.emoji}</span>
                      {isCurrentlyRendered && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-xs">
                          <Check className="h-3 w-3" />
                          {isManualSelected ? 'Đang bật thủ công' : 'Đang bật (Tự động)'}
                        </span>
                      )}
                    </div>
                    <h4 className="mt-3 text-sm font-extrabold leading-snug">{h.name}</h4>
                    <p className="mt-0.5 text-[11px] font-semibold text-white/80">{h.dateLabel}</p>
                  </div>

                  {/* Swatches & Description */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">Bảng màu:</span>
                      {h.palette.colors.map((c, idx) => (
                        <span
                          key={idx}
                          title={c}
                          className="h-4 w-4 rounded-full border border-black/10"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{h.description}</p>
                  </div>
                </div>

                <div className="border-t border-[var(--border)] p-3 bg-[var(--bg-subtle)]/40">
                  <button
                    type="button"
                    disabled={savingMode !== null || isManualSelected}
                    onClick={() =>
                      applyPatch({ mode: h.id as HolidayMode }, h.id, `Đã kích hoạt chủ đề "${h.name}" cho toàn trang!`)
                    }
                    className={`w-full h-9 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      isManualSelected
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-default'
                        : 'bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--brand)] hover:text-[var(--brand-text)]'
                    }`}
                  >
                    {savingMode === h.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isManualSelected ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Đang kích hoạt
                      </>
                    ) : (
                      'Kích hoạt ngay'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <AdminMusicManager config={config} onChange={setConfig} />
    </div>
  );
}

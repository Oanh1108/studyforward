"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCircle2, Clock, Gamepad2, Loader2, Plus, RefreshCw } from 'lucide-react';
import { myVocabApi, type MyVocabularyWord } from '@/lib/myVocabApi';
import { useAuth } from '@/lib/authContext';
import { getLanguageInfo } from '@/lib/languages';
import { buildQueue, forecast, overview } from '@/lib/vocabulary/srs';
import { Select } from '@/components/ui/Select';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { SrsSession } from './SrsSession';

const SIZES = [10, 20, 50, 0];
const SIZE_KEY = 'srs:size';
const card = 'rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]';
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function SrsView() {
  const { currentLanguage } = useAuth();
  const [words, setWords] = useState<MyVocabularyWord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [folder, setFolder] = useState('all');
  const [size, setSize] = useState(20);
  const [session, setSession] = useState<{ kind: 'due' | 'new'; words: MyVocabularyWord[]; run: number } | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const list = await myVocabApi.getMyWords({ language: currentLanguage });
      setWords(list);
      return list;
    } catch {
      setFailed(true);
      return null;
    }
  }, [currentLanguage]);

  useEffect(() => {
    setWords(null);
    setFolder('all');
    setSession(null);
    load();
  }, [load]);

  useEffect(() => {
    const saved = window.localStorage.getItem(SIZE_KEY);
    if (saved !== null && SIZES.includes(Number(saved))) setSize(Number(saved));
  }, []);
  const chooseSize = (value: number) => {
    setSize(value);
    try {
      window.localStorage.setItem(SIZE_KEY, String(value));
    } catch {
      /* not remembered, still applied */
    }
  };

  const folders = useMemo(() => {
    const names = new Map<string, string>();
    for (const w of words ?? []) names.set(w.folderId == null ? 'none' : String(w.folderId), w.folderId == null ? 'Chưa phân loại' : w.listName || 'Thư mục');
    return [...names].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [words]);

  const inFolder = useCallback(
    (list: MyVocabularyWord[]) => (folder === 'all' ? list : list.filter((w) => (w.folderId == null ? 'none' : String(w.folderId)) === folder)),
    [folder],
  );

  const start = (kind: 'due' | 'new', list: MyVocabularyWord[]) => {
    const queue = buildQueue(inFolder(list), kind, size, new Date());
    setSession(queue.length ? { kind, words: queue, run: Date.now() } : null);
  };

  const backToOverview = () => {
    setSession(null);
    // give the last answers a moment to reach the server before counting again
    setTimeout(load, 600);
  };

  const now = new Date();
  const shown = inFolder(words ?? []);
  const counts = overview(shown, now);
  const week = forecast(shown, now);
  const busiest = Math.max(1, ...week.map((d) => d.count));
  const nextDay = week.findIndex((d, i) => i > 0 && d.count > 0);
  const folderName = folder === 'all' ? 'Tất cả thư mục' : folders.find((f) => f.value === folder)?.label ?? '';

  if (session) {
    return (
      <SrsSession
        key={session.run}
        words={session.words}
        title={`${session.kind === 'new' ? 'Từ mới' : 'Từ đến hạn'} · ${folderName}`}
        language={currentLanguage}
        onExit={backToOverview}
        onAgain={async () => {
          const list = await load();
          if (list) start(session.kind, list);
        }}
      />
    );
  }

  return (
    <div className="w-full animate-fade-up space-y-5 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">Ôn tập ngắt quãng</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Nhắc lại đúng lúc trước khi bạn quên · {getLanguageInfo(currentLanguage).name}</p>
        </div>
        <Link href="/vocabulary/review?mode=game" className={`inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-text)] ${focusRing}`}>
          <Gamepad2 className="h-4 w-4" aria-hidden="true" /> Ôn bằng trò chơi
        </Link>
      </header>

      {failed ? (
        <div role="alert" className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
          <p className="text-sm font-semibold text-[var(--text-primary)]">Chưa tải được từ vựng của bạn. Kiểm tra mạng rồi thử lại.</p>
          <button type="button" onClick={load} className={primaryButton}><RefreshCw className="h-4 w-4" /> Thử lại</button>
        </div>
      ) : words === null ? (
        <div role="status" aria-label="Đang tải" className={`${card} flex justify-center p-16`}>
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand)]" />
        </div>
      ) : words.length === 0 ? (
        <div className={`${card} p-6 md:p-8 space-y-6`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-[var(--brand)] flex items-center justify-center shrink-0">
                <BookOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Bắt đầu kích hoạt trí nhớ dài hạn (SRS)
                </h2>
                <p className="mt-1 max-w-xl text-sm text-[var(--text-secondary)]">
                  Chỉ cần thêm 5–10 từ đầu tiên vào sổ từ, hệ thống sẽ tự tính thời điểm vàng để nhắc bạn ôn lại trước khi quên.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link href="/study-board" className={quietButton}>
                Mở Bảng học từ
              </Link>
              <Link href="/vocabulary" className={primaryButton}>
                <Plus className="h-4 w-4" /> Thêm từ vựng
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-[var(--border)]">
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-[var(--brand-text)] uppercase">Bước 1</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">Thêm từ mới hoặc nhập Excel</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">Lưu từ vựng bạn gặp trong bài học hoặc đề thi.</div>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase">Bước 2</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">Ôn tập 5–10 phút mỗi ngày</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">Đánh giá mức độ nhớ để thuật toán FSRS xếp lịch tối ưu.</div>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase">Bước 3</div>
              <div className="font-bold text-sm text-[var(--text-primary)] mt-1">Giãn lịch tự động</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">Từ đã thuộc sẽ giãn ra 7 ngày, 30 ngày — không tốn công ôn thừa.</div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <section className={`${card} flex flex-wrap items-center justify-between gap-4 p-6 md:p-8`}>
            {counts.due > 0 ? (
              <>
                <div>
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-light)] px-3 py-1 text-xs font-bold text-[var(--brand-text)]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Đến hạn hôm nay
                  </p>
                  <p className="mt-3 text-[var(--text-secondary)]">
                    <span className="mr-2 text-5xl font-black tabular-nums text-[var(--text-primary)]">{counts.due}</span>từ cần ôn
                  </p>
                </div>
                <button type="button" onClick={() => start('due', words)} className={`${primaryButton} !px-8`}>
                  Ôn ngay {size > 0 && counts.due > size ? `${size} từ` : ''} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <div>
                <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Xong việc hôm nay
                </p>
                <h2 className="mt-3 text-xl font-extrabold text-[var(--text-primary)]">Không còn từ nào cần ôn</h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {nextDay > 0
                    ? `Lần ôn tiếp theo ${nextDay === 1 ? 'vào ngày mai' : `sau ${nextDay} ngày`} với ${week[nextDay].count} từ.`
                    : counts.fresh > 0
                      ? 'Học vài từ mới để bắt đầu lịch ôn.'
                      : 'Chưa có lịch ôn nào trong 7 ngày tới.'}
                </p>
              </div>
            )}
            {counts.fresh > 0 && (
              <button type="button" onClick={() => start('new', words)} className={quietButton}>
                <BookOpen className="h-4 w-4" aria-hidden="true" /> Học từ mới ({size > 0 ? Math.min(size, counts.fresh) : counts.fresh})
              </button>
            )}
          </section>

          <dl className="grid grid-cols-3 gap-3">
            {[
              { label: 'Từ mới', value: counts.fresh },
              { label: 'Đang học', value: counts.learning },
              { label: 'Đã thuộc', value: counts.mastered },
            ].map((s) => (
              <div key={s.label} className={`${card} p-4`}>
                <dt className="text-xs font-semibold text-[var(--text-muted)]">{s.label}</dt>
                <dd className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">{s.value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <section aria-label="Lịch ôn 7 ngày tới" className={`${card} p-5`}>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Lịch ôn 7 ngày tới</h2>
              <ol className="mt-4 grid grid-cols-7 gap-2">
                {week.map((d, i) => (
                  <li key={d.date.toISOString()} className="flex flex-col items-center gap-1.5">
                    <span className="text-xs font-bold tabular-nums text-[var(--text-secondary)]">{d.count}</span>
                    <span className="flex h-20 w-full max-w-8 items-end overflow-hidden rounded-lg bg-[var(--bg-subtle)]" aria-hidden="true">
                      <span className={`block w-full rounded-lg ${i === 0 ? 'bg-[var(--brand)]' : 'bg-[var(--brand)]/35'}`} style={{ height: `${(d.count / busiest) * 100}%` }} />
                    </span>
                    <span className={`whitespace-nowrap text-[11px] ${i === 0 ? 'font-bold text-[var(--brand-text)]' : 'text-[var(--text-muted)]'}`}>{i === 0 ? 'Nay' : WEEKDAYS[d.date.getDay()]}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section aria-label="Thiết lập phiên ôn" className={`${card} space-y-4 p-5`}>
              <div>
                <h2 className="mb-2 text-sm font-bold text-[var(--text-primary)]">Số từ mỗi phiên</h2>
                <div role="group" aria-label="Số từ mỗi phiên" className="flex flex-wrap gap-2">
                  {SIZES.map((s) => (
                    <button key={s} type="button" aria-pressed={size === s} onClick={() => chooseSize(s)} className={`min-h-10 rounded-full px-4 text-sm font-bold ${focusRing} ${size === s ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'}`}>
                      {s === 0 ? 'Tất cả' : s}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h2 className="mb-2 text-sm font-bold text-[var(--text-primary)]">Thư mục</h2>
                <Select
                  value={folder}
                  onChange={(v) => setFolder(String(v))}
                  options={[{ value: 'all', label: 'Tất cả thư mục' }, ...folders]}
                  ariaLabel="Chọn thư mục để ôn"
                  variant="filter"
                  className="w-full"
                />
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

"use client";

/** The reading tab: news in English (Global Voices, shown with its credit) or a text the learner pastes. */

import React, { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Clapperboard, ExternalLink, Languages, Loader2, RefreshCw } from 'lucide-react';
import { myVocabApi } from '@/lib/myVocabApi';
import { newsApi, type NewsArticle } from '@/lib/newsApi';
import { errorMessage } from '@/lib/errors';
import { bareWord } from '@/lib/dictation/words';
import { useSessionState } from '@/lib/sessionState';
import { pastedParagraphs, readMinutes, splitSentences } from '@/lib/entertainment/reading';
import { WordCard } from './SubtitleTab';
import { card, focusRing, primary, quiet } from './ui';

/** What is being read: an article of the feed by its address, or the learner's own text. */
type Open = { id: string } | { text: string } | null;
const sanitizeOpen = (raw: unknown): Open | undefined => {
  if (raw === null) return null;
  const v = raw as { id?: unknown; text?: unknown } | undefined;
  if (typeof v?.id === 'string') return { id: v.id };
  return typeof v?.text === 'string' ? { text: v.text } : undefined;
};

const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '');

/** Cover thumbnail for an article; hides itself cleanly if the remote image fails to load. */
function CoverImage({ src, className, zoomOnHover }: { src?: string; className: string; zoomOnHover?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return null;
  return (
    <div className={`overflow-hidden bg-[var(--bg-subtle)] ${className}`}>
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        className={`h-full w-full object-cover ${zoomOnHover ? 'transition-transform duration-300 group-hover:scale-[1.02]' : ''}`}
      />
    </div>
  );
}

/** Paragraphs to read: tap a word for its meaning, or ask for a paragraph in Vietnamese. */
function Reader({ title, meta, image, paragraphs, credit, onBack }: { title: string; meta: string; image?: string; paragraphs: string[]; credit?: ReactNode; onBack: () => void }) {
  const [picked, setPicked] = useState<{ word: string; sentence: string; at: string } | null>(null);
  const [vietnamese, setVietnamese] = useState<Record<number, { text?: string; error?: string }>>({});

  const translate = async (i: number) => {
    setVietnamese((all) => ({ ...all, [i]: {} }));
    try {
      const sentences = splitSentences(paragraphs[i]);
      const done: string[] = [];
      for (let from = 0; from < sentences.length; from += 60) done.push(...(await myVocabApi.translateLines(sentences.slice(from, from + 60))).translations);
      setVietnamese((all) => ({ ...all, [i]: { text: done.join(' ') } }));
    } catch (e) {
      setVietnamese((all) => ({ ...all, [i]: { error: errorMessage(e, 'Chưa dịch được. Thử lại sau ít phút.') } }));
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3 pb-28">
      <button type="button" onClick={onBack} className={quiet}><ArrowLeft className="h-4 w-4" aria-hidden /> Bài khác</button>
      <article className={`${card} space-y-4 p-5 sm:p-7`}>
        <header className="space-y-1.5 border-b border-[var(--border)] pb-4">
          <h1 lang="en" className="text-2xl font-black leading-snug text-[var(--text-primary)]">{title}</h1>
          <p className="text-sm text-[var(--text-muted)]">{meta}</p>
          {credit}
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Bấm vào một từ để tra nghĩa và lưu lại.</p>
        </header>
        <CoverImage src={image} className="aspect-[16/9] w-full rounded-xl" />
        {paragraphs.map((paragraph, i) => {
          const vi = vietnamese[i];
          return (
            <div key={i} className="space-y-1">
              <p lang="en" className="text-[17px] leading-8 text-[var(--text-primary)]">
                {splitSentences(paragraph).map((sentence, s) => (
                  <React.Fragment key={s}>
                    {sentence.split(' ').map((token, t) => {
                      const at = `${i}:${s}:${t}`;
                      return (
                        <React.Fragment key={t}>
                          <button type="button" onClick={() => { const word = bareWord(token); if (word) setPicked({ word, sentence, at }); }} className={`cursor-pointer rounded text-left hover:bg-amber-500/25 ${focusRing} ${picked?.at === at ? 'bg-amber-500/30' : ''}`}>
                            {token}
                          </button>{' '}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                ))}
              </p>
              {vi?.text ? (
                <p className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-[15px] leading-7 text-[var(--text-secondary)]">{vi.text}</p>
              ) : vi && !vi.error ? (
                <p role="status" className="flex items-center gap-2 text-sm text-[var(--text-muted)]"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Đang dịch...</p>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => void translate(i)} className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${focusRing}`}>
                    <Languages className="h-3.5 w-3.5" aria-hidden /> {vi?.error ? 'Dịch lại' : 'Dịch đoạn này'}
                  </button>
                  {vi?.error && <span role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{vi.error}</span>}
                </div>
              )}
            </div>
          );
        })}
      </article>
      {picked && (
        <div className="sticky bottom-20 z-10 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-xl md:bottom-4">
          <WordCard key={picked.at} word={picked.word} sentence={picked.sentence} onClose={() => setPicked(null)} />
        </div>
      )}
    </div>
  );
}

export function NewsView({ switcher, note }: { switcher: ReactNode; note: ReactNode }) {
  const [open, setOpen, restored] = useSessionState<Open>('entertainment:article', null, sanitizeOpen);
  const [articles, setArticles] = useState<NewsArticle[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [text, setText] = useState('');

  const load = useCallback(() => {
    newsApi.latest().then(setArticles, (e) => setFailure(errorMessage(e, 'Chưa lấy được báo. Thử lại sau ít phút.')));
  }, []);
  useEffect(() => load(), [load]);

  const show = (next: Open) => {
    setOpen(next);
    window.scrollTo(0, 0);
  };

  if (!restored) return null;

  if (open && 'text' in open) {
    const paragraphs = pastedParagraphs(open.text);
    return <Reader key="own" title="Bài của bạn" meta={`${readMinutes(paragraphs)} phút đọc`} paragraphs={paragraphs} onBack={() => show(null)} />;
  }
  const article = open && articles?.find((a) => a.id === open.id);
  if (article) {
    return (
      <Reader
        key={article.id}
        title={article.title}
        meta={[article.author, day(article.date), `${readMinutes(article.paragraphs)} phút đọc`].filter(Boolean).join(' · ')}
        image={article.image}
        paragraphs={article.paragraphs}
        credit={
          // the licence asks for the author, the source, a link back and its name
          <p className="text-xs text-[var(--text-muted)]">
            Nguồn: <a href={article.url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 font-bold text-[var(--brand-text)] underline ${focusRing}`}>Global Voices <ExternalLink className="h-3 w-3" aria-hidden /></a>
            {' · '}giấy phép <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer" className={`underline ${focusRing}`}>CC BY 3.0</a>
          </p>
        }
        onBack={() => show(null)}
      />
    );
  }

  return (
    <div className="w-full space-y-4 pb-28">
      <header className={`${card} space-y-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl font-black text-[var(--text-primary)]"><Clapperboard className="h-6 w-6 text-[var(--brand-text)]" aria-hidden /> Góc giải trí</h1>
          {switcher}
        </div>
        <p className="text-sm text-[var(--text-secondary)]">Đọc báo tiếng Anh, bấm vào từ chưa biết để tra. Bạn cũng có thể dán một bài mình thích vào đây.</p>
        {note}
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { show({ text }); setText(''); } }} className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={text ? 5 : 1} aria-label="Dán bài tiếng Anh" placeholder="Dán nội dung bài báo tiếng Anh..." className={`min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2.5 text-sm text-[var(--text-primary)] ${focusRing}`} />
          <button type="submit" disabled={!text.trim()} className={`${primary} !min-h-11`}>Đọc bài này</button>
        </form>
      </header>

      {!articles ? (
        failure ? (
          <div className={`${card} flex flex-col items-center gap-3 p-8 text-center`}>
            <p role="alert" className="text-sm font-semibold text-[var(--text-primary)]">{failure}</p>
            <button type="button" onClick={() => { setFailure(null); load(); }} className={primary}><RefreshCw className="h-4 w-4" aria-hidden /> Thử lại</button>
          </div>
        ) : (
          <p role="status" className="flex items-center justify-center gap-2 p-10 text-sm font-semibold text-[var(--text-secondary)]"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Đang lấy báo mới...</p>
        )
      ) : (
        <ul aria-label="Bài báo mới" className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {articles.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => show({ id: a.id })} className={`${card} group flex h-full w-full cursor-pointer flex-col overflow-hidden !rounded-2xl text-left hover:border-[var(--brand)] ${focusRing}`}>
                <CoverImage src={a.image} className="aspect-[16/9] w-full shrink-0" zoomOnHover />
                <div className="flex flex-1 flex-col gap-2 p-4">
                  {a.topics.length > 0 && (
                    <span className="flex flex-wrap gap-1">
                      {a.topics.map((t) => <span key={t} className="rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-[11px] font-bold text-[var(--brand-text)]">{t}</span>)}
                    </span>
                  )}
                  <span lang="en" className="text-base font-extrabold leading-snug text-[var(--text-primary)]">{a.title}</span>
                  {a.summary && <span lang="en" className="line-clamp-3 text-sm text-[var(--text-secondary)]">{a.summary}</span>}
                  <span className="mt-auto text-xs font-semibold text-[var(--text-muted)]">{[a.author, day(a.date), `${readMinutes(a.paragraphs)} phút đọc`].filter(Boolean).join(' · ')}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

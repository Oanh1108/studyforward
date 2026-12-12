"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Download, Headphones, Lightbulb, Loader2 } from 'lucide-react';
import { libraryApi, type ListeningLesson } from '@/lib/libraryApi';
import { computeDictationDiff } from '@/lib/listening/dictationDiff';
import { errorMessage } from '@/lib/errors';
import { focusRing, primaryButton, quietButton } from './PracticeParts';
import { CheckedTextarea } from './CheckedTextarea';
import { useTypingHint } from './useTypingHint';

const lines = (l: ListeningLesson) => l.transcript.split('\n').map((s) => s.trim()).filter(Boolean);

function Lesson({ lesson, onBack }: { lesson: ListeningLesson; onBack: () => void }) {
  const sentences = useMemo(() => lines(lesson), [lesson]);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState(false);
  const [scores, setScores] = useState<number[]>([]);
  const [showAll, setShowAll] = useState(false);

  const current = sentences[index];
  const hint = useTypingHint(index, current ?? '', typed);
  const result = checked && current ? computeDictationDiff(current, typed) : null;
  const done = sentences.length > 0 && index >= sentences.length;
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const check = () => {
    if (!current) return;
    setScores((s) => [...s, computeDictationDiff(current, typed).accuracy]);
    setChecked(true);
  };
  const next = () => {
    setIndex((i) => i + 1);
    setTyped('');
    setChecked(false);
  };

  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className={`inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${focusRing}`}>
        <ArrowLeft className="h-4 w-4" /> Danh sách bài
      </button>
      <header>
        <h2 className="text-xl font-extrabold text-[var(--text-primary)]">{lesson.title}</h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{[lesson.level, lesson.category].filter(Boolean).join(' · ')}</p>
        {lesson.description && <p className="mt-2 text-sm text-[var(--text-secondary)]">{lesson.description}</p>}
      </header>

      <audio controls preload="metadata" src={lesson.audioUrl} className="w-full" />

      {lesson.fileUrl && (
        <a href={lesson.fileUrl} target="_blank" rel="noopener noreferrer" download className={`${quietButton} w-fit`}>
          <Download className="h-4 w-4" /> {lesson.fileName || 'Tải file đính kèm'}
        </a>
      )}

      {sentences.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-sm text-[var(--text-muted)]">Bài này chưa có lời thoại để chép. Bạn có thể nghe audio ở trên.</p>
      ) : done ? (
        <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-6 text-center">
          <p className="text-3xl font-extrabold text-[var(--brand-text)]">{average}%</p>
          <p className="text-sm text-[var(--text-secondary)]">Độ chính xác trung bình của {sentences.length} câu.</p>
          <button type="button" className={primaryButton} onClick={() => { setIndex(0); setScores([]); setTyped(''); setChecked(false); }}>Làm lại</button>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
          <p className="text-xs font-bold text-[var(--text-muted)]">Câu {index + 1} / {sentences.length}. Nghe audio rồi gõ lại câu này.</p>
          <CheckedTextarea
            id="teacher-answer"
            value={typed}
            onChange={setTyped}
            target={current ?? ''}
            disabled={checked}
            rows={3}
            box="px-4 py-3 text-sm"
            wrapper="min-h-24"
            placeholder="Gõ câu bạn nghe được..."
          />
          {!checked && (
            <div>
              <button type="button" onClick={hint.ask} disabled={hint.done} className={quietButton}>
                <Lightbulb className="h-4 w-4" /> {hint.label}
              </button>
              {hint.line}
            </div>
          )}
          {result ? (
            <div className="space-y-2">
              <p className="flex flex-wrap gap-1.5 text-sm">
                {result.items.map((w, i) => (
                  <span key={i} className={w.status === 'correct' ? 'text-emerald-600' : w.status === 'extra' ? 'text-amber-600 line-through' : 'text-red-500 font-bold'}>
                    {w.status === 'extra' ? w.userWord : w.expectedWord}
                  </span>
                ))}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">Đúng {result.accuracy}% ({result.correctWords}/{result.totalWords} từ)</p>
              <button type="button" className={primaryButton} onClick={next}>{index + 1 < sentences.length ? 'Câu tiếp' : 'Xem kết quả'}</button>
            </div>
          ) : (
            <button type="button" className={primaryButton} disabled={!typed.trim()} onClick={check}>
              <Check className="h-4 w-4" /> Kiểm tra
            </button>
          )}
        </div>
      )}

      {sentences.length > 0 && (
        <div>
          <button type="button" className={`text-sm font-semibold text-[var(--brand-text)] ${focusRing}`} onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Ẩn lời thoại' : 'Xem toàn bộ lời thoại'}
          </button>
          {showAll && <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[var(--text-primary)]">{sentences.map((s, i) => <li key={i}>{s}</li>)}</ol>}
        </div>
      )}
    </div>
  );
}

/** The listening lessons the teacher (admin) added: listen, type each sentence, check, download the attached file. */
export function TeacherLessons() {
  const [lessons, setLessons] = useState<ListeningLesson[] | null>(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    libraryApi.listeningLessons().then(setLessons).catch((e) => { setError(errorMessage(e, 'Không tải được danh sách bài.')); setLessons([]); });
  }, []);

  if (lessons === null) return <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" /></div>;
  const open = lessons.find((l) => l.id === openId);
  if (open) return <Lesson key={open.id} lesson={open} onBack={() => setOpenId(null)} />;
  if (error) return <p className="text-sm text-red-500">{error}</p>;
  if (lessons.length === 0) return <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--text-muted)]">Chưa có bài nào của giáo viên.</p>;

  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {lessons.map((l) => (
        <li key={l.id}>
          <button type="button" onClick={() => setOpenId(l.id)} className={`flex h-full w-full flex-col gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 text-left transition-colors hover:border-[var(--brand)] ${focusRing}`}>
            <span className="flex items-center gap-2 text-xs font-bold text-[var(--text-muted)]"><Headphones className="h-3.5 w-3.5" /> {[l.level, l.category].filter(Boolean).join(' · ')}</span>
            <span className="text-sm font-extrabold text-[var(--text-primary)]">{l.title}</span>
            {l.description && <span className="line-clamp-2 text-xs text-[var(--text-secondary)]">{l.description}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

"use client";

import React, { useEffect, useRef } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { corrections, spokenTurns, type Conversation, type Scenario } from '@/lib/communication/conversation';
import { useT } from '@/lib/i18n/useT';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';

export function ConversationSummary({
  scenario,
  conversation,
  onContinue,
  onRestart,
  onExit,
}: {
  scenario: Scenario;
  conversation: Conversation;
  onContinue: () => void;
  onRestart: () => void;
  onExit: () => void;
}) {
  const t = useT();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const fixes = corrections(conversation);
  const stats = [
    { label: t('Số câu bạn nói'), value: spokenTurns(conversation) },
    { label: t('Nhiệm vụ đạt'), value: `${conversation.goals.length}/3` },
    { label: t('XP nhận được'), value: `+${conversation.xp}` },
  ];

  return (
    <section aria-labelledby="chat-summary" className="mx-auto w-full max-w-3xl animate-fade-up space-y-6 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 md:p-8">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <div>
          <h2 id="chat-summary" ref={headingRef} tabIndex={-1} className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] outline-none">
            {t('Tổng kết buổi trò chuyện')}
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">{t(scenario.title)} · {scenario.level}</p>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-[var(--bg-subtle)] p-3 md:p-4">
            <dt className="text-xs font-semibold text-[var(--text-muted)]">{s.label}</dt>
            <dd className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div>
        <h3 className="text-sm font-bold text-[var(--text-primary)]">{t('Câu nên nói lại cho tự nhiên ({count})', { count: fixes.length })}</h3>
        {fixes.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{t('Chưa có câu nào cần chỉnh.')}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {fixes.map((m) => (
              <li key={m.id} className="rounded-2xl border border-[var(--border)] p-4 text-sm">
                <p className="text-[var(--text-muted)] line-through">{m.text}</p>
                <p className="mt-1 font-bold text-[var(--brand-text)]">{m.feedback.correction}</p>
                {m.feedback.tip && <p className="mt-1 text-[var(--text-secondary)]">{m.feedback.tip}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
        <button type="button" onClick={onContinue} className={`rounded-full px-3 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-text)] ${focusRing}`}>
          {t('Nói tiếp cuộc này')}
        </button>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onRestart} className={quietButton}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t('Luyện lại')}
          </button>
          <button type="button" onClick={onExit} className={primaryButton}>{t('Chọn tình huống khác')}</button>
        </div>
      </div>
    </section>
  );
}

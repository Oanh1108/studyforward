"use client";

import React from 'react';
import { parseInline, parseMarkdown } from '@/lib/tutor/markdown';

const inline = (text: string) =>
  parseInline(text).map((p, i) => {
    if (p.type === 'bold') return <strong key={i}>{p.text}</strong>;
    if (p.type === 'italic') return <em key={i}>{p.text}</em>;
    if (p.type === 'code') return <code key={i} className="rounded bg-[var(--bg-muted)] px-1 font-mono text-[0.9em]">{p.text}</code>;
    if (p.type === 'link') return <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="text-[var(--brand-text)] underline">{p.text}</a>;
    return <React.Fragment key={i}>{p.text}</React.Fragment>;
  });

export function ChatMarkdown({ text }: { text: string }) {
  return (
    <div className="space-y-2 break-words text-sm leading-relaxed">
      {parseMarkdown(text).map((b, i) => {
        if (b.type === 'heading') return <p key={i} className={`font-extrabold ${b.level <= 2 ? 'text-base' : ''}`}>{inline(b.text)}</p>;
        if (b.type === 'code') return <pre key={i} className="overflow-x-auto rounded-xl bg-[var(--bg-muted)] p-3 font-mono text-xs">{b.text}</pre>;
        if (b.type === 'quote') return <blockquote key={i} className="whitespace-pre-wrap border-l-[3px] border-[var(--brand)] pl-3 text-[var(--text-secondary)]">{inline(b.text)}</blockquote>;
        if (b.type === 'list') {
          const items = b.items.map((item, j) => <li key={j}>{inline(item)}</li>);
          return b.ordered ? <ol key={i} start={b.start} className="list-decimal space-y-1 pl-5">{items}</ol> : <ul key={i} className="list-disc space-y-1 pl-5">{items}</ul>;
        }
        if (b.type === 'table') {
          return (
            <div key={i} className="overflow-x-auto">
              <table className="min-w-full border-collapse text-left text-[13px]">
                <thead><tr>{b.head.map((c, j) => <th key={j} className="border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-bold">{inline(c)}</th>)}</tr></thead>
                <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k} className="border border-[var(--border)] px-2.5 py-1.5 align-top">{inline(c)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
        return <p key={i} className="whitespace-pre-wrap">{inline(b.text)}</p>;
      })}
    </div>
  );
}

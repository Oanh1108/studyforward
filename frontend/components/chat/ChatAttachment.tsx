"use client";

import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { tutorApi, type TutorAttachment } from '@/lib/tutorApi';

/** A file sent with a message: a thumbnail for a picture, a name tag for anything else. */
export function ChatAttachment({ file }: { file: TutorAttachment }) {
  const [src, setSrc] = useState(file.preview);
  const picture = file.mimeType.startsWith('image/');

  useEffect(() => {
    if (!picture || file.preview || !file.id) return;
    let current = true;
    tutorApi.file(file.id).then((f) => current && setSrc(`data:${f.mimeType};base64,${f.data}`), () => {});
    return () => {
      current = false;
    };
  }, [picture, file.id, file.preview]);

  if (picture && (file.preview || src)) {
    // eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing for the image optimiser to do
    return <img src={file.preview || src} alt={file.name} className="max-h-40 max-w-56 rounded-2xl border border-[var(--border)] object-contain" />;
  }
  return (
    <span className="inline-flex max-w-56 items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
      <FileText className="h-4 w-4 shrink-0 text-[var(--brand-text)]" aria-hidden />
      <span className="truncate">{file.name}</span>
    </span>
  );
}

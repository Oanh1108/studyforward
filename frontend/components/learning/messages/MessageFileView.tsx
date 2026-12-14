"use client";

import { useEffect, useState } from 'react';
import { Download, FileText, Loader2 } from 'lucide-react';
import { messagingApi, type MessageFileRef } from '@/lib/messagingApi';
import { toast } from '@/lib/toastStore';
import { focusRing } from '../dictation/PracticeParts';

const toBlob = (mimeType: string, data: string) => new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: mimeType });

/** Saves the file to the device. It is downloaded, never opened inside the app. */
async function save(file: MessageFileRef) {
  const { name, mimeType, data } = await messagingApi.file(file.id);
  const url = URL.createObjectURL(toBlob(mimeType, data));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A file in a message: the picture itself, or a name with a download button. */
export function MessageFileView({ file }: { file: MessageFileRef }) {
  const picture = file.mimeType.startsWith('image/');
  const [src, setSrc] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!picture) return;
    let current = true;
    messagingApi.file(file.id).then((f) => current && setSrc(`data:${f.mimeType};base64,${f.data}`), () => {});
    return () => {
      current = false;
    };
  }, [picture, file.id]);

  const download = async () => {
    setBusy(true);
    try {
      await save(file);
    } catch {
      toast.error('Chưa tải được tệp.');
    } finally {
      setBusy(false);
    }
  };

  if (picture) {
    return (
      <button type="button" onClick={download} title={`Tải ảnh ${file.name}`} className={`block cursor-pointer rounded-2xl ${focusRing}`}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing for the image optimiser to do
          <img src={src} alt={file.name} className="max-h-60 max-w-full rounded-2xl border border-[var(--border)] object-contain" />
        ) : (
          <span className="flex h-32 w-48 items-center justify-center rounded-2xl bg-[var(--bg-muted)]"><Loader2 className="h-5 w-5 animate-spin" aria-label="Đang tải ảnh" /></span>
        )}
      </button>
    );
  }
  return (
    <button type="button" onClick={download} disabled={busy} aria-label={`Tải tệp ${file.name}`} className={`flex max-w-full cursor-pointer items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand)] ${focusRing}`}>
      <FileText className="h-4 w-4 shrink-0 text-[var(--brand-text)]" aria-hidden="true" />
      <span className="truncate">{file.name}</span>
      {busy ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />}
    </button>
  );
}

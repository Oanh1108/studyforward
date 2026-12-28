"use client";

import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { useT } from '@/lib/i18n/useT';
import { toast } from '@/lib/toastStore';

// Where donations go. public/donate-qr.png encodes this same account, so change both together.
const ACCOUNT = { bank: 'TPBank', owner: 'DO KIEU OANH', number: '06775149999', shown: '0677 5149 999' };

/** A bank QR code and the account to type by hand. The money goes straight to the bank; the app records nothing. */
export function DonateDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ACCOUNT.number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // no clipboard on a plain http address
      toast.error(t('Chưa sao chép được. Bạn giữ vào số tài khoản để chọn nhé.'));
    }
  };

  return (
    <ModalDialog isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div role="dialog" aria-modal="true" aria-label={t('Ủng hộ StudyForward')} className="relative overflow-y-auto p-5 text-center">
        <button type="button" onClick={onClose} aria-label={t('Đóng')} className="absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        <h2 className="flex items-center justify-center gap-2 px-8 text-lg font-black text-[var(--brand-text)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/coffee-cup.svg" alt="" className="h-9 w-9 shrink-0 drop-shadow-[0_2px_3px_rgba(74,44,26,0.45)]" /> {t('Ủng hộ StudyForward')}
        </h2>
        <p className="mx-auto mt-1.5 max-w-xs text-sm text-[var(--text-secondary)]">{t('Cảm ơn bạn đã đồng hành và tiếp thêm động lực để StudyForward được duy trì và ngày càng hoàn thiện hơn.')}</p>

        {/* white in both themes: a scanner needs the light margin */}
        <div className="mx-auto mt-3 w-fit rounded-2xl border border-[var(--border)] bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/donate-qr.png" alt={t('Mã QR chuyển khoản đến {bank}, {owner}', { bank: ACCOUNT.bank, owner: ACCOUNT.owner })} width={680} height={680} className="h-[min(13rem,34dvh)] w-[min(13rem,34dvh)]" />
        </div>

        <dl className="mt-3 rounded-2xl bg-[var(--bg-subtle)] px-4 py-1 text-left">
          {[[t('Ngân hàng'), ACCOUNT.bank], [t('Chủ tài khoản'), ACCOUNT.owner]].map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] py-2">
              <dt className="text-xs text-[var(--text-muted)]">{label}</dt>
              <dd className="text-sm font-bold text-[var(--text-primary)]">{value}</dd>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 py-2">
            <div>
              <dt className="text-xs text-[var(--text-muted)]">{t('Số tài khoản')}</dt>
              <dd className="select-all text-base font-black tabular-nums text-[var(--brand-text)]">{ACCOUNT.shown}</dd>
            </div>
            <button type="button" onClick={copy} className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3 text-xs font-bold text-[var(--on-brand)] hover:bg-[var(--brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? t('Đã sao chép') : t('Sao chép')}
            </button>
          </div>
        </dl>

        <p className="mt-3 text-xs text-[var(--text-muted)]">{t('Ủng hộ là hoàn toàn tự nguyện. Mọi tính năng học vẫn dùng như nhau.')}</p>
      </div>
    </ModalDialog>
  );
}

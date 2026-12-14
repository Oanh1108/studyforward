"use client";

import { AudioLines, Loader2, Mic, PhoneOff, Volume2 } from 'lucide-react';
import { focusRing } from '../dictation/PracticeParts';
import type { useSpeechCapture } from '../useSpeechCapture';

/** What takes the place of the text box while talking hands-free: whose turn it is, and one big button. */
export function VoiceBar({ speech, voice, thinking, speaking, blocked, role }: {
  speech: ReturnType<typeof useSpeechCapture>;
  voice: { paused: boolean; tap: () => void; end: () => void };
  thinking: boolean;
  speaking: boolean;
  blocked: boolean;
  role: string;
}) {
  const listening = speech.isRecording;
  const [status, hint] = speaking
    ? [`${role} đang nói`, 'Bấm nút tròn nếu muốn ngắt lời.']
    : thinking
      ? [`${role} đang trả lời...`, '']
      : speech.isTranscribing
        ? [speech.modelStatus === 'loading' ? 'Đang tải bộ nhận giọng nói...' : 'Đang nghe lại câu của bạn...', '']
        : blocked
          ? ['Chưa gửi được', 'Bấm "Thử lại" ở trên để tiếp tục.']
          : voice.paused
            ? ['Đang tạm nghỉ', speech.error ?? 'Bấm nút tròn để nói tiếp.']
            : listening
              ? ['Mời bạn nói', 'Ngừng một chút là câu được gửi đi. Bấm nút tròn để gửi ngay.']
              : ['Chuẩn bị nghe...', ''];
  const busy = !speaking && (thinking || speech.isTranscribing || blocked);

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={voice.tap}
        disabled={busy}
        aria-label={listening ? 'Gửi câu vừa nói' : speaking ? 'Ngắt lời và nói' : 'Nói tiếp'}
        // the ring grows with the voice, to show the microphone is hearing it
        style={listening ? { boxShadow: `0 0 0 ${2 + speech.level * 12}px color-mix(in srgb, var(--brand) 25%, transparent)` } : undefined}
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-shadow duration-100 disabled:opacity-50 ${focusRing} ${listening ? 'bg-rose-600 text-white' : 'bg-[var(--brand)] text-[var(--text-inverse)]'}`}
      >
        {busy ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : speaking ? <Volume2 className="h-6 w-6 animate-pulse" aria-hidden="true" /> : listening ? <AudioLines className="h-6 w-6" aria-hidden="true" /> : <Mic className="h-6 w-6" aria-hidden="true" />}
      </button>
      <div role="status" className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-[var(--text-primary)]">{status}</p>
        {hint && <p className="text-xs text-[var(--text-secondary)]">{hint}</p>}
      </div>
      <button
        type="button"
        onClick={voice.end}
        aria-label="Kết thúc trò chuyện bằng giọng nói"
        className={`flex h-12 shrink-0 items-center gap-2 rounded-full border border-rose-300 px-4 text-sm font-bold text-rose-700 hover:bg-rose-500/10 dark:text-rose-300 ${focusRing}`}
      >
        <PhoneOff className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Kết thúc</span>
      </button>
    </div>
  );
}

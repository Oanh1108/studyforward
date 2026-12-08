/* On-device speech-to-text (Whisper) running in a Web Worker so the UI never freezes. */
import { pipeline, env } from '@huggingface/transformers';
import { errorMessage } from '@/lib/errors';

env.allowLocalModels = false;

interface WorkerScopeLike {
  postMessage: (message: unknown) => void;
  onmessage: ((event: MessageEvent) => void | Promise<void>) | null;
}

interface PipelineProgress {
  status?: string;
  progress?: number;
}

interface AsrOutput {
  text: string;
}

type AsrRecognizer = (
  audio: unknown,
  options?: { language?: string; task?: string; chunk_length_s?: number; stride_length_s?: number },
) => Promise<AsrOutput | AsrOutput[]>;

// whisper-tiny misheard quiet or muffled speech; base is the smallest model that reads it reliably.
const MODEL = 'onnx-community/whisper-base';
const ctx = self as unknown as WorkerScopeLike;

let recognizer: Promise<AsrRecognizer> | null = null;

const load = () => {
  if (!recognizer) {
    recognizer = (
      pipeline('automatic-speech-recognition', MODEL, {
        device: 'wasm',
        dtype: 'q8',
        progress_callback: (p: PipelineProgress) => {
          if (p?.status === 'progress' && typeof p.progress === 'number') {
            ctx.postMessage({ type: 'progress', progress: p.progress });
          }
        },
      }) as unknown as Promise<AsrRecognizer>
    ).catch((err) => {
      recognizer = null; // allow a retry
      throw err;
    });
  }
  return recognizer;
};

ctx.onmessage = async (event: MessageEvent) => {
  const { type, id, audio, language } = event.data;
  try {
    if (type === 'load') {
      await load();
      ctx.postMessage({ type: 'ready' });
    } else if (type === 'transcribe') {
      const asr = await load();
      // the model hears 30 seconds at a time: longer recordings are read in overlapping pieces
      const out = await asr(audio, { language, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
      ctx.postMessage({ type: 'result', id, text: Array.isArray(out) ? out.map((o: AsrOutput) => o.text).join(' ') : out.text });
    }
  } catch (err) {
    ctx.postMessage({ type: 'error', id, message: errorMessage(err, String(err)) });
  }
};

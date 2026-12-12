const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English', ko: 'Korean', ja: 'Japanese', zh: 'Chinese', th: 'Thai', vi: 'Vietnamese',
};

/** The message the speaker is answering, made safe to quote: one line, no quote marks, short. */
export function cleanContext(context?: string): string {
  return (context ?? '').replace(/[\r\n"“”]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
}

/**
 * The instruction for turning a recording into text. The speaker is often a learner, so the text must be what they
 * really said, mistakes included: a transcript that quietly fixes them hides exactly what they need to practise.
 * The message they are answering is offered only to choose between words that sound alike.
 */
export function buildTranscriptionPrompt(language: string, context?: string): string {
  const name = LANGUAGE_NAMES[language] || 'English';
  let prompt =
    `Transcribe the speech in this audio word for word, in ${name}. The speaker may be a language learner: write exactly what was said, ` +
    'including grammar mistakes, wrong word choices and mispronounced words as they sound. Never correct, complete, translate or improve it. ';
  const ref = cleanContext(context);
  if (ref) {
    prompt +=
      `For reference only, the speaker is replying to this message: "${ref}". Use it just to choose between words that sound alike, ` +
      'never to add words that were not said. ';
  }
  return prompt + 'Return only the transcript text. If there is no intelligible speech, return an empty string.';
}

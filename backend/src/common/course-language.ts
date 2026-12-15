/** The languages a learner can take a course in, as the AI prompts name them. */
export const COURSE_LANGUAGES = { en: 'English', th: 'Thai', ko: 'Korean', zh: 'Chinese', ja: 'Japanese' } as const;
export type CourseLanguage = keyof typeof COURSE_LANGUAGES;
export const COURSE_CODES = Object.keys(COURSE_LANGUAGES) as CourseLanguage[];

/**
 * The prompts are written for English. For another course the language is swapped in, and the model is told how to
 * write it: the learner may not read the script yet.
 */
export function inCourseLanguage(prompt: string, language: CourseLanguage = 'en'): string {
  if (language === 'en') return prompt;
  const name = COURSE_LANGUAGES[language];
  return `${prompt.replace(/English/g, name)}

The learner is studying ${name}, not English. Write everything in the target language in its own script, including JSON fields named "en", "word" and "correction". Where a field is named "ipa", put the romanization there. Answer in ${name} even when the learner writes English. Explanations and translations stay in Vietnamese.`;
}

/** The course named in a request's `language`, English when it is missing or unknown. */
export const courseOf = (value?: string): CourseLanguage => ((COURSE_CODES as string[]).includes(value ?? '') ? (value as CourseLanguage) : 'en');

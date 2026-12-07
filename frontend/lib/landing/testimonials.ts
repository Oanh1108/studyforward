export interface Testimonial {
  quote: string;
  name: string;
  /** Short context shown under the name, e.g. "Đạt 750 TOEIC sau 3 tháng". */
  detail?: string;
}

/**
 * Real learner quotes, added only with the learner's permission. While this list is empty the section is not
 * rendered at all, so the page never shows invented praise. Example entry:
 *   { quote: 'Gõ lại từng câu giúp mình nghe ra những âm hay bị nuốt.', name: 'Minh Anh', detail: 'Học 2 tháng' }
 */
export const TESTIMONIALS: Testimonial[] = [];

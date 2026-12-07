/**
 * Contact address shown on the legal pages and in the footer. Set NEXT_PUBLIC_CONTACT_EMAIL in the hosting
 * environment; when it is empty the contact link is simply not shown (no personal address is hard-coded).
 */
export const contactEmail: string = (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? '').trim();

/** Date the privacy policy and terms were last revised, shown on both pages. */
export const LEGAL_UPDATED = '4 tháng 12, 2026';

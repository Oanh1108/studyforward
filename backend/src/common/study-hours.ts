/**
 * Total study time is stored in hours. Rounding the stored value to a decimal or two loses (or inflates) the single
 * minutes practice is reported in, so it is kept to the exact minute and only rounded when shown.
 */
const minutesIn = (hours: number | null | undefined) => Math.round((hours || 0) * 60);

export const addStudyMinutes = (totalHours: number | null | undefined, minutes: number) => (minutesIn(totalHours) + minutes) / 60;

/** One decimal, never rounded up: 4 h 59 min is not yet 5 hours. */
export const shownHours = (totalHours: number | null | undefined) => Math.floor(minutesIn(totalHours) / 6) / 10;

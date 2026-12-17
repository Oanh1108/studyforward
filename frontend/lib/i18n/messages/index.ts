import type { Messages } from '../index.ts';
import { nav } from './nav.ts';
import { vocabulary } from './vocabulary.ts';
import { dashboard } from './dashboard.ts';
import { workspace } from './workspace.ts';

/** One file per area of the app, merged here. */
export const messages: Messages = { ...nav, ...vocabulary, ...dashboard, ...workspace };

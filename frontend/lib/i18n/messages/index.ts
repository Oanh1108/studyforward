import type { Messages } from '../index.ts';
import { nav } from './nav.ts';
import { vocabulary } from './vocabulary.ts';
import { dashboard } from './dashboard.ts';
import { workspace } from './workspace.ts';
import { profile } from './profile.ts';
import { studyTools } from './studyTools.ts';
import { practice } from './practice.ts';
import { extras } from './extras.ts';
import { communityMsgs } from './communityMsgs.ts';
import { studyExtras2 } from './studyExtras2.ts';
import { dictationSpeakingMsgs } from './dictationSpeakingMsgs.ts';
import { adminCoursesMsgs } from './adminCoursesMsgs.ts';
import { communicationGoals } from './communicationGoals.ts';

/** One file per area of the app, merged here. */
export const messages: Messages = {
  ...nav,
  ...vocabulary,
  ...dashboard,
  ...workspace,
  ...profile,
  ...studyTools,
  ...practice,
  ...extras,
  ...communityMsgs,
  ...studyExtras2,
  ...dictationSpeakingMsgs,
  ...adminCoursesMsgs,
  ...communicationGoals,
};

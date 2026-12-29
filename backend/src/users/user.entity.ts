import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum UserRole {
  ADMIN = 'admin',
  USER = 'user',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column({ nullable: true })
  password?: string;

  @Column({ unique: true, nullable: true })
  googleId?: string;

  @Column({ default: 600 })
  goal: number;

  @Column({ type: 'varchar', default: UserRole.USER })
  role: UserRole;

  @Column({ type: 'boolean', default: false })
  isLocked: boolean;

  /** Raised when the password changes: every login token signed before that stops working. */
  @Column({ type: 'int', default: 0 })
  tokenVersion: number;

  /** The learner's own choice to stay off the public leaderboard. */
  @Column({ type: 'boolean', default: false })
  hideFromLeaderboard: boolean;

  @Column({ type: 'varchar', length: 10, default: 'en' })
  currentLanguage: string;

  @Column({ type: 'varchar', nullable: true, default: '' })
  avatar: string;

  @Column({ type: 'varchar', nullable: true, default: '' })
  coverImage: string;

  @Column({ type: 'varchar', length: 30, default: 'B1 - Intermediate' })
  currentLevel: string;

  @Column({ type: 'int', default: 0 })
  streakDays: number;

  @Column({ type: 'int', default: 0 })
  todayMinutes: number;

  @Column({ type: 'int', default: 25 })
  dailyGoalMinutes: number;

  @Column({ type: 'float', default: 0 })
  totalHours: number;

  @Column({ type: 'int', default: 0 })
  xpPoints: number;

  /** Stars to spend on the character and pet (see companion/). Separate from xpPoints: spending never affects rank. */
  @Column({ type: 'int', default: 0 })
  stars: number;

  /** Minutes studied since the last whole star. */
  @Column({ type: 'int', default: 0 })
  starMinutes: number;

  @Column({ type: 'boolean', default: true })
  reminderEnabled: boolean;

  @Column({ type: 'varchar', length: 10, default: '20:30' })
  reminderTime: string;

  @Column({ type: 'varchar', length: 10, nullable: true, default: '' })
  lastActiveDate: string;

  @Column({ type: 'text', nullable: true, default: '' })
  vocabVisibilityConfig: string;

  /** Link of the picture the learner put beside the vocabulary study choices; empty for none. */
  @Column({ type: 'varchar', length: 2000, nullable: true, default: '' })
  studyCover: string;

  /** Link of the learner's own picture on the vocabulary folder banner; empty for the built-in look. */
  @Column({ type: 'varchar', length: 2000, nullable: true, default: '' })
  vocabBanner: string;

  @Column({ type: 'int', default: 7 })
  weeklyTargetDays: number;

  @Column({ type: 'varchar', length: 50, nullable: true, default: 'communication' })
  studyPurpose: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

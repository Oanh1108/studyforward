import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** One row per user: when their app last checked in, and whether it was on a study screen. */
@Entity('user_presence')
export class UserPresence {
  @PrimaryColumn({ type: 'int' })
  userId: number;

  @Index()
  @Column({ type: 'timestamptz' })
  lastSeenAt: Date;

  @Column({ type: 'boolean', default: false })
  studying: boolean;

  /** When the current visit began: a check-in after a gap longer than the online window starts a new one. */
  @Column({ type: 'timestamptz', nullable: true })
  sessionStartedAt: Date | null;
}

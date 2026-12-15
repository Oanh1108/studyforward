import { Column, Entity, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

/** By line ("time round:words"): the scores of the lines read, and the ones marked hard. */
export interface PracticeMarks {
  reads: Record<string, number | null>;
  hard: string[];
  /** Gap filling: whether the first try on a line was right. */
  fill?: Record<string, boolean>;
  /** The word quiz: the last finished attempt, and the best share of right answers so far (0-100). */
  quiz?: { right: number; total: number; best: number } | null;
}

/** What an account scored and marked while reading the lines of one video. */
@Entity('video_practice')
@Unique('UQ_video_practice', ['userId', 'videoId'])
export class VideoPractice {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_video_practice' })
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 11 })
  videoId: string;

  @Column({ type: 'jsonb' })
  marks: PracticeMarks;

  @UpdateDateColumn()
  updatedAt: Date;
}

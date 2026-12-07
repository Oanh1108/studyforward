import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

/** A video correcting a TOEIC test, added by an admin. It is either on YouTube or a video file at an address. */
@Entity('course_videos')
export class CourseVideo {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  /** Groups the playlist, e.g. "ETS 2024 Test 1". */
  @Column({ type: 'varchar', length: 100 })
  testName: string;

  /** TOEIC part 1-7; 0 for a video covering the whole test. */
  @Column({ type: 'int', default: 0 })
  part: number;

  @Column({ type: 'text', default: '' })
  description: string;

  @Column({ type: 'varchar', length: 11, nullable: true })
  youtubeId: string | null;

  @Column({ type: 'text', nullable: true })
  fileUrl: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

@Entity('course_video_watches')
@Unique(['userId', 'videoId'])
export class CourseVideoWatch {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column()
  userId: number;

  @Column()
  videoId: number;
}

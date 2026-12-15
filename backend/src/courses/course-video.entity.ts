import { Column, CreateDateColumn, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

export const VIDEO_KINDS = ['test', 'theory'] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];

/** A video correcting a TOEIC test, or teaching a topic, added by an admin. It is either on YouTube or a video file at an address. */
@Entity('course_videos')
export class CourseVideo {
  @PrimaryGeneratedColumn()
  id: number;

  /** The course this belongs to: each language has its own. */
  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  /** "test" corrects a test; "theory" is a lesson on a topic. */
  @Column({ type: 'varchar', length: 10, default: 'test' })
  kind: VideoKind;

  /** Groups the playlist: the test ("ETS 2024 Test 1"), or for theory the topic ("Ngữ pháp"). */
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

  /** A picture chosen for the grid; without one the video's own is shown. */
  @Column({ type: 'text', nullable: true })
  coverUrl: string | null;

  /** Read from the player; null until someone who may set it has loaded the video. */
  @Column({ type: 'int', nullable: true })
  durationSeconds: number | null;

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

/** Where an account stopped in a video it has not finished. */
@Entity('course_video_progress')
@Unique('UQ_course_video_progress', ['userId', 'videoId'])
export class CourseVideoProgress {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_course_video_progress' })
  id: number;

  @Column()
  userId: number;

  @Column()
  videoId: number;

  @Column({ type: 'int' })
  positionSeconds: number;

  /** As this account's player saw it, so its bar can be drawn while the video's own length is unknown. */
  @Column({ type: 'int', nullable: true })
  durationSeconds: number | null;

  @UpdateDateColumn()
  updatedAt: Date;
}

/** The user id that stands for every account: a playlist granted to it is public. */
export const EVERYONE = 0;

/** Who may watch a playlist (the videos sharing one testName). Admins need no row. */
@Entity('course_playlist_access')
export class CoursePlaylistAccess {
  @PrimaryColumn({ type: 'int' })
  userId: number;

  @PrimaryColumn({ type: 'varchar', length: 100 })
  testName: string;
}

import { Entity, PrimaryGeneratedColumn, PrimaryColumn, Column, CreateDateColumn, UpdateDateColumn, Unique } from 'typeorm';
import type { TranscriptSegment } from './youtube-transcript.util.js';

/** One account keeps a video once; saving it again updates the same row. */
@Entity('user_video_lessons')
@Unique(['userId', 'youtubeVideoId'])
export class UserVideoLesson {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column()
  youtubeVideoId: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  transcriptData: string; // JSON string containing segments: [{ id, startTime, endTime, text, translation }]

  @Column({ type: 'int', default: 0 })
  scoreCorrect: number;

  @Column({ type: 'int', default: 0 })
  scoreTotal: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

/** Captions already fetched for a video, shared by every user so YouTube / Supadata is asked only once. */
@Entity('youtube_transcript_cache')
export class YoutubeTranscriptCache {
  @PrimaryColumn({ type: 'varchar' })
  videoId: string;

  @Column({ type: 'jsonb' })
  segmentsJson: TranscriptSegment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

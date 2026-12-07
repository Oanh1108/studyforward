import { Entity, PrimaryGeneratedColumn, PrimaryColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import type { TranscriptSegment } from './youtube-transcript.util.js';

@Entity('user_video_lessons')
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

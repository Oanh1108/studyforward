import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** A listening lesson an admin added: a recording, its transcript, and optionally a file (worksheet, script) to download. */
@Entity('listening_lessons')
export class ListeningLesson {
  @PrimaryGeneratedColumn()
  id: number;

  /** The course this belongs to: each language has its own. */
  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  /** Groups lessons in the list ("TOEIC Part 2", "Daily talk"). */
  @Column({ type: 'varchar', length: 100, default: '' })
  category: string;

  @Column({ type: 'varchar', length: 10, default: 'B1' })
  level: string;

  @Column({ type: 'text', default: '' })
  description: string;

  /** https address of the recording. */
  @Column({ type: 'text' })
  audioUrl: string;

  /** One sentence per line; what the learner types out. */
  @Column({ type: 'text', default: '' })
  transcript: string;

  @Column({ type: 'text', nullable: true })
  fileUrl: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  fileName: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

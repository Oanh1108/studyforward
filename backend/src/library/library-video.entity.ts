import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * A change an admin made to the YouTube video library on the Nghe chép page. The ready-made list lives in the frontend;
 * a row here is either a video the admin added, or a replacement for (or the hiding of) a ready-made one with the same id.
 * Deleting the row brings the ready-made video back, or removes an added one.
 */
@Entity('library_videos')
export class LibraryVideo {
  /** The YouTube video id. */
  @PrimaryColumn({ type: 'varchar', length: 11 })
  id: string;

  /** The course this belongs to: each language has its own. */
  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'varchar', length: 100, default: '' })
  series: string;

  @Column({ type: 'varchar', length: 2, default: 'B1' })
  level: string;

  /** Length in seconds; 0 when unknown. */
  @Column({ type: 'int', default: 0 })
  seconds: number;

  /** The learner list leaves this video out. */
  @Column({ type: 'boolean', default: false })
  hidden: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

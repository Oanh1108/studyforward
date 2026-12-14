import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** What is growing in one plot. */
export interface Planting {
  cropId: string;
  /** ISO time of planting, on the server's clock. */
  plantedAt: string;
  /** The learner's newest focus session when it was planted: only later sessions water this crop. */
  afterSessionId: number;
  /** Minutes added by the local test mode. */
  bonusMinutes: number;
}

export interface Plot {
  unlocked: boolean;
  planting: Planting | null;
}

/** A learner's garden. Seeds and produce are kept with their other things, in companion_items. */
@Entity('farms')
export class Farm {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  userId: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  plots: Plot[];
}

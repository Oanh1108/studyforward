import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { OutfitSlot } from './companion.catalog.js';

/** A learner's character and, once bought, their pet. One row per learner. */
@Entity('companions')
export class Companion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  userId: number;

  /** One of CHARACTER_PRESETS. */
  @Column({ type: 'varchar', length: 10 })
  preset: string;

  @Column({ type: 'varchar', length: 30 })
  name: string;

  /** Fullness when it was last stored; the value shown is worked out from this and `fullnessAt`. */
  @Column({ type: 'int', default: 100 })
  fullness: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  fullnessAt: Date;

  /** Worn clothes by slot: { hat: 'hat_santa' }. */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  outfit: Partial<Record<OutfitSlot, string>>;

  @Column({ type: 'varchar', length: 10, nullable: true })
  petKind: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  petName: string | null;

  @Column({ type: 'int', default: 100 })
  petFullness: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  petFullnessAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}

/** Clothes owned (qty 1) and food in the bag (qty = how many meals). */
@Entity('companion_items')
@Unique('UQ_companion_items_user_item', ['userId', 'itemId'])
export class CompanionItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 40 })
  itemId: string;

  @Column({ type: 'int', default: 1 })
  qty: number;
}

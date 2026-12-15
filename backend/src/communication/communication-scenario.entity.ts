import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** A conversation scenario an admin added. The built-in ones stay in communication.scenarios.ts. */
@Entity('communication_scenarios')
export class CommunicationScenario {
  @PrimaryGeneratedColumn()
  id: number;

  /** The course this belongs to: each language has its own. */
  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  /** English name, shown as the small label on the card ("At the bank"). */
  @Column({ type: 'varchar', length: 100 })
  tag: string;

  /** Vietnamese title of the card. */
  @Column({ type: 'varchar', length: 100 })
  title: string;

  @Column({ type: 'varchar', length: 300, default: '' })
  description: string;

  @Column({ type: 'varchar', length: 4, default: 'A2' })
  level: 'A2' | 'B1' | 'B2';

  /** Who the AI plays, in Vietnamese, for the learner ("Nhân viên ngân hàng"). */
  @Column({ type: 'varchar', length: 100 })
  roleLabel: string;

  /** The same, as the instruction for the AI ("A bank teller at a busy branch"). */
  @Column({ type: 'varchar', length: 300 })
  aiRole: string;

  @Column({ type: 'varchar', length: 300 })
  userRole: string;

  @Column({ type: 'varchar', length: 300 })
  setting: string;

  @Column({ type: 'jsonb' })
  goals: [string, string, string];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

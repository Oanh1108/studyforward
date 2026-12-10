import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('focus_sessions')
export class FocusSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  /** Which place the learner studied in: a flight, a train ride, a café or the library. Older rows are flights. */
  @Column({ type: 'varchar', length: 20, default: 'flight' })
  mode: string;

  @Column()
  departure: string;

  @Column()
  destination: string;

  @Column()
  targetMinutes: number;

  @Column()
  actualMinutes: number;

  @Column()
  status: string; // 'completed', 'aborted'

  @CreateDateColumn()
  createdAt: Date;
}

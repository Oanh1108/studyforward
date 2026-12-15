import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** A 'fixed' group stays until its owner closes it; a 'once' room also closes by itself (see ONCE_TTL_MS). */
export type GroupKind = 'fixed' | 'once';
/** How members keep each other company: silent camera stills, a live call, or the owner's Google Meet link. */
export type GroupMedia = 'quiet' | 'call' | 'meet';
/** 'removed' covers a refused request and a member taken out; only the owner can bring them back. */
export type MemberStatus = 'pending' | 'invited' | 'member' | 'removed';

@Entity('study_groups')
export class StudyGroup {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  ownerId: number;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  /** What the share link carries: random, so groups cannot be found by counting up. */
  @Index('IDX_study_groups_code', { unique: true })
  @Column({ type: 'varchar', length: 16 })
  code: string;

  @Column({ type: 'varchar', length: 8, default: 'fixed' })
  kind: GroupKind;

  @Column({ type: 'varchar', length: 8, default: 'quiet' })
  media: GroupMedia;

  @Column({ type: 'varchar', length: 100, default: '' })
  meetLink: string;

  /** A closed group is kept, so someone still studying in it stays hidden instead of turning public. */
  @Column({ type: 'timestamptz', nullable: true })
  endedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

@Entity('study_group_members')
@Unique('UQ_study_group_members', ['groupId', 'userId'])
export class StudyGroupMember {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  groupId: number;

  @Index('IDX_study_group_members_user')
  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 8 })
  status: MemberStatus;

  /** The learner chose to study inside this group; while set, the public room does not show them. */
  @Column({ type: 'boolean', default: false })
  active: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

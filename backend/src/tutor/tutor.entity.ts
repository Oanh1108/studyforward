import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export interface TutorAttachmentRef {
  id: string;
  name: string;
  mimeType: string;
}

/** The grammar pattern behind a correction, with sentences to practise it. */
export interface TutorStructure {
  pattern: string;
  meaning: string;
  examples: string[];
}

export interface TutorMessage {
  role: 'user' | 'model';
  text: string;
  /** Vietnamese translation of the tutor's reply. */
  textVi?: string;
  /** A better way to say what the learner wrote, and why. */
  correction?: string;
  tip?: string;
  structure?: TutorStructure;
  attachments?: TutorAttachmentRef[];
  /** The learner pressed Stop before the reply was finished. */
  stopped?: boolean;
}

/** One saved chat with the AI tutor. */
@Entity('tutor_conversations')
@Index('IDX_tutor_conversations_user', ['userId'])
export class TutorConversation {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_tutor_conversations' })
  id: string;

  @Column({ type: 'int' })
  userId: number;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  messages: TutorMessage[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

/** A picture or document sent in a chat, kept so that follow-up questions can still see it. */
@Entity('tutor_attachments')
@Index('IDX_tutor_attachments_conversation', ['conversationId'])
export class TutorAttachment {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_tutor_attachments' })
  id: string;

  @Column({ type: 'uuid' })
  conversationId: string;

  @Column({ type: 'int' })
  userId: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 60 })
  mimeType: string;

  /** base64 */
  @Column({ type: 'text' })
  data: string;
}

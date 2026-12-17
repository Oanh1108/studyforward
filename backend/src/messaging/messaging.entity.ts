import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** A friend request, or the friendship it became. There is at most one row for two people, whoever asked first. */
@Entity('friendships')
@Unique('UQ_friendships_pair', ['pairKey'])
@Index('IDX_friendships_requester', ['requesterId'])
@Index('IDX_friendships_addressee', ['addresseeId'])
export class Friendship {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_friendships' })
  id: number;

  @Column({ type: 'int' })
  requesterId: number;

  @Column({ type: 'int' })
  addresseeId: number;

  /** "smaller:larger" of the two ids. */
  @Column({ type: 'varchar', length: 24 })
  pairKey: string;

  @Column({ type: 'varchar', length: 10, default: 'pending' })
  status: 'pending' | 'accepted';

  @CreateDateColumn()
  createdAt: Date;
}

/** One message from one account to another. */
@Entity('direct_messages')
@Index('IDX_direct_messages_pair', ['pairKey', 'id'])
@Index('IDX_direct_messages_recipient_unread', ['recipientId', 'readAt'])
@Index('IDX_direct_messages_sender', ['senderId'])
export class DirectMessage {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_direct_messages' })
  id: number;

  @Column({ type: 'int' })
  senderId: number;

  @Column({ type: 'int' })
  recipientId: number;

  @Column({ type: 'varchar', length: 24 })
  pairKey: string;

  @Column({ type: 'text', default: '' })
  body: string;

  @Column({ type: 'uuid', nullable: true })
  fileId: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  fileName: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  fileType: string | null;

  /** The message this one answers, in the same chat. */
  @Column({ type: 'int', nullable: true })
  replyToId: number | null;

  /** Part of an announcement an admin sent to everyone. */
  @Column({ type: 'boolean', default: false })
  announcement: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  readAt: Date | null;

  /** Set by the person who received it; only then may an admin who is not in the chat see it. */
  @Column({ type: 'timestamp', nullable: true })
  reportedAt: Date | null;
}

/** A line in the public chat room of the community; anyone may write, no friendship needed. */
@Entity('community_messages')
@Index('IDX_community_messages_user', ['userId'])
export class CommunityMessage {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_community_messages' })
  id: number;

  @Column({ type: 'int' })
  userId: number;

  @Column({ type: 'varchar', length: 500, default: '' })
  body: string;

  @Column({ type: 'uuid', nullable: true })
  fileId: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  fileName: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  fileType: string | null;

  /** The line this one answers. */
  @Column({ type: 'int', nullable: true })
  replyToId: number | null;

  /** The note an admin keeps at the top of the room for everyone who comes in; at most one at a time. */
  @Column({ type: 'boolean', default: false })
  pinned: boolean;

  @CreateDateColumn()
  createdAt: Date;
}

/** One emoji from one account on a line of the community room; a second one replaces the first. */
@Entity('community_reactions')
@Unique('UQ_community_reactions_one', ['messageId', 'userId'])
@Index('IDX_community_reactions_message', ['messageId'])
export class CommunityReaction {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_community_reactions' })
  id: number;

  @Column({ type: 'int' })
  messageId: number;

  @Column({ type: 'int' })
  userId: number;

  @Column({ type: 'varchar', length: 16 })
  emoji: string;
}

/** The data of a picture or document sent in a message. */
@Entity('message_files')
@Index('IDX_message_files_sender', ['senderId'])
export class MessageFile {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_message_files' })
  id: string;

  @Column({ type: 'int' })
  senderId: number;

  @Column({ type: 'int' })
  recipientId: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 60 })
  mimeType: string;

  /** base64 */
  @Column({ type: 'text' })
  data: string;
}

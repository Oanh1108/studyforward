"use client";

import React from 'react';
import {
  Bell,
  BellOff,
  Bookmark,
  BookmarkCheck,
  Check,
  Clock,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { MessageFileRef } from '@/lib/messagingApi';
import { toast } from '@/lib/toastStore';
import { Avatar } from '../leaderboard/Avatar';
import type { FriendshipStatus, PopoverAnchor } from './UserProfilePopover';

export interface ActiveMember {
  userId: number;
  name: string;
  avatar: string;
  isAdmin: boolean;
  mine?: boolean;
  online?: boolean;
  currentLevel?: string;
  goal?: number;
  streakDays?: number;
  xpPoints?: number;
}

interface RoomInfoSidebarProps {
  title: string;
  subtitle: string;
  isRoom?: boolean;
  avatar?: { name: string; src?: string };
  muted: boolean;
  saved: boolean;
  onToggleMute: () => void;
  onToggleSave: () => void;
  sharedFiles: { id: number; file: MessageFileRef }[];
  members?: ActiveMember[];
  hideFriendActions?: boolean;
  getFriendStatus?: (userId: number) => { status: FriendshipStatus; requestId?: number };
  onSendFriendRequest?: (userId: number) => void;
  onCancelFriendRequest?: (userId: number) => void;
  onAcceptFriendRequest?: (requestId: number, userId: number) => void;
  onMessageMember?: (member: ActiveMember) => void;
  onSelectMember?: (member: ActiveMember, anchor: PopoverAnchor) => void;
  onClose: () => void;
}

export function RoomInfoSidebar({
  title,
  subtitle,
  isRoom = false,
  avatar,
  muted,
  saved,
  onToggleMute,
  onToggleSave,
  sharedFiles,
  members = [],
  hideFriendActions = false,
  getFriendStatus,
  onSendFriendRequest,
  onCancelFriendRequest,
  onAcceptFriendRequest,
  onMessageMember,
  onSelectMember,
  onClose,
}: RoomInfoSidebarProps) {
  const onlineMembers = members.filter((m) => m.online);
  const offlineMembers = members.filter((m) => !m.online);

  const renderMemberRow = (m: ActiveMember) => {
    const info = getFriendStatus?.(m.userId) ?? { status: 'none' as FriendshipStatus };
    const showFriendBtn = !m.mine && !m.isAdmin && !hideFriendActions;

    return (
      <li key={m.userId} className="group flex items-center gap-1.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-zinc-100/80">
        <button
          type="button"
          onClick={(e) => {
            if (m.mine) return;
            const rect = e.currentTarget.getBoundingClientRect();
            onSelectMember?.(m, { top: rect.top, left: rect.left, bottom: rect.bottom, right: rect.right });
          }}
          className={`flex min-w-0 flex-1 items-center gap-2.5 text-left ${m.mine ? 'cursor-default' : 'cursor-pointer'}`}
        >
          <div className="relative shrink-0">
            <Avatar name={m.name} src={m.avatar} className="h-7 w-7 text-[10px]" />
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                m.online ? 'bg-emerald-500' : 'bg-zinc-300'
              }`}
            />
          </div>
          <span className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-800">
            {m.name}
            {m.mine && <span className="ml-1 text-[10px] font-normal text-zinc-400">(Bạn)</span>}
          </span>
          {m.isAdmin && (
            <span className="shrink-0 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-600">
              Admin
            </span>
          )}
        </button>

        {!m.mine && (
          <div className="flex shrink-0 items-center gap-0.5">
            {showFriendBtn && info.status === 'none' && (
              <button
                type="button"
                onClick={() => onSendFriendRequest?.(m.userId)}
                aria-label={`Kết bạn với ${m.name}`}
                title="Kết bạn"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-rose-500 transition-colors hover:bg-rose-50"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {showFriendBtn && info.status === 'pending_sent' && (
              <button
                type="button"
                onClick={() => onCancelFriendRequest?.(m.userId)}
                aria-label={`Hủy lời mời kết bạn với ${m.name}`}
                title="Đã gửi lời mời (bấm để hủy)"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-200/70 hover:text-zinc-700"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {showFriendBtn && info.status === 'pending_received' && info.requestId && (
              <button
                type="button"
                onClick={() => onAcceptFriendRequest?.(info.requestId!, m.userId)}
                aria-label={`Chấp nhận kết bạn với ${m.name}`}
                title="Chấp nhận lời mời"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 transition-colors hover:bg-emerald-100"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {showFriendBtn && info.status === 'friends' && (
              <span
                title="Bạn bè"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-emerald-600"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
            <button
              type="button"
              onClick={() => onMessageMember?.(m)}
              aria-label={`Nhắn tin cho ${m.name}`}
              title="Nhắn tin riêng"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-200/70 hover:text-rose-600"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </li>
    );
  };

  return (
    <aside
      aria-label="Thông tin cuộc trò chuyện"
      className="flex h-full w-[270px] shrink-0 flex-col border-l border-zinc-100 bg-white text-zinc-900"
    >
      <div className="flex h-16 items-center justify-between border-b border-zinc-100 px-4">
        <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
          {isRoom ? 'Thành viên & Thông tin' : 'Thông tin'}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cột thông tin"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {/* Profile */}
        <div className="flex flex-col items-center text-center">
          {isRoom ? (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <Users className="h-7 w-7" aria-hidden="true" />
            </span>
          ) : (
            <Avatar name={avatar?.name ?? title} src={avatar?.src ?? ''} className="h-14 w-14 text-lg" />
          )}
          <h3 className="mt-2.5 text-sm font-bold text-zinc-900">{title}</h3>
          <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>
        </div>

        {/* 2 nút nhanh: Tắt tiếng & Lưu phòng */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onToggleMute();
              toast.info(muted ? 'Đã bật lại thông báo' : 'Đã tắt tiếng thông báo');
            }}
            aria-pressed={muted}
            className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors ${
              muted
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-zinc-200/80 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            {muted ? <BellOff className="h-4 w-4" aria-hidden="true" /> : <Bell className="h-4 w-4" aria-hidden="true" />}
            <span>{muted ? 'Đã tắt tiếng' : 'Tắt tiếng'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleSave();
              toast.success(saved ? 'Đã bỏ lưu phòng' : 'Đã lưu phòng vào mục ưu tiên');
            }}
            aria-pressed={saved}
            className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors ${
              saved
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-zinc-200/80 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
            <span>{saved ? 'Đã lưu' : 'Lưu phòng'}</span>
          </button>
        </div>

        {/* Thành viên trong phòng: Đang hoạt động & Ngoại tuyến */}
        {isRoom && (
          <div className="space-y-4">
            <div>
              <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Đang hoạt động ({onlineMembers.length})
              </h4>
              {onlineMembers.length === 0 ? (
                <p className="rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-400">Chưa có thành viên nào.</p>
              ) : (
                <ul className="space-y-0.5">{onlineMembers.map(renderMemberRow)}</ul>
              )}
            </div>

            {offlineMembers.length > 0 && (
              <div>
                <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Ngoại tuyến ({offlineMembers.length})
                </h4>
                <ul className="space-y-0.5">{offlineMembers.map(renderMemberRow)}</ul>
              </div>
            )}
          </div>
        )}

        {/* Tài liệu chia sẻ gần đây */}
        <div>
          <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Tài liệu chia sẻ gần đây
          </h4>
          {sharedFiles.length === 0 ? (
            <p className="rounded-xl bg-zinc-50 px-3 py-2.5 text-xs text-zinc-400">Chưa có tệp hoặc ảnh nào được gửi.</p>
          ) : (
            <ul className="space-y-1.5">
              {sharedFiles.slice(0, 6).map(({ id, file }) => {
                const isImg = file.mimeType.startsWith('image/');
                return (
                  <li key={`${id}-${file.id}`} className="flex items-center gap-2 rounded-xl bg-zinc-50 px-2.5 py-2 text-xs text-zinc-700">
                    {isImg ? (
                      <ImageIcon className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}

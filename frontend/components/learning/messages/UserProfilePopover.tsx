"use client";

import React, { useEffect, useRef } from 'react';
import { Check, Clock, Flame, MessageCircle, Star, Target, UserCheck, UserPlus, X } from 'lucide-react';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing } from '../dictation/PracticeParts';

export type FriendshipStatus = 'none' | 'pending_sent' | 'pending_received' | 'friends';

export interface MiniProfileUser {
  userId: number;
  name: string;
  avatar: string;
  isAdmin: boolean;
  online?: boolean;
  currentLevel?: string;
  goal?: number;
  streakDays?: number;
  xpPoints?: number;
}

export interface PopoverAnchor {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

interface UserProfilePopoverProps {
  user: MiniProfileUser;
  anchor: PopoverAnchor;
  status: FriendshipStatus;
  requestId?: number;
  hideFriendActions?: boolean;
  onSendFriendRequest: (userId: number) => void;
  onCancelFriendRequest: (userId: number) => void;
  onAcceptFriendRequest: (requestId: number, userId: number) => void;
  onDeclineFriendRequest: (requestId: number, userId: number) => void;
  onMessage: (user: MiniProfileUser) => void;
  onClose: () => void;
}

export function UserProfilePopover({
  user,
  anchor,
  status,
  requestId,
  hideFriendActions = false,
  onSendFriendRequest,
  onCancelFriendRequest,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onMessage,
  onClose,
}: UserProfilePopoverProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!cardRef.current?.contains(e.target as Node)) onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const cardWidth = 288;
  const cardHeight = 230;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

  const left = Math.max(12, Math.min(anchor.left, vw - cardWidth - 12));
  const openAbove = anchor.bottom + cardHeight + 12 > vh && anchor.top - cardHeight - 12 > 12;
  const top = openAbove ? Math.max(12, anchor.top - cardHeight - 8) : Math.min(vh - cardHeight - 12, anchor.bottom + 8);

  const showFriendControl = !hideFriendActions && !user.isAdmin;

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-label={`Thông tin của ${user.name}`}
      style={{ top, left, width: cardWidth }}
      className="fixed z-50 rounded-2xl border border-zinc-200/90 bg-white p-4 text-zinc-900 shadow-2xl"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng thẻ thông tin"
        className={`absolute right-2.5 top-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 ${focusRing}`}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {/* Avatar + Tên + Trạng thái */}
      <div className="flex items-center gap-3 pr-6">
        <div className="relative shrink-0">
          <Avatar name={user.name} src={user.avatar} className="h-12 w-12 text-base" />
          <span
            title={user.online ? 'Đang hoạt động' : 'Ngoại tuyến'}
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
              user.online ? 'bg-emerald-500' : 'bg-zinc-300'
            }`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-sm font-bold text-zinc-900">{user.name}</h3>
            {user.isAdmin && (
              <span className="shrink-0 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-600">
                Admin
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            {user.online ? 'Đang hoạt động' : 'Hoạt động gần đây'}
          </p>
        </div>
      </div>

      {/* Thông tin học tập (đồng bộ với /profile) */}
      {(user.streakDays !== undefined || user.xpPoints !== undefined || (user.goal ?? 0) > 0) && (
        <div className="mt-3 space-y-1.5 rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
          {(user.streakDays !== undefined || user.xpPoints !== undefined) && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                <Flame className="h-3 w-3 text-amber-500" aria-hidden="true" />
                {user.streakDays ?? 0} ngày Streak
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                {user.xpPoints ?? 0} XP
              </span>
            </div>
          )}
          {(user.goal ?? 0) > 0 && (
            <div className="flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>Mục tiêu: <strong className="font-semibold text-zinc-800">{user.goal} từ cốt lõi</strong></span>
            </div>
          )}
        </div>
      )}

      {/* Cụm nút hành động */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {showFriendControl && status === 'none' && (
          <button
            type="button"
            onClick={() => onSendFriendRequest(user.userId)}
            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-3 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-rose-600 ${focusRing}`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kết bạn</span>
          </button>
        )}

        {showFriendControl && status === 'pending_sent' && (
          <button
            type="button"
            onClick={() => onCancelFriendRequest(user.userId)}
            title="Bấm để hủy lời mời kết bạn"
            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-200 ${focusRing}`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đã gửi lời mời</span>
          </button>
        )}

        {showFriendControl && status === 'pending_received' && requestId && (
          <>
            <button
              type="button"
              onClick={() => onAcceptFriendRequest(requestId, user.userId)}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 ${focusRing}`}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chấp nhận</span>
            </button>
            <button
              type="button"
              onClick={() => onDeclineFriendRequest(requestId, user.userId)}
              className={`inline-flex cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-600 transition-colors hover:bg-zinc-50 ${focusRing}`}
            >
              Từ chối
            </button>
          </>
        )}

        {showFriendControl && status === 'friends' && (
          <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bạn bè</span>
          </span>
        )}

        <button
          type="button"
          onClick={() => {
            onClose();
            onMessage(user);
          }}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-bold text-zinc-800 transition-colors hover:bg-zinc-50 ${
            showFriendControl ? '' : 'w-full'
          } ${focusRing}`}
        >
          <MessageCircle className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
          <span>Nhắn tin</span>
        </button>
      </div>
    </div>
  );
}

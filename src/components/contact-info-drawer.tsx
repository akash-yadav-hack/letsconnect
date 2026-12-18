"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  BellOff,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmModal } from "@/components/confirm-modal";

interface PublicUserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  emailVerified: boolean;
  bio: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
  lastSeen: string;
  createdAt: string;
}

export function ContactInfoDrawer({
  userId,
  onClose,
  onClearChat,
  onSearchInChat,
}: {
  userId: string;
  onClose: () => void;
  onClearChat: () => void;
  onSearchInChat?: () => void;
}) {
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [muted, setMuted] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const [userRes, blockRes] = await Promise.all([
        fetch(`/api/users/${userId}`, { credentials: "include" }),
        fetch(`/api/users/${userId}/block`, { credentials: "include" }),
      ]);
      if (userRes.ok && active) {
        const data = await userRes.json();
        setProfile(data.user);
      }
      if (blockRes.ok && active) {
        const bData = await blockRes.json();
        setBlocked(Boolean(bData.isBlockedByMe));
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [userId]);

  const joinedDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString([], {
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <>
      <aside className="fixed inset-0 z-40 md:static md:z-auto w-full md:w-[340px] shrink-0 h-full bg-white dark:bg-[#121215] border-l border-zinc-200 dark:border-white/[0.06] flex flex-col justify-between overflow-hidden text-zinc-900 dark:text-white">
        {/* Header */}
        <div className="h-14 px-4 border-b border-zinc-200 dark:border-white/[0.06] flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Contact Info</span>
        </div>

        {/* Body */}
        <div className="flex-1 p-4 flex flex-col justify-between overflow-hidden">
          {/* Identity Hero */}
          <div className="flex flex-col items-center text-center pt-2">
            <button
              type="button"
              onClick={() => profile?.avatarUrl && setLightboxOpen(true)}
              className="relative h-[88px] w-[88px] rounded-full bg-[#1C1C21] border border-white/[0.06] overflow-visible flex items-center justify-center text-2xl font-bold text-zinc-200"
            >
              <div className="h-full w-full rounded-full overflow-hidden flex items-center justify-center">
                {profile?.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  profile?.name?.charAt(0).toUpperCase() || "?"
                )}
              </div>
              {profile?.isOnline && (
                <span className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-[#121215]" />
              )}
            </button>

            <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-zinc-100">
              {profile?.name || "Loading..."}
            </h3>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              @{profile?.username || "..."}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-500">
              {profile?.isOnline
                ? "Online"
                : profile?.lastSeen
                ? `Last seen ${new Date(profile.lastSeen).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : ""}
            </p>
          </div>

          {/* Info Cards */}
          <div className="space-y-3">
            <div className="bg-slate-100 dark:bg-[#18181D] rounded-xl p-3.5 border border-slate-200 dark:border-white/[0.05]">
              <p className="text-[11px] text-slate-600 dark:text-zinc-400 mb-1">About</p>
              <p className="text-xs text-slate-900 dark:text-zinc-200 leading-relaxed">
                {profile?.bio || "Hey there! I am using BaatCheet."}
              </p>
            </div>

            <div className="bg-slate-100 dark:bg-[#18181D] rounded-xl p-3.5 border border-slate-200 dark:border-white/[0.05] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-zinc-400">Email</span>
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-slate-900 dark:text-zinc-200 truncate">
                    {profile?.email || "—"}
                  </span>
                  {profile?.emailVerified && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25">
                      Verified
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-zinc-400">Joined</span>
                <span className="text-slate-900 dark:text-zinc-200">{joinedDate || "—"}</span>
              </div>
            </div>

            {/* Quick Controls */}
            <div className="bg-slate-100 dark:bg-[#18181D] rounded-xl border border-slate-200 dark:border-white/[0.05] divide-y divide-slate-200 dark:divide-white/[0.05] text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-900 dark:text-zinc-200">
                  <BellOff className="h-3.5 w-3.5 text-slate-600 dark:text-zinc-400" />
                  Mute Notifications
                </span>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className={`w-8 h-4.5 rounded-full transition p-0.5 ${
                    muted ? "bg-[#FF5A5F]" : "bg-slate-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                      muted ? "translate-x-3.5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
              <button
                type="button"
                onClick={onSearchInChat}
                className="w-full px-3.5 py-2.5 flex items-center gap-2 text-slate-900 dark:text-zinc-200 hover:bg-slate-200/50 dark:hover:bg-white/[0.03] text-left"
              >
                <Search className="h-3.5 w-3.5 text-slate-600 dark:text-zinc-400" />
                Search in Chat
              </button>
            </div>
          </div>

          {/* Danger Actions */}
          <div className="space-y-1.5 pt-2 border-t border-zinc-200 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => setShowBlockConfirm(true)}
              className="w-full px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition"
            >
              <Ban className="h-3.5 w-3.5" />
              {blocked ? `Unblock ${profile?.name || "User"}` : `Block ${profile?.name || "User"}`}
            </button>
            <button
              type="button"
              onClick={onClearChat}
              className="w-full px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Chat
            </button>
          </div>
        </div>
      </aside>

      <ConfirmModal
        open={showBlockConfirm}
        title={blocked ? `Unblock ${profile?.name || "user"}?` : `Block ${profile?.name || "user"}?`}
        description={
          blocked
            ? "They will be able to send you messages again."
            : "Blocked contacts will no longer be able to send you messages."
        }
        confirmLabel={blocked ? "Unblock" : "Block"}
        onConfirm={async () => {
          const method = blocked ? "DELETE" : "POST";
          const res = await fetch(`/api/users/${userId}/block`, {
            method,
            credentials: "include",
          });
          if (res.ok) {
            setBlocked((b) => !b);
          }
          setShowBlockConfirm(false);
        }}
        onCancel={() => setShowBlockConfirm(false)}
      />

      {/* Photo Lightbox */}
      {lightboxOpen && profile?.avatarUrl && (
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-6"
        >
          <img
            src={profile.avatarUrl}
            alt={profile.name}
            className="max-h-[80vh] max-w-[80vw] rounded-2xl object-contain"
          />
        </div>
      )}
    </>
  );
}

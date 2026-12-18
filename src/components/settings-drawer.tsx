"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Moon,
  Sun,
  Trash2,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useAuth } from "@/components/auth-context";
import { BaatCheetLogo } from "@/components/BaatCheetLogo";

type EditableField = "name" | "username" | "email" | "bio" | null;

export function SettingsDrawer({ onClose }: { onClose: () => void }) {
  const { user, updateUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  const [editingField, setEditingField] = useState<EditableField>(null);
  const [draftValue, setDraftValue] = useState("");
  const [savingField, setSavingField] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Sub-panel: Change Password
  const [showPasswordPanel, setShowPasswordPanel] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setFeedback(null);
  }, [editingField, showPasswordPanel]);

  function startEdit(field: EditableField, currentVal: string) {
    setEditingField(field);
    setDraftValue(currentVal);
  }

  async function saveField(field: EditableField) {
    if (!field) return;
    setSavingField(true);
    setFeedback(null);
    try {
      const payload: Record<string, string> = {
        [field]: field === "username" ? draftValue.trim().toLowerCase() : draftValue.trim(),
      };
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Update failed" });
        return;
      }
      if (data.user) updateUser(data.user);
      setEditingField(null);
      setFeedback({ type: "success", text: "Updated" });
    } finally {
      setSavingField(false);
    }
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const up = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const upJson = await up.json().catch(() => ({}));
      if (!up.ok || !upJson.url) {
        setFeedback({ type: "error", text: upJson.error || "Upload failed" });
        return;
      }
      const patchRes = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: upJson.url }),
      });
      const patchJson = await patchRes.json().catch(() => ({}));
      if (patchJson.user) updateUser(patchJson.user);
      setFeedback({ type: "success", text: "Photo updated" });
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 8) {
      setFeedback({ type: "error", text: "Min 8 characters required" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: "error", text: "Passwords do not match" });
      return;
    }
    setSavingPw(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (res.error) {
        setFeedback({
          type: "error",
          text: res.error.message || "Failed to update password",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({ type: "success", text: "Password updated" });
    } finally {
      setSavingPw(false);
    }
  }

  async function handleDeleteAccount() {
    const res = await fetch("/api/profile", {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      await logout();
    }
  }

  return (
    <aside className="w-full md:w-[360px] shrink-0 h-full bg-white dark:bg-[#121215] border-r border-zinc-200 dark:border-white/[0.06] flex flex-col justify-between overflow-hidden text-zinc-900 dark:text-white">
      {/* Header */}
      <div className="h-14 px-4 border-b border-zinc-200 dark:border-white/[0.06] flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() =>
            showPasswordPanel ? setShowPasswordPanel(false) : onClose()
          }
          className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white hover:opacity-80 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          <BaatCheetLogo size={24} showWordmark={false} />
          {showPasswordPanel ? "Back" : "Settings"}
        </button>

        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>

      {showPasswordPanel ? (
        <form
          onSubmit={handlePasswordSubmit}
          className="flex-1 p-5 flex flex-col justify-between overflow-hidden"
        >
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white">Change Password</h3>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPw ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0B0E] border border-white/[0.06] px-3 py-2 pr-9 text-sm text-white focus:outline-none focus:border-white/20"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-zinc-400"
                >
                  {showCurrentPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showNewPw ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0B0E] border border-white/[0.06] px-3 py-2 pr-9 text-sm text-white focus:outline-none focus:border-white/20"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-zinc-400"
                >
                  {showNewPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPw ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0B0E] border border-white/[0.06] px-3 py-2 pr-9 text-sm text-white focus:outline-none focus:border-white/20"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-zinc-400"
                >
                  {showConfirmPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {feedback && (
              <p
                className={`text-xs ${
                  feedback.type === "error"
                    ? "text-red-400"
                    : "text-emerald-400"
                }`}
              >
                {feedback.text}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={savingPw}
            className="w-full py-2.5 rounded-xl bg-[#FF5A5F] hover:opacity-95 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
          >
            {savingPw && <Loader2 className="h-4 w-4 animate-spin" />}
            Update Password
          </button>
        </form>
      ) : (
        <>
          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            {/* Avatar */}
            <div className="py-5 flex flex-col items-center border-b border-zinc-200 dark:border-white/[0.05]">
              <label className="relative h-[76px] w-[76px] rounded-full cursor-pointer group">
                <div className="h-full w-full rounded-full bg-slate-100 dark:bg-[#1C1C21] border border-slate-200 dark:border-white/[0.06] overflow-hidden flex items-center justify-center text-xl font-bold text-slate-700 dark:text-zinc-200">
                  {user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    user?.name?.charAt(0).toUpperCase() || "U"
                  )}
                </div>
                <div className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                  {uploadingAvatar ? (
                    <Loader2 className="h-5 w-5 animate-spin text-white" />
                  ) : (
                    <Camera className="h-5 w-5 text-white" />
                  )}
                </div>
                <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#121215]" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </label>
              {feedback && (
                <p
                  className={`mt-2 text-xs ${
                    feedback.type === "error"
                      ? "text-red-400"
                      : "text-emerald-400"
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>

            {/* Inline Editable Rows */}
            <div className="flex-1 overflow-hidden">
              {(
                [
                  { key: "name", label: "Full Name", value: user?.name || "" },
                  {
                    key: "username",
                    label: "Username",
                    value: user?.username || "",
                    prefix: "@",
                  },
                  {
                    key: "email",
                    label: "Email Address",
                    value: user?.email || "",
                    verified: user?.emailVerified,
                    readOnly: true,
                  },
                  {
                    key: "bio",
                    label: "Bio",
                    value: user?.bio || "Hey there! I am using BaatCheet.",
                  },
                ] as const
              ).map((row) => (
                <div
                  key={row.key}
                  className="py-3 px-5 border-b border-zinc-200 dark:border-white/[0.05] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-600 dark:text-zinc-400">
                        {row.label}
                      </span>
                      {"verified" in row && row.verified && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25">
                          Verified
                        </span>
                      )}
                    </div>
                    {editingField === row.key ? (
                      <input
                        autoFocus
                        type="text"
                        value={draftValue}
                        onChange={(e) => setDraftValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveField(row.key);
                          if (e.key === "Escape") setEditingField(null);
                        }}
                        className="mt-1 w-full rounded-md bg-slate-100 dark:bg-[#0B0B0E] border border-slate-300 dark:border-white/20 px-2 py-1 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none"
                      />
                    ) : (
                      <p className="text-sm text-slate-900 dark:text-zinc-100 truncate mt-0.5">
                        {"prefix" in row ? row.prefix : ""}
                        {row.value}
                      </p>
                    )}
                  </div>

                  {!("readOnly" in row && row.readOnly) &&
                    (editingField === row.key ? (
                      <button
                        type="button"
                        disabled={savingField}
                        onClick={() => saveField(row.key)}
                        className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                      >
                        {savingField ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(row.key, row.value)}
                        className="p-1.5 rounded-lg text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                    ))}
                </div>
              ))}

              {/* Change Password Row */}
              <button
                type="button"
                onClick={() => setShowPasswordPanel(true)}
                className="w-full py-3.5 px-5 border-b border-zinc-200 dark:border-white/[0.05] flex items-center justify-between text-sm text-slate-900 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-white/[0.03] transition"
              >
                <span className="flex items-center gap-2.5">
                  <KeyRound className="h-4 w-4 text-slate-600 dark:text-zinc-400" />
                  Change Password
                </span>
                <ChevronRight className="h-4 w-4 text-slate-500 dark:text-zinc-500" />
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-white/[0.06] flex items-center justify-between text-xs shrink-0">
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:opacity-80 font-medium"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log Out
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="text-red-600 dark:text-red-400 font-semibold hover:underline"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Account
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}

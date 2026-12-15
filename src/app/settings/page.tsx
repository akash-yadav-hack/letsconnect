"use client";

import { useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  Camera,
  Loader2,
  LogOut,
  Moon,
  Sun,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Trash2,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useAuth } from "@/components/auth-context";
import { ProtectedRoute } from "@/components/route-guards";

interface AlertState {
  type: "success" | "error";
  text: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <SettingsContent />
    </ProtectedRoute>
  );
}

function SettingsContent() {
  const { user, updateUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  // Profile state
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const emailVerified = Boolean(user?.emailVerified || user?.isVerified);
  const [bio, setBio] = useState((user?.bio ?? "").slice(0, 150));
  const [avatarUrl, setAvatarUrl] = useState(
    user?.avatarUrl || user?.image || ""
  );
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileAlert, setProfileAlert] = useState<AlertState | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwAlert, setPwAlert] = useState<AlertState | null>(null);

  // Delete account confirmation
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  function handleAvatarSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setProfileAlert({
        type: "error",
        text: "Please select a JPG, PNG, or WebP image.",
      });
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setProfileAlert({
        type: "error",
        text: "Image must be 2MB or smaller.",
      });
      return;
    }

    setProfileAlert(null);
    setAvatarFile(file);
    setRemoveAvatar(false);
    setAvatarUrl(URL.createObjectURL(file));
  }

  function handleRemovePhoto() {
    setAvatarFile(null);
    setAvatarUrl("");
    setRemoveAvatar(true);
    setProfileAlert(null);
  }

  async function handleProfileUpdate(e: React.FormEvent) {
    e.preventDefault();
    setProfileAlert(null);

    if (!name.trim() || name.trim().length < 2) {
      setProfileAlert({
        type: "error",
        text: "Full name must be at least 2 characters.",
      });
      return;
    }

    if (!username.trim() || username.trim().length < 3) {
      setProfileAlert({
        type: "error",
        text: "Username must be at least 3 characters.",
      });
      return;
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      setProfileAlert({
        type: "error",
        text: "Please enter a valid email address.",
      });
      return;
    }

    setSavingProfile(true);
    try {
      let finalAvatarUrl: string | undefined = removeAvatar ? "" : undefined;

      if (avatarFile) {
        const uploadData = new FormData();
        uploadData.append("file", avatarFile);
        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          credentials: "include",
          body: uploadData,
        });
        const uploadJson = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok) {
          setProfileAlert({
            type: "error",
            text: uploadJson.error || "Failed to upload avatar.",
          });
          return;
        }
        finalAvatarUrl = uploadJson.url;
      }

      const payload: Record<string, string> = {
        name: name.trim(),
        username: username.trim(),
        bio: bio.slice(0, 150),
      };
      if (finalAvatarUrl !== undefined) {
        payload.avatarUrl = finalAvatarUrl;
      }

      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileAlert({
          type: "error",
          text: data.error || "Failed to update profile.",
        });
        return;
      }

      setAvatarFile(null);
      setRemoveAvatar(false);
      updateUser({
        name: name.trim(),
        username: username.trim(),
        bio: bio.slice(0, 150),
        avatarUrl:
          finalAvatarUrl !== undefined
            ? finalAvatarUrl || null
            : (user?.avatarUrl ?? user?.image ?? null),
      });
      setProfileAlert({
        type: "success",
        text: "Profile updated successfully.",
      });
    } catch {
      setProfileAlert({
        type: "error",
        text: "Network error while updating profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwAlert(null);

    if (!currentPassword) {
      setPwAlert({
        type: "error",
        text: "Current password is required.",
      });
      return;
    }

    if (newPassword.length < 8) {
      setPwAlert({
        type: "error",
        text: "New password must be at least 8 characters.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwAlert({
        type: "error",
        text: "New passwords do not match.",
      });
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
        setPwAlert({
          type: "error",
          text: res.error.message || "Failed to change password.",
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwAlert({
        type: "success",
        text: "Password updated successfully.",
      });
    } catch {
      setPwAlert({
        type: "error",
        text: "Network error while changing password.",
      });
    } finally {
      setSavingPw(false);
    }
  }

  async function handleLogout() {
    await logout();
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    try {
      const res = await fetch("/api/profile", {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        await logout();
      } else {
        const data = await res.json().catch(() => ({}));
        setProfileAlert({
          type: "error",
          text: data.error || "Failed to delete account.",
        });
        setConfirmDelete(false);
      }
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0E0D14] text-zinc-100 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top Bar */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#252336]">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <Link
                href="/chat"
                className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Chats
              </Link>
              <span className="text-zinc-600">|</span>
              <span className="text-base font-bold tracking-tight">
                <span className="text-white">Baat</span>
                <span className="text-[#FF5A5F]">Cheet</span>
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white">Profile Settings</h1>
            <p className="text-sm text-zinc-400">
              Manage your account, personal info, and security
            </p>
          </div>

          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#161522] border border-[#252336] text-sm text-zinc-200 hover:border-zinc-600 transition"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" /> Light Mode
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-indigo-400" /> Dark Mode
              </>
            )}
          </button>
        </header>

        {/* Profile Information Card */}
        <form
          onSubmit={handleProfileUpdate}
          className="rounded-2xl bg-[#161522] border border-[#252336] p-6 space-y-6"
        >
          <h2 className="text-lg font-semibold text-white">
            Profile Information
          </h2>

          {/* Avatar Row */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative h-20 w-20 rounded-full bg-indigo-950 border border-[#252336] flex items-center justify-center text-2xl font-bold text-indigo-300 overflow-visible shrink-0">
              <div className="h-full w-full rounded-full overflow-hidden flex items-center justify-center">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Avatar"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  name.charAt(0).toUpperCase() || "U"
                )}
              </div>
              <span
                title="Online"
                className="absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full bg-emerald-500 ring-2 ring-[#161522]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0E0D14] border border-[#252336] text-sm font-medium text-zinc-200 hover:border-zinc-600 transition">
                  <Camera className="h-4 w-4" />
                  Change Picture
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarSelect}
                    className="hidden"
                  />
                </label>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0E0D14] border border-[#252336] text-sm text-zinc-400 hover:text-red-400 hover:border-red-900/60 transition"
                  >
                    Remove Photo
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                JPG, PNG, or WebP, max 2MB
              </p>
            </div>
          </div>

          {/* 2-Column Responsive Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                Full Name <span className="text-[#FF5A5F]">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl bg-[#0E0D14] border border-[#252336] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                Username <span className="text-[#FF5A5F]">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-sm text-zinc-500">
                  @
                </span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) =>
                    setUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))
                  }
                  placeholder="username"
                  className="w-full rounded-xl bg-[#0E0D14] border border-[#252336] pl-8 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-zinc-300">
                  Email Address <span className="text-[#FF5A5F]">*</span>
                </label>
                {emailVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/70 text-emerald-400 border border-emerald-800/60">
                    Verified
                  </span>
                )}
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl bg-[#0E0D14] border border-[#252336] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-zinc-300">
                  Bio
                </label>
                <span className="text-xs text-zinc-500">
                  {bio.length} / 150
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={150}
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 150))}
                placeholder="Tell people a little about yourself..."
                className="w-full resize-none rounded-xl bg-[#0E0D14] border border-[#252336] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
            </div>
          </div>

          {/* Footer Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="min-h-[20px]">
              {profileAlert && (
                <p
                  className={`text-sm flex items-center gap-1.5 ${
                    profileAlert.type === "error"
                      ? "text-red-400"
                      : "text-emerald-400"
                  }`}
                >
                  {profileAlert.type === "error" ? (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  )}
                  {profileAlert.text}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#FF5A5F] hover:opacity-95 disabled:opacity-60 text-white text-sm font-semibold transition"
            >
              {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Profile
            </button>
          </div>
        </form>

        {/* Change Password Card */}
        <form
          onSubmit={handlePasswordChange}
          className="rounded-2xl bg-[#161522] border border-[#252336] p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-white">Change Password</h2>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showCurrentPw ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full rounded-xl bg-[#0E0D14] border border-[#252336] px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-200"
                aria-label={showCurrentPw ? "Hide password" : "Show password"}
              >
                {showCurrentPw ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showNewPw ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full rounded-xl bg-[#0E0D14] border border-[#252336] px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-200"
                  aria-label={showNewPw ? "Hide password" : "Show password"}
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
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPw ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-xl bg-[#0E0D14] border border-[#252336] px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-200"
                  aria-label={showConfirmPw ? "Hide password" : "Show password"}
                >
                  {showConfirmPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="min-h-[20px]">
              {pwAlert && (
                <p
                  className={`text-sm flex items-center gap-1.5 ${
                    pwAlert.type === "error"
                      ? "text-red-400"
                      : "text-emerald-400"
                  }`}
                >
                  {pwAlert.type === "error" ? (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  )}
                  {pwAlert.text}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={savingPw}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0E0D14] border border-[#252336] hover:border-zinc-500 disabled:opacity-60 text-white text-sm font-semibold transition"
            >
              {savingPw && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
            </button>
          </div>
        </form>

        {/* Account Management Card */}
        <section className="rounded-2xl bg-[#161522] border border-[#252336] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">
            Account Management
          </h2>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E0D14] border border-red-900/60 text-red-400 hover:bg-red-950/40 text-sm font-medium transition"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-red-400">Are you sure?</span>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={handleDeleteAccount}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition"
                >
                  {deletingAccount && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-2 rounded-xl bg-[#0E0D14] border border-[#252336] text-xs text-zinc-300 hover:border-zinc-500"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E0D14] border border-red-900/60 text-red-400 hover:bg-red-950/40 text-sm font-medium transition"
              >
                <Trash2 className="h-4 w-4" />
                Delete Account
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

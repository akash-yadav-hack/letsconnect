"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";

function SplashLoader({ label }: { label: string }) {
  return (
    <div className="min-h-screen bg-[#0B0B0E] text-zinc-100 flex items-center justify-center px-4">
      <div className="text-center flex flex-col items-center">
        <div className="relative mb-4">
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#FF5A5F] blur-xl opacity-40 animate-pulse" />
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 64"
            fill="none"
            className="relative h-14 w-14 animate-bounce"
          >
            <defs>
              <linearGradient id="splash-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#6366F1" />
                <stop offset="100%" stopColor="#FF5A5F" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="16" fill="url(#splash-grad)" />
            <path
              d="M18 22C18 19.7909 19.7909 18 22 18H42C44.2091 18 46 19.7909 46 22V36C46 38.2091 44.2091 40 42 40H29L20 47V40H22C19.7909 40 18 38.2091 18 36V22Z"
              fill="white"
            />
            <circle cx="27" cy="29" r="2.5" fill="#6366F1" />
            <circle cx="37" cy="29" r="2.5" fill="#FF5A5F" />
          </svg>
        </div>
        <div className="text-3xl font-bold tracking-tight mb-4">
          <span className="text-white">Baat</span>
          <span className="text-[#FF5A5F]">Cheet</span>
        </div>
        <div className="mx-auto mb-3 h-6 w-6 rounded-full border-2 border-[#27272A] border-t-[#FF5A5F] animate-spin" />
        <p className="text-xs text-zinc-400">{label}</p>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/auth");
    }
  }, [loading, user, router]);

  if (loading) {
    return <SplashLoader label="Checking your session..." />;
  }

  if (!user) {
    return <SplashLoader label="Redirecting to sign in..." />;
  }

  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/chat");
    }
  }, [loading, user, router]);

  if (loading) {
    return <SplashLoader label="Loading..." />;
  }

  if (user) {
    return <SplashLoader label="Taking you to chats..." />;
  }

  return <>{children}</>;
}

export { SplashLoader };

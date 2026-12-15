"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";

function SplashLoader({ label }: { label: string }) {
  return (
    <div className="min-h-screen bg-[#111113] text-zinc-100 flex items-center justify-center px-4">
      <div className="text-center">
        <div className="text-3xl font-bold tracking-tight mb-4">
          <span className="text-white">Baat</span>
          <span className="text-[#FF5A5F]">Cheet</span>
        </div>
        <div className="mx-auto mb-4 h-8 w-8 rounded-full border-2 border-[#27272A] border-t-[#FF5A5F] animate-spin" />
        <p className="text-sm text-zinc-400">{label}</p>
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

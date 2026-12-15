"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth-context";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (user) {
      router.replace("/chat");
    } else {
      router.replace("/auth");
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#111113] text-white gap-4">
      <div className="text-3xl font-bold tracking-tight">
        <span className="text-white">Baat</span>
        <span className="text-[#FF5A5F]">Cheet</span>
      </div>
      <div className="flex items-center gap-2 text-sm text-zinc-400">
        <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
        <span>Checking session...</span>
      </div>
    </div>
  );
}

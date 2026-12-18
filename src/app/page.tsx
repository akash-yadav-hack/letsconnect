"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { BaatCheetLogo } from "@/components/BaatCheetLogo";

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
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0B0B0E] text-white gap-4">
      <BaatCheetLogo size={56} showWordmark={true} className="animate-pulse" />
      <div className="flex items-center gap-2 text-sm text-zinc-400">
        <Loader2 className="h-4 w-4 animate-spin text-[#FF5A5F]" />
        <span>Checking session...</span>
      </div>
    </div>
  );
}

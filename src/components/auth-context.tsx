"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { disconnectActiveSocket } from "@/lib/socket";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  image?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  emailVerified?: boolean;
  isVerified?: boolean;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (user?: AuthUser | null) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (patch: Partial<AuthUser>) => void;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const LOCAL_AUTH_KEYS = ["baatcheet_token", "baatcheet_user"];
const AUTH_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
  "better-auth.session_data",
  "__Secure-better-auth.session_data",
];

function normalizeUser(raw: unknown): AuthUser | null {
  if (!raw || typeof raw !== "object") return null;
  const u = raw as Record<string, unknown>;
  if (typeof u.id !== "string" || !u.id) return null;

  return {
    id: u.id,
    name: typeof u.name === "string" ? u.name : "",
    email: typeof u.email === "string" ? u.email : "",
    username: typeof u.username === "string" ? u.username : null,
    image: typeof u.image === "string" ? u.image : null,
    avatarUrl:
      typeof u.avatarUrl === "string"
        ? u.avatarUrl
        : typeof u.image === "string"
          ? u.image
          : null,
    bio: typeof u.bio === "string" ? u.bio : null,
    emailVerified: Boolean(u.emailVerified),
    isVerified: Boolean(u.isVerified),
  };
}

async function fetchSessionUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch("/api/auth/me", {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    return normalizeUser(data.user);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const sessionUser = await fetchSessionUser();
      if (!cancelled) {
        setUser(sessionUser);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    setUser(await fetchSessionUser());
  }, []);

  const login = useCallback(
    async (nextUser?: AuthUser | null) => {
      // The auth API has already set the session cookie; confirm it with /api/auth/me.
      const confirmed = await fetchSessionUser();
      setUser(confirmed ?? normalizeUser(nextUser));
      setLoading(false);
    },
    []
  );

  const logout = useCallback(async () => {
    let serverSignedOut = false;
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      serverSignedOut = res.ok;
    } catch {
      // Fall through to the client auth client below.
    }

    if (!serverSignedOut) {
      try {
        await authClient.signOut();
      } catch {
        // Session state is cleared locally even if the network call fails.
      }
    }

    try {
      for (const key of LOCAL_AUTH_KEYS) {
        localStorage.removeItem(key);
      }
    } catch {
      // localStorage may be unavailable in private browsing contexts.
    }

    if (typeof document !== "undefined") {
      for (const name of AUTH_COOKIE_NAMES) {
        document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
      }
    }

    disconnectActiveSocket();
    setUser(null);
    setLoading(false);
    router.replace("/auth");
    router.refresh();
  }, [router]);

  const updateUser = useCallback((patch: Partial<AuthUser>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      logout,
      updateUser,
      refresh,
    }),
    [user, loading, login, logout, updateUser, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

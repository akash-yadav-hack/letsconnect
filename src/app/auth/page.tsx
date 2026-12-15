import { Suspense } from "react";
import { AuthView } from "@/components/auth-view";
import { PublicOnlyRoute, SplashLoader } from "@/components/route-guards";

export default function AuthPage() {
  return (
    <PublicOnlyRoute>
      <Suspense fallback={<SplashLoader label="Loading..." />}>
        <AuthView initialMode="signin" />
      </Suspense>
    </PublicOnlyRoute>
  );
}

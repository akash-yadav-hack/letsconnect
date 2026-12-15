import { Suspense } from "react";
import { AuthView } from "@/components/auth-view";
import { PublicOnlyRoute, SplashLoader } from "@/components/route-guards";

export default function RegisterPage() {
  return (
    <PublicOnlyRoute>
      <Suspense fallback={<SplashLoader label="Loading..." />}>
        <AuthView initialMode="signup" />
      </Suspense>
    </PublicOnlyRoute>
  );
}

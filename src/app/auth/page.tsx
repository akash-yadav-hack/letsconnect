import { AuthView } from "@/components/auth-view";
import { PublicOnlyRoute } from "@/components/route-guards";

export default function AuthPage() {
  return (
    <PublicOnlyRoute>
      <AuthView initialMode="signin" />
    </PublicOnlyRoute>
  );
}

import { AuthView } from "@/components/auth-view";
import { PublicOnlyRoute } from "@/components/route-guards";

export default function RegisterPage() {
  return (
    <PublicOnlyRoute>
      <AuthView initialMode="signup" />
    </PublicOnlyRoute>
  );
}

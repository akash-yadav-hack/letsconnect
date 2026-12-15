import { AuthView } from "@/components/auth-view";
import { PublicOnlyRoute } from "@/components/route-guards";

export default function ForgotPasswordPage() {
  return (
    <PublicOnlyRoute>
      <AuthView initialMode="forgot" />
    </PublicOnlyRoute>
  );
}

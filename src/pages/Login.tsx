import { useCallback, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Home, Building2, Search, Pill } from "lucide-react";
import { toast } from "sonner";
import { toAuthError, useAuth } from "@/features/auth";
import { useThrottledAction } from "@/hooks/use-throttled-action";

type UserType = "hospital" | "afh" | "patient" | "pharmacy";

const userTypes: { value: UserType; label: string; icon: typeof Home }[] = [
  { value: "hospital", label: "Hospital", icon: Building2 },
  { value: "afh", label: "AFH Owner", icon: Home },
  { value: "patient", label: "Patient", icon: Search },
  { value: "pharmacy", label: "Pharmacy", icon: Pill },
];

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userType, setUserType] = useState<UserType>("hospital");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();

  const doLogin = useCallback(async () => {
    if (!email || !password) {
      toast.error("Please enter your email and password.");
      return;
    }

    const routes: Record<UserType, string> = {
      hospital: "/hospital",
      afh: "/afh",
      patient: "/search",
      pharmacy: "/pharmacy",
    };

    setSubmitting(true);
    try {
      await signIn(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? routes[userType], { replace: true });
      toast.success("Signed in successfully");
    } catch (error) {
      toast.error(toAuthError(error).message);
    } finally {
      setSubmitting(false);
    }
  }, [email, password, signIn, navigate, location.state, userType]);

  const { throttled: handleLoginThrottled, isThrottled } = useThrottledAction(doLogin, 2000);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleLoginThrottled();
  };

  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:flex lg:w-1/2 bg-navy items-center justify-center p-12">
        <div className="max-w-md text-center">
          <div className="h-16 w-16 rounded-2xl bg-primary flex items-center justify-center mx-auto mb-8">
            <Home className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-bold text-navy-foreground">DischargeLink</h1>
          <p className="mt-4 text-navy-foreground/70">Connecting hospitals with verified Adult Family Homes for faster, better patient discharges.</p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <Home className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-lg font-bold text-foreground">DischargeLink</span>
          </div>

          <h2 className="text-2xl font-bold text-foreground">Welcome back</h2>
          <p className="mt-1 text-sm text-muted-foreground">Sign in to your account</p>

          <div className="mt-6 grid grid-cols-2 gap-2">
            {userTypes.map(type => (
              <button
                key={type.value}
                onClick={() => setUserType(type.value)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                  userType === type.value
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border text-muted-foreground hover:bg-secondary"
                }`}
              >
                <type.icon className="h-4 w-4" />
                {type.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className="mt-1" />
            </div>
            <Button type="submit" className="w-full" disabled={submitting || isThrottled}>
              {submitting ? "Signing In..." : "Sign In"}
            </Button>
          </form>

          <p className="mt-4 text-center">
            <Link to="/forgot-password" className="text-sm text-primary hover:underline">Forgot your password?</Link>
          </p>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            Don't have an account?{" "}
            <Link to="/signup" className="font-medium text-primary hover:underline">Sign up</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Home, Building2, Search, Pill } from "lucide-react";
import { toast } from "sonner";
import { toAuthError, useAuth } from "@/features/auth";
import { useThrottledAction } from "@/hooks/use-throttled-action";

type UserType = "hospital" | "afh" | "patient" | "pharmacy";

const appRoleFromUserType: Record<UserType, "hospital" | "afh_owner" | "patient" | "pharmacy"> = {
  hospital: "hospital",
  afh: "afh_owner",
  patient: "patient",
  pharmacy: "pharmacy",
};

const userTypes: { value: UserType; label: string; icon: typeof Home; namePlaceholder: string; nameLabel: string }[] = [
  { value: "hospital", label: "Hospital", icon: Building2, namePlaceholder: "Virginia Mason", nameLabel: "Hospital Name" },
  { value: "afh", label: "AFH Owner", icon: Home, namePlaceholder: "Evergreen Family Home", nameLabel: "Home Name" },
  { value: "patient", label: "Patient", icon: Search, namePlaceholder: "John Doe", nameLabel: "Full Name" },
  { value: "pharmacy", label: "Pharmacy", icon: Pill, namePlaceholder: "Walgreens Pharmacy", nameLabel: "Pharmacy Name" },
];

export default function Signup() {
  const [searchParams] = useSearchParams();
  const initialType = (searchParams.get("type") as UserType) || "hospital";
  const [userType, setUserType] = useState<UserType>(userTypes.find(t => t.value === initialType) ? initialType : "hospital");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const currentType = userTypes.find(t => t.value === userType)!;

  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);

  const validatePassword = (pw: string): string[] => {
    const errors: string[] = [];
    if (pw.length < 12) errors.push("At least 12 characters");
    if (!/[a-z]/.test(pw)) errors.push("At least one lowercase letter");
    if (!/[A-Z]/.test(pw)) errors.push("At least one uppercase letter");
    if (!/\d/.test(pw)) errors.push("At least one number");
    if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) errors.push("At least one special character");
    return errors;
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    setPasswordErrors(value ? validatePassword(value) : []);
  };

  const doSignup = useCallback(async () => {
    if (!name || !email || !password) {
      toast.error("Please complete all required fields.");
      return;
    }

    const errors = validatePassword(password);
    if (errors.length > 0) {
      toast.error("Password requirements not met: " + errors.join(", "));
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
      const { session } = await signUp({
        email,
        password,
        requestedRole: appRoleFromUserType[userType],
        displayName: name,
      });

      if (!session) {
        toast.success("Account created. Check your email to confirm before signing in.");
        navigate("/login", { replace: true });
        return;
      }

      toast.success("Account created successfully");
      navigate(routes[userType], { replace: true });
    } catch (error) {
      toast.error(toAuthError(error).message);
    } finally {
      setSubmitting(false);
    }
  }, [name, email, password, signUp, navigate, userType]);

  const { throttled: handleSignupThrottled, isThrottled } = useThrottledAction(doSignup, 3000);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSignupThrottled();
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-8">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 mb-8">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <Home className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold text-foreground">DischargeLink</span>
        </div>

        <h2 className="text-2xl font-bold text-foreground">Create your account</h2>
        <p className="mt-1 text-sm text-muted-foreground">Get started in under 2 minutes</p>

        <div className="mt-6 grid grid-cols-2 gap-2">
          {userTypes.map(type => (
            <button
              key={type.value}
              onClick={() => setUserType(type.value)}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                userType === type.value ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:bg-secondary"
              }`}
            >
              <type.icon className="h-4 w-4" />
              {type.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSignup} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="name">{currentType.nameLabel}</Label>
            <Input id="name" value={name} onChange={e => setName(e.target.value)} placeholder={currentType.namePlaceholder} className="mt-1" />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1" />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={e => handlePasswordChange(e.target.value)} placeholder="••••••••" className="mt-1" />
            {password && passwordErrors.length > 0 && (
              <ul className="mt-1.5 text-xs text-destructive space-y-0.5">
                {passwordErrors.map((err) => (
                  <li key={err}>• {err}</li>
                ))}
              </ul>
            )}
            {password && passwordErrors.length === 0 && (
              <p className="mt-1.5 text-xs text-green-600">Password meets all requirements</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={submitting || isThrottled}>
            {submitting ? "Creating Account..." : "Create Account"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

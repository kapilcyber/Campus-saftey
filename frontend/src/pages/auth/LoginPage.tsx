import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Shield } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { useState } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/glass/GlassCard";
import { useAuth } from "@/hooks/useAuth";

const schema = z.object({
  username: z.string().min(1, "Required"),
  password: z.string().min(1, "Required"),
});

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { username: "admin", password: "admin123" },
  });

  if (isAuthenticated) return <Navigate to="/" replace />;

  const onSubmit = handleSubmit(async (data) => {
    setError("");
    try {
      await login(data.username.trim(), data.password.trim());
      navigate("/");
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (!err.response) {
          setError("Cannot reach API — start backend: uvicorn app.main:app --port 8000");
        } else if (err.response.status === 401) {
          setError("Invalid credentials");
        } else {
          const detail = err.response.data?.detail;
          setError(typeof detail === "string" ? detail : "Login failed");
        }
      } else {
        setError("Login failed");
      }
    }
  });

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <GlassCard glow className="space-y-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Shield className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold">Campus Safety SOC</h1>
            <p className="text-sm text-muted-foreground">Enterprise security operations center</p>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" {...register("username")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" {...register("password")} />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>
          <p className="text-center text-xs text-muted-foreground">
            admin/admin123 · security/security123 · faculty/faculty123
          </p>
        </GlassCard>
      </motion.div>
    </div>
  );
}

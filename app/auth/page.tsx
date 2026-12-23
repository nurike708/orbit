"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { db, rpc } from "../../lib/cloud";
import { Logo } from "../../components/ui";
export default function Auth() {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ email: string; password: string }>();
  const router = useRouter();
  const [mode, set] = useState(() => {
      if (typeof window === "undefined") return "Sign In";
      const q = new URLSearchParams(location.search);
      return q.has("reset")
        ? "New password"
        : q.has("new")
          ? "Get Started"
          : "Sign In";
    }),
    [msg, m] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.has("invite")) sessionStorage.setItem("invite", q.get("invite")!);
    const { data } =
      db?.auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") set("New password");
      }) || {};
    return () => data?.subscription.unsubscribe();
  }, []);
  async function submit({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) {
    if (!db)
      return m("Connect Supabase to use accounts. The demo is available now.");
    if (mode !== "New password" && !z.email().safeParse(email).success)
      return m("Enter a valid email.");
    if (
      mode !== "Reset password" &&
      !z.string().min(8).max(128).safeParse(password).success
    )
      return m("Use 8–128 characters.");
    try {
      const { auth } = db;
      const result =
        mode === "Get Started"
          ? await auth.signUp({
              email,
              password,
              options: { emailRedirectTo: location.origin + "/auth" },
            })
          : mode === "Reset password"
            ? await auth.resetPasswordForEmail(email, {
                redirectTo: location.origin + "/auth?reset=1",
              })
            : mode === "New password"
              ? await auth.updateUser({ password })
              : await auth.signInWithPassword({ email, password });
      if (result.error) return m(result.error.message);
      if (mode === "Reset password" || !(await auth.getSession()).data.session)
        return m("Check your email, then sign in.");
      const code = sessionStorage.getItem("invite");
      if (code) {
        await rpc("orbit_accept", { code });
        sessionStorage.removeItem("invite");
      }
      router.replace("/app");
    } catch (err) {
      m(String(err));
    }
  }
  return (
    <div className="auth">
      <form className="form panel" onSubmit={handleSubmit(submit)}>
        <Logo />
        <h2>{mode}</h2>
        {mode !== "New password" && (
          <label>
            Email
            <input type="email" required {...register("email")} />
          </label>
        )}
        {mode !== "Reset password" && (
          <label>
            Password
            <input
              type="password"
              required
              minLength={8}
              {...register("password")}
            />
          </label>
        )}
        <button className="primary" disabled={isSubmitting}>
          {mode}
        </button>
        {!db && <small>Account access requires Supabase configuration.</small>}
        <p role="alert">{msg}</p>
        <div className="tools">
          {["Sign In", "Get Started", "Reset password"]
            .filter((i) => i !== mode)
            .map((i) => (
              <button
                className="link"
                key={i}
                type="button"
                onClick={() => {
                  set(i);
                  m("");
                }}
              >
                {i}
              </button>
            ))}
          <Link className="btn" href="/">
            Open Demo
          </Link>
        </div>
      </form>
    </div>
  );
}

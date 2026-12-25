import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { register as registration, type User } from "../../shared/contracts";
import { useWrite } from "./api";
import { Brand } from "./ui";
export function Auth({ signup = false }: { signup?: boolean }) {
  const [search] = useSearchParams(),
    [visible, set] = useState(false);
  const nav = useNavigate();
  const save = useWrite<User>("/auth/" + (signup ? "register" : "login"), (u) =>
    nav(u.profile || u.role === "admin" ? "/dashboard" : "/onboarding", {
      replace: true,
    }),
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registration),
    defaultValues: { role: search.get("role") === "ngo" ? "ngo" : "donor" },
  });
  return (
    <main className="auth">
      <div>
        <Brand />
        <div>
          <div className="kicker">
            {signup ? "Join the network" : "Member login"}
          </div>
          <h1>{signup ? "Create your account" : "Welcome back"}</h1>
          <form
            noValidate
            onSubmit={handleSubmit((v) =>
              save.mutate(
                signup ? v : { email: v.email, password: v.password },
              ),
            )}
          >
            {signup && (
              <fieldset>
                <legend>I’m joining as</legend>
                <div className="choices">
                  {(["donor", "ngo"] as const).map((role) => (
                    <label key={role}>
                      <input type="radio" value={role} {...register("role")} />
                      {role === "ngo" ? "Rescue Organization" : "Food Donor"}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <label>
              Email address
              <input type="email" autoComplete="email" {...register("email")} />
              <em role="alert">{errors.email?.message}</em>
            </label>
            <label>
              Password
              <span className="password">
                <input
                  type={visible ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  {...register("password")}
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => set(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
              <em role="alert">{errors.password?.message}</em>
            </label>
            {signup && <small>At least 10 characters, up to 72 bytes.</small>}
            {save.error && <em role="alert">{save.error.message}</em>}
            <button className="primary" disabled={save.isPending}>
              {save.isPending
                ? "Please wait…"
                : signup
                  ? "Create account"
                  : "Log in"}
              <ArrowRight />
            </button>
          </form>
          <Link className="textlink" to={signup ? "/login" : "/register"}>
            {signup ? "Already registered? Log in" : "Create an account"}
          </Link>
        </div>
      </div>
      <img
        src={signup ? "/photos/6591148.jpg" : "/photos/6591151.jpg"}
        alt="Volunteers packing food for collection"
      />
    </main>
  );
}

"use client";

import { useActionState } from "react";
import type { AuthFormState } from "@/lib/auth/actions";

type AuthFormProps = {
  action: (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  mode: "register" | "sign-in";
};

export function AuthForm({ action, mode }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const registering = mode === "register";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {registering && (
        <Field
          label="Name"
          name="name"
          autoComplete="name"
          defaultValue={state.name}
        />
      )}
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={registering ? "new-password" : "current-password"}
        minLength={registering ? 8 : undefined}
        maxLength={registering ? 128 : undefined}
        hint={registering ? "At least 8 characters" : undefined}
      />

      <div className="flex items-start gap-2">
        <input
          id="rememberMe"
          name="rememberMe"
          type="checkbox"
          defaultChecked={state.rememberMe}
          // Without a new key, React keeps the box's first default after an error.
          key={String(state.rememberMe)}
          aria-describedby="rememberMe-hint"
          className="mt-1 size-4"
        />
        <div>
          <label htmlFor="rememberMe" className="text-sm font-medium">
            Remember me
          </label>
          <p
            id="rememberMe-hint"
            className="text-sm text-zinc-600 dark:text-zinc-400"
          >
            Stay signed in for 7 days after your last visit instead of 2 hours
          </p>
        </div>
      </div>

      <p role="alert" className="text-sm text-red-700 empty:hidden dark:text-red-400">
        {state.error}
      </p>

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
      >
        {registering ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}

type FieldProps = React.ComponentProps<"input"> & {
  label: string;
  name: string;
  hint?: string;
};

function Field({ label, name, hint, ...input }: FieldProps) {
  const hintId = hint ? `${name}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        required
        aria-describedby={hintId}
        className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        {...input}
      />
      {hint && (
        <p id={hintId} className="text-sm text-zinc-600 dark:text-zinc-400">
          {hint}
        </p>
      )}
    </div>
  );
}

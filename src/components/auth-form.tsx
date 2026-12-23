"use client";

import { useActionState } from "react";
import {
  register,
  requestPasswordReset,
  resetPassword,
  signIn,
  type AuthFormState,
} from "@/lib/auth/actions";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(register, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field
        label="Name"
        name="name"
        autoComplete="name"
        defaultValue={state.name}
      />
      <EmailField defaultValue={state.email} />
      <NewPasswordField label="Password" />
      <FormEnd state={state} pending={pending} submitLabel="Create account" />
    </form>
  );
}

export function SignInForm() {
  const [state, formAction, pending] = useActionState(signIn, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <EmailField defaultValue={state.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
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

      <FormEnd state={state} pending={pending} submitLabel="Sign in" />
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordReset, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <EmailField defaultValue={state.email} />
      <FormEnd state={state} pending={pending} submitLabel="Send link" />
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPassword, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <NewPasswordField label="New password" />
      <FormEnd state={state} pending={pending} submitLabel="Set password" />
    </form>
  );
}

function EmailField({ defaultValue }: { defaultValue?: string }) {
  return (
    <Field
      label="Email"
      name="email"
      type="email"
      autoComplete="email"
      defaultValue={defaultValue}
    />
  );
}

function NewPasswordField({ label }: { label: string }) {
  return (
    <Field
      label={label}
      name="password"
      type="password"
      autoComplete="new-password"
      minLength={8}
      maxLength={128}
      hint="At least 8 characters"
    />
  );
}

type FormEndProps = {
  state: AuthFormState;
  pending: boolean;
  submitLabel: string;
};

/** The result of the last attempt and the submit button. */
function FormEnd({ state, pending, submitLabel }: FormEndProps) {
  return (
    <>
      <p role="alert" className="text-sm text-red-700 empty:hidden dark:text-red-400">
        {state.error}
      </p>
      <p role="status" className="text-sm break-words empty:hidden">
        {state.message}
      </p>

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
      >
        {submitLabel}
      </button>
    </>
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

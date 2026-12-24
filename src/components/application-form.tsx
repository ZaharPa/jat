"use client";

import Link from "next/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { saveApplication } from "@/lib/applications/actions";
import {
  MAX_LENGTHS,
  NEW_COMPANY,
  type ApplicationField,
  type ApplicationFormValues,
} from "@/lib/applications/application-input";
import {
  EMPLOYMENT_TYPE_LABELS,
  SALARY_PERIOD_LABELS,
  STATUS_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "@/lib/applications/options";
import { Field, FieldNotes, getNoteProps } from "./field";
import { SelectField } from "./select-field";

type ApplicationFormProps = {
  /** The application to edit. Without one, the form adds a new application. */
  application?: { id: string; values: ApplicationFormValues };
  companies: { id: string; name: string }[];
  /** Currency codes with their names. */
  currencies: { code: string; name: string }[];
};

const questionClass =
  "flex flex-col items-start gap-3 rounded-md border border-amber-600 bg-amber-50 px-3 py-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100";
const questionButtonClass =
  "max-w-full rounded-md border border-current px-3 py-1 font-medium [overflow-wrap:anywhere] disabled:opacity-60";

export function ApplicationForm({
  application,
  companies,
  currencies,
}: ApplicationFormProps) {
  const [state, formAction, pending] = useActionState(
    saveApplication.bind(null, application?.id ?? null),
    {},
  );
  const values = application?.values;
  const [companyId, setCompanyId] = useState(
    values?.companyId ?? (companies.length === 0 ? NEW_COMPANY : ""),
  );
  // The answers to JAT's questions so far. Answering one can lead to the other.
  const [answers, setAnswers] = useState({ acceptedName: "", withoutDate: "" });

  const form = useRef<HTMLFormElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const isNewCompany = companyId === NEW_COMPANY;
  const match = isNewCompany ? state.matchingCompany : undefined;
  // The match can be missing here if it was added in another tab.
  const choices =
    state.matchingCompany &&
    !companies.some(({ id }) => id === state.matchingCompany?.id)
      ? [...companies, state.matchingCompany]
      : companies;

  // The form is longer than the window, so bring the problem into view.
  useEffect(() => {
    const target = state.error
      ? form.current?.querySelector<HTMLElement>(`[name="${state.error.field}"]`)
      : question.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [state]);

  function submit(newAnswers = answers) {
    const formData = new FormData(form.current!);
    formData.set("acceptedName", newAnswers.acceptedName);
    formData.set("withoutDate", newAnswers.withoutDate);
    setAnswers(newAnswers);
    startTransition(() => formAction(formData));
  }

  function chooseCompany(id: string) {
    setCompanyId(id);
    form.current?.querySelector<HTMLElement>('[name="companyId"]')?.focus();
  }

  const errorFor = (field: ApplicationField) =>
    state.error?.field === field ? state.error.message : undefined;

  return (
    <form
      ref={form}
      action={formAction}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        submit();
      }}
      className="flex max-w-lg flex-col gap-4"
    >
      <SelectField
        label="Company"
        name="companyId"
        required
        value={companyId}
        onChange={(event) => setCompanyId(event.target.value)}
        error={errorFor("companyId")}
      >
        <option value="">Choose a company</option>
        <option value={NEW_COMPANY}>Add a new company</option>
        {choices.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      {isNewCompany && (
        <Field
          label="New company’s name"
          name="newCompanyName"
          maxLength={MAX_LENGTHS.newCompanyName}
          error={errorFor("newCompanyName")}
        />
      )}
      {match && (
        <div ref={question} role="alert" tabIndex={-1} className={questionClass}>
          <p className="[overflow-wrap:anywhere]">
            <strong>Not saved.</strong> You already have a company named “
            {match.name}”. Use it, or add another with the same name.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() => chooseCompany(match.id)}
              className={questionButtonClass}
            >
              Use “{match.name}”
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                submit({ ...answers, acceptedName: match.typedName })
              }
              className={questionButtonClass}
            >
              Add another and save
            </button>
          </div>
        </div>
      )}
      <Field
        label="Job title"
        name="jobTitle"
        maxLength={MAX_LENGTHS.jobTitle}
        defaultValue={values?.jobTitle}
        error={errorFor("jobTitle")}
      />
      {!application && (
        <SelectField
          label="Status"
          name="status"
          defaultValue="SAVED"
          error={errorFor("status")}
        >
          <Options labels={STATUS_LABELS} />
        </SelectField>
      )}
      <Field
        label="Application date (optional)"
        name="appliedOn"
        type="date"
        required={false}
        hint="The day you applied"
        defaultValue={values?.appliedOn}
        error={errorFor("appliedOn")}
      />
      {state.asksForDate && (
        <div ref={question} role="alert" tabIndex={-1} className={questionClass}>
          <p>
            <strong>Not saved yet.</strong> When did you apply? Enter the date
            above, or save without it. Applications without a date are left out
            of the response rate.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={pending}
              className={questionButtonClass}
            >
              Save with date
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => submit({ ...answers, withoutDate: "yes" })}
              className={questionButtonClass}
            >
              Save without a date
            </button>
          </div>
        </div>
      )}
      <Field
        label="Job link (optional)"
        name="jobUrl"
        // Not type="url", which refuses addresses without https://.
        inputMode="url"
        required={false}
        maxLength={MAX_LENGTHS.jobUrl}
        defaultValue={values?.jobUrl}
        error={errorFor("jobUrl")}
      />
      <Field
        label="Location (optional)"
        name="location"
        required={false}
        maxLength={MAX_LENGTHS.location}
        defaultValue={values?.location}
        error={errorFor("location")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Work arrangement (optional)"
          name="workArrangement"
          defaultValue={values?.workArrangement}
          error={errorFor("workArrangement")}
        >
          <option value="">Not set</option>
          <Options labels={WORK_ARRANGEMENT_LABELS} />
        </SelectField>
        <SelectField
          label="Employment type (optional)"
          name="employmentType"
          defaultValue={values?.employmentType}
          error={errorFor("employmentType")}
        >
          <option value="">Not set</option>
          <Options labels={EMPLOYMENT_TYPE_LABELS} />
        </SelectField>
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
          Salary (optional). An amount needs a currency and a period.
        </legend>
        <Field
          label="Minimum"
          name="salaryMin"
          defaultValue={values?.salaryMin}
          inputMode="decimal"
          required={false}
          error={errorFor("salaryMin")}
        />
        <Field
          label="Maximum"
          name="salaryMax"
          defaultValue={values?.salaryMax}
          inputMode="decimal"
          required={false}
          error={errorFor("salaryMax")}
        />
        <SelectField
          label="Currency"
          name="salaryCurrency"
          defaultValue={values?.salaryCurrency}
          error={errorFor("salaryCurrency")}
        >
          <option value="">Not set</option>
          {currencies.map(({ code, name }) => (
            <option key={code} value={code}>
              {code}: {name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Period"
          name="salaryPeriod"
          defaultValue={values?.salaryPeriod}
          error={errorFor("salaryPeriod")}
        >
          <option value="">Not set</option>
          <Options labels={SALARY_PERIOD_LABELS} />
        </SelectField>
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor="jobDescription" className="text-sm font-medium">
          Job description (optional)
        </label>
        <textarea
          id="jobDescription"
          name="jobDescription"
          rows={8}
          maxLength={MAX_LENGTHS.jobDescription}
          defaultValue={values?.jobDescription}
          {...getNoteProps("jobDescription", undefined, errorFor("jobDescription"))}
          className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        />
        <FieldNotes name="jobDescription" error={errorFor("jobDescription")} />
      </div>

      {state.isMissing && (
        <div ref={question} role="alert" tabIndex={-1} className={questionClass}>
          <p>
            <strong>Not saved.</strong> This application no longer exists.
          </p>
        </div>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
      >
        Save
      </button>
      <Link
        href={application ? `/applications/${application.id}` : "/applications"}
        className="self-center text-sm underline"
      >
        Cancel
      </Link>
    </form>
  );
}

function Options({ labels }: { labels: Record<string, string> }) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

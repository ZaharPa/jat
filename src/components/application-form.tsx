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
import type { Suggestions } from "@/lib/vacancies/suggestions";
import { Field, FieldNotes, getNoteProps } from "./field";
import { Options } from "./options";
import { questionButtonClass, questionClass } from "./question-styles";
import { SelectField } from "./select-field";
import { SuggestionNote } from "./suggestion-note";
import { VacancyBox } from "./vacancy-box";

const SALARY_FIELDS: ApplicationField[] = [
  "salaryMin",
  "salaryMax",
  "salaryCurrency",
  "salaryPeriod",
];

/** What a vacancy can fill in, apart from the company. */
const FILLED_FIELDS: ApplicationField[] = [
  "jobTitle",
  "jobUrl",
  "location",
  "workArrangement",
  "employmentType",
  ...SALARY_FIELDS,
  "responsibilities",
  "requirements",
  "jobDescription",
];

type ApplicationFormProps = {
  /** The application to edit. Without one, the form adds a new application. */
  application?: { id: string; values: ApplicationFormValues };
  companies: { id: string; name: string }[];
  /** Currency codes with their names. */
  currencies: { code: string; name: string }[];
  /** The AI service that can fill in the form. Without one, that is left out. */
  aiService?: string;
};

export function ApplicationForm({
  application,
  companies,
  currencies,
  aiService,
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

  // Values from a vacancy that the user has not changed since.
  const [suggestions, setSuggestions] = useState<Suggestions>({});
  const [vacancyCompany, setVacancyCompany] = useState<{
    /** Goes up each time, so the field for a new name starts again. */
    count: number;
    match?: { id: string; name: string };
  }>({ count: 0 });
  /** The last time the form was filled in, and what is still empty. */
  const [fill, setFill] = useState<{ missing: string[] }>();
  const fillMessage = useRef<HTMLDivElement>(null);

  const form = useRef<HTMLFormElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const isNewCompany = companyId === NEW_COMPANY;
  const match = isNewCompany ? state.matchingCompany : undefined;
  // The match can be missing here if it was added in another tab.
  const choices = [...companies];
  for (const added of [state.matchingCompany, vacancyCompany.match]) {
    if (added && !choices.some(({ id }) => id === added.id)) choices.push(added);
  }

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

  // The form is below the vacancy's text, so show what was filled in.
  useEffect(() => {
    if (!fill) return;
    fillMessage.current?.focus({ preventScroll: true });
    fillMessage.current?.scrollIntoView({ block: "start" });
  }, [fill]);

  const getInput = (field: ApplicationField) =>
    form.current!.elements.namedItem(field) as
      | HTMLInputElement
      | HTMLSelectElement
      | HTMLTextAreaElement
      | null;
  // An earlier vacancy's values make room, unless the user changed them.
  const isFree = (field: ApplicationField) =>
    field in suggestions || !getInput(field)?.value.trim();

  /** Puts a vacancy's values in, but never over something the user entered. */
  function fillIn(found: Suggestions, company?: { id: string; name: string }) {
    const filled: Suggestions = {};
    const isSalaryFree = SALARY_FIELDS.every(isFree);
    for (const field of FILLED_FIELDS) {
      if (!isFree(field)) continue;
      if (SALARY_FIELDS.includes(field) && !isSalaryFree) continue;
      getInput(field)!.value = found[field]?.value ?? "";
      if (found[field]) filled[field] = found[field];
    }

    const isCompanyFree =
      "newCompanyName" in suggestions ||
      !companyId ||
      (isNewCompany && !getInput("newCompanyName")?.value.trim());
    if (isCompanyFree) {
      setVacancyCompany({ count: vacancyCompany.count + 1, match: company });
      if (found.newCompanyName) filled.newCompanyName = found.newCompanyName;
      if (company) setCompanyId(company.id);
      else if (found.newCompanyName || companies.length === 0) {
        setCompanyId(NEW_COMPANY);
      } else setCompanyId("");
    }
    setSuggestions(filled);

    const isEmpty = (field: ApplicationField) => !getInput(field)?.value.trim();
    const hasNoAmount = isEmpty("salaryMin") && isEmpty("salaryMax");
    setFill({
      missing: [
        isCompanyFree && !found.newCompanyName && "company",
        isEmpty("jobTitle") && "job title",
        isEmpty("location") && "location",
        isEmpty("workArrangement") && "work arrangement",
        isEmpty("employmentType") && "employment type",
        hasNoAmount && "salary",
        !hasNoAmount && isEmpty("salaryCurrency") && "salary currency",
        !hasNoAmount && isEmpty("salaryPeriod") && "salary period",
        isEmpty("responsibilities") && "main responsibilities",
        isEmpty("requirements") && "main requirements",
      ].filter((label) => label !== false),
    });
  }

  /** Saves the user typing the link again when its page could not be read. */
  function keepLink(link: string) {
    // Values from an earlier vacancy belong to another link.
    const hasOtherValues = Object.keys(suggestions).some((name) => name !== "jobUrl");
    if (!isFree("jobUrl") || hasOtherValues) return;
    getInput("jobUrl")!.value = link;
    setSuggestions({ ...suggestions, jobUrl: { value: link, source: "user" } });
  }

  // The answer can take a while, and the user can go on typing meanwhile.
  const latest = useRef({ fillIn, keepLink });
  useEffect(() => {
    latest.current = { fillIn, keepLink };
  });

  /** Once the user changes a value, it is their own. */
  function forgetSuggestion(field: string) {
    // The company is one choice in two fields.
    const changed = field === "companyId" ? "newCompanyName" : field;
    if (!(changed in suggestions)) return;
    setSuggestions(
      Object.fromEntries(
        Object.entries(suggestions).filter(([name]) => name !== changed),
      ),
    );
  }

  const noteFor = (field: ApplicationField) => {
    const suggestion = suggestions[field];
    return suggestion && <SuggestionNote suggestion={suggestion} />;
  };

  const errorFor = (field: ApplicationField) =>
    state.error?.field === field ? state.error.message : undefined;

  const applicationForm = (
    <form
      ref={form}
      onChange={(event) => {
        const { name } = event.target as unknown as HTMLInputElement;
        forgetSuggestion(name);
      }}
      action={formAction}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        submit();
      }}
      className="flex max-w-lg flex-col gap-4"
    >
      {fill && (
        <div
          ref={fillMessage}
          role="status"
          tabIndex={-1}
          className="flex flex-col gap-2 rounded-md border border-zinc-400 px-3 py-3 text-sm dark:border-zinc-600"
        >
          <p>
            <strong>Filled in, not saved yet.</strong> Check every value, change
            what is wrong, then save.
          </p>
          {fill.missing.length > 0 && (
            <p>Not found in the vacancy: {fill.missing.join(", ")}.</p>
          )}
        </div>
      )}
      <SelectField
        label="Company"
        name="companyId"
        required
        value={companyId}
        onChange={(event) => setCompanyId(event.target.value)}
        hint={!isNewCompany && noteFor("newCompanyName")}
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
          // A new one takes the suggested name.
          key={vacancyCompany.count}
          label="New company’s name"
          name="newCompanyName"
          defaultValue={suggestions.newCompanyName?.value}
          hint={noteFor("newCompanyName")}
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
        hint={noteFor("jobTitle")}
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
        hint={noteFor("location")}
        error={errorFor("location")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Work arrangement (optional)"
          name="workArrangement"
          defaultValue={values?.workArrangement}
          hint={noteFor("workArrangement")}
          error={errorFor("workArrangement")}
        >
          <option value="">Not set</option>
          <Options labels={WORK_ARRANGEMENT_LABELS} />
        </SelectField>
        <SelectField
          label="Employment type (optional)"
          name="employmentType"
          defaultValue={values?.employmentType}
          hint={noteFor("employmentType")}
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
          hint={noteFor("salaryMin")}
          inputMode="decimal"
          required={false}
          error={errorFor("salaryMin")}
        />
        <Field
          label="Maximum"
          name="salaryMax"
          defaultValue={values?.salaryMax}
          hint={noteFor("salaryMax")}
          inputMode="decimal"
          required={false}
          error={errorFor("salaryMax")}
        />
        <SelectField
          label="Currency"
          name="salaryCurrency"
          defaultValue={values?.salaryCurrency}
          hint={noteFor("salaryCurrency")}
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
          hint={noteFor("salaryPeriod")}
          error={errorFor("salaryPeriod")}
        >
          <option value="">Not set</option>
          <Options labels={SALARY_PERIOD_LABELS} />
        </SelectField>
      </fieldset>
      <LongField
        label="Main responsibilities (optional)"
        name="responsibilities"
        rows={5}
        defaultValue={values?.responsibilities}
        hint={noteFor("responsibilities")}
        error={errorFor("responsibilities")}
      />
      <LongField
        label="Main requirements (optional)"
        name="requirements"
        rows={5}
        defaultValue={values?.requirements}
        hint={noteFor("requirements")}
        error={errorFor("requirements")}
      />
      <LongField
        label="Job description (optional)"
        name="jobDescription"
        rows={8}
        defaultValue={values?.jobDescription}
        hint={noteFor("jobDescription")}
        error={errorFor("jobDescription")}
      />

      {state.blockedBy && (
        <div ref={question} role="alert" tabIndex={-1} className={questionClass}>
          <p>
            <strong>Not saved.</strong>{" "}
            {state.blockedBy === "archived"
              ? "This application is archived. Restore it to change it."
              : "This application no longer exists."}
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

  if (!aiService) return applicationForm;
  return (
    <>
      <VacancyBox
        aiService={aiService}
        onRead={({ suggestions: found, company }) =>
          latest.current.fillIn(found, company)
        }
        onLinkFailed={(link) => latest.current.keepLink(link)}
      />
      {applicationForm}
    </>
  );
}

type LongFieldProps = React.ComponentProps<"textarea"> & {
  label: string;
  name: "responsibilities" | "requirements" | "jobDescription";
  hint?: React.ReactNode;
  error?: string;
};

/** A labelled text of several lines. */
function LongField({ label, name, hint, error, ...textarea }: LongFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={name}
        name={name}
        maxLength={MAX_LENGTHS[name]}
        {...getNoteProps(name, hint, error)}
        className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        {...textarea}
      />
      <FieldNotes name={name} hint={hint} error={error} />
    </div>
  );
}

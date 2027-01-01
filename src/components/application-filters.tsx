"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  DEFAULT_QUERY,
  getApplicationsHref,
  isNarrowed,
  MAX_SEARCH_LENGTH,
  parseApplicationQuery,
  SORT_LABELS,
  type ApplicationQuery,
} from "@/lib/applications/application-query";
import {
  EMPLOYMENT_TYPE_LABELS,
  STATUS_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "@/lib/applications/options";
import { Field } from "./field";
import { Options } from "./options";
import { SelectField } from "./select-field";

/** Search, filters and sorting. Choosing from a list applies at once. */
export function ApplicationFilters({ query }: { query: ApplicationQuery }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(query);

  // Follow the address when it changes, for example with the Back button.
  const href = getApplicationsHref(query);
  const [shownHref, setShownHref] = useState(href);
  if (href !== shownHref) {
    setShownHref(href);
    setValues(query);
  }

  const select = (
    name: "status" | "workArrangement" | "employmentType" | "sort",
  ) => ({
    name,
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
      setValues({ ...values, [name]: event.target.value });
      form.current?.requestSubmit();
    },
  });

  return (
    <form
      ref={form}
      role="search"
      // Without JavaScript, the browser opens this address with the same names.
      action="/applications"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        // The form has no page number, so a new search starts at the first page.
        router.push(
          getApplicationsHref(
            parseApplicationQuery(fields as Record<string, string>),
          ),
          { scroll: false },
        );
      }}
      // One row on wide screens, so that the results start high on the page.
      className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-end lg:gap-3"
    >
      <input type="hidden" name="show" value={query.show} />
      <div className="flex items-end gap-3 lg:flex-2">
        <div className="min-w-0 flex-1">
          <Field
            label="Search by job title or company"
            name="search"
            type="search"
            required={false}
            maxLength={MAX_SEARCH_LENGTH}
            value={values.search}
            onChange={(event) =>
              setValues({ ...values, search: event.target.value })
            }
          />
        </div>
        <button type="submit" className="btn min-h-12">
          Search
        </button>
      </div>
      <div className="grid grid-cols-2 items-end gap-3 lg:flex-3 lg:grid-cols-4">
        <SelectField label="Status" {...select("status")}>
          <option value="">Any</option>
          <Options labels={STATUS_LABELS} />
        </SelectField>
        <SelectField label="Work arrangement" {...select("workArrangement")}>
          <option value="">Any</option>
          <Options labels={WORK_ARRANGEMENT_LABELS} />
        </SelectField>
        <SelectField label="Employment type" {...select("employmentType")}>
          <option value="">Any</option>
          <Options labels={EMPLOYMENT_TYPE_LABELS} />
        </SelectField>
        <SelectField label="Sort by" {...select("sort")}>
          <Options labels={SORT_LABELS} />
        </SelectField>
      </div>
      {isNarrowed(query) && (
        <Link
          href={getApplicationsHref({
            ...DEFAULT_QUERY,
            show: query.show,
            sort: query.sort,
          })}
          scroll={false}
          className="action self-start lg:-my-2 lg:w-full"
        >
          Clear search and filters
        </Link>
      )}
    </form>
  );
}

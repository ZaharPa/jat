import type {
  ApplicationStatus,
  EmploymentType,
  WorkArrangement,
} from "@/generated/prisma/enums";
import {
  EMPLOYMENT_TYPE_LABELS,
  STATUS_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "./options";

// What the applications page shows is kept in its address, so it survives a
// refresh and the browser's Back button.

/** The first one is the default. */
export const SORT_LABELS = {
  newest: "Newest added",
  oldest: "Oldest added",
  "applied-newest": "Newest applied",
  "applied-oldest": "Oldest applied",
  title: "Job title, A to Z",
  company: "Company, A to Z",
} as const;

/** The two lists of applications. The first one is the default. */
export const SHOW_LABELS = {
  current: "Current",
  archived: "Archived",
} as const;

export type ApplicationSort = keyof typeof SORT_LABELS;

export type ApplicationQuery = {
  show: keyof typeof SHOW_LABELS;
  search: string;
  /** An empty string means any. */
  status: ApplicationStatus | "";
  workArrangement: WorkArrangement | "";
  employmentType: EmploymentType | "";
  sort: ApplicationSort;
  page: number;
};

export const DEFAULT_QUERY: ApplicationQuery = {
  show: "current",
  search: "",
  status: "",
  workArrangement: "",
  employmentType: "",
  sort: "newest",
  page: 1,
};

export const MAX_SEARCH_LENGTH = 200;

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads the page's address. Anything unknown in it counts as not set. */
export function parseApplicationQuery(params: SearchParams): ApplicationQuery {
  const get = (name: keyof ApplicationQuery) => {
    const value = params[name];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };
  const page = get("page");

  return {
    show: pickKey(SHOW_LABELS, get("show"), DEFAULT_QUERY.show),
    search: get("search")
      // PostgreSQL fails on this character.
      .replaceAll("\0", "")
      .trim()
      .slice(0, MAX_SEARCH_LENGTH),
    status: pickKey(STATUS_LABELS, get("status"), ""),
    workArrangement: pickKey(
      WORK_ARRANGEMENT_LABELS,
      get("workArrangement"),
      "",
    ),
    employmentType: pickKey(EMPLOYMENT_TYPE_LABELS, get("employmentType"), ""),
    sort: pickKey(SORT_LABELS, get("sort"), DEFAULT_QUERY.sort),
    page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
  };
}

function pickKey<Key extends string, Fallback>(
  labels: Record<Key, string>,
  value: string,
  fallback: Fallback,
): Key | Fallback {
  return Object.hasOwn(labels, value) ? (value as Key) : fallback;
}

/** The address that shows this query. It leaves out what is not set. */
export function getApplicationsHref(query: ApplicationQuery): string {
  const params = new URLSearchParams();
  for (const name of Object.keys(DEFAULT_QUERY) as (keyof ApplicationQuery)[]) {
    if (query[name] !== DEFAULT_QUERY[name]) {
      params.set(name, String(query[name]));
    }
  }
  return params.size > 0 ? `/applications?${params}` : "/applications";
}

/** Whether the query can leave out some applications of the chosen list. */
export function isNarrowed(query: ApplicationQuery): boolean {
  return Boolean(
    query.search ||
      query.status ||
      query.workArrangement ||
      query.employmentType,
  );
}

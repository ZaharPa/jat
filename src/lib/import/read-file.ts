import {
  parseApplication,
  readOption,
} from "@/lib/applications/application-input";
import { STATUS_LABELS } from "@/lib/applications/options";
import { parseAssessment } from "@/lib/assessments/assessment-input";
import { parseCompany } from "@/lib/companies/company-input";
import { parseContact, parseRole } from "@/lib/contacts/contact-input";
import { FORMAT_VERSION } from "@/lib/export/format";
import { parseInterview } from "@/lib/interviews/interview-input";
import { parseNote } from "@/lib/notes/note-input";
import { readSavedQuestions } from "@/lib/practice/questions";
import { isPracticeType } from "@/lib/practice/types";
import { parseReminder } from "@/lib/reminders/reminder-input";
import { isUuid } from "@/lib/validation/uuid";
import { isObject } from "@/lib/vacancies/suggestions";

// Reads the file that src/lib/export makes. Anyone can edit such a file, so every
// value passes the same checks as if it was typed into JAT's own forms.

/** A problem with the file. The message is for the user. */
class FileError extends Error {}

const NOT_A_DATA_FILE =
  "This is not a JAT data file. Choose the JSON file that “Download my data” saved.";

export type DataFile = ReturnType<typeof readData>;

type ReadResult =
  | { data: DataFile; error?: undefined }
  | { data?: undefined; error: string };

/** Checks the whole file. One bad value refuses all of it. */
export function readFile(text: string, now = new Date()): ReadResult {
  let content: unknown;
  try {
    content = JSON.parse(text, (_, value) =>
      // PostgreSQL fails on this character and on halves of an emoji.
      typeof value === "string"
        ? value.replaceAll("\0", "").toWellFormed()
        : value,
    );
  } catch {
    return { error: NOT_A_DATA_FILE };
  }

  try {
    return { data: readData(content, now) };
  } catch (error) {
    if (error instanceof FileError) return { error: error.message };
    throw error;
  }
}

function readData(content: unknown, now: Date) {
  if (!isObject(content) || !Number.isInteger(content.formatVersion)) {
    throw new FileError(NOT_A_DATA_FILE);
  }
  if (content.formatVersion !== FORMAT_VERSION) {
    throw new FileError(
      "This file has a format that this version of JAT cannot read.",
    );
  }

  const file = new RecordReader(content, "The file", now);
  const companies = file.list("companies", "Company").map(readCompany);
  const contacts = file.list("contacts", "Contact").map(readContact);
  const applications = file
    .list("applications", "Application")
    .map(readApplication);
  const reminders = file.list("reminders", "Reminder").map(readReminder);

  const companyIds = collectIds(companies, "companies");
  const contactIds = collectIds(contacts, "contacts");
  const applicationIds = collectIds(applications, "applications");
  collectIds(reminders, "reminders");
  collectIds(applications.flatMap((application) => application.interviews), "interviews");
  collectIds(applications.flatMap((application) => application.assessments), "assessments");
  collectIds(applications.flatMap((application) => application.notes), "notes");

  const check = (isThere: boolean, record: string, linked: string) => {
    if (isThere) return;
    throw new FileError(`${record} belongs to ${linked} that is not in the file.`);
  };
  for (const { companyId, name } of contacts) {
    check(!companyId || companyIds.has(companyId), `Contact “${name}”`, "a company");
  }
  for (const { companyId, input, links } of applications) {
    const record = `Application “${input.jobTitle}”`;
    check(companyIds.has(companyId), record, "a company");
    for (const { contactId } of links) {
      check(contactIds.has(contactId), `A link of ${record}`, "a contact");
    }
  }
  for (const { applicationId, text } of reminders) {
    check(
      !applicationId || applicationIds.has(applicationId),
      `Reminder “${text}”`,
      "an application",
    );
  }

  return { companies, contacts, applications, reminders };
}

function collectIds(records: { id: string }[], kind: string): Set<string> {
  const ids = new Set(records.map(({ id }) => id));
  if (ids.size < records.length) {
    throw new FileError(`Two ${kind} in the file have the same ID.`);
  }
  return ids;
}

/** Reads the fields of one record, and says which record a problem is in. */
class RecordReader {
  private readonly fields: Record<string, unknown>;

  constructor(
    value: unknown,
    /** Such as "Application 3". */
    private readonly place: string,
    private readonly now: Date,
  ) {
    if (!isObject(value)) throw new FileError(`${place} is not a record.`);
    this.fields = value;
  }

  fail(message: string): never {
    throw new FileError(`${this.place}: ${message}`);
  }

  /** Empty if the file has no such field, as in files from older versions. */
  text(field: string): string {
    const value = this.fields[field] ?? "";
    return typeof value === "string" ? value : this.fail(`“${field}” is not text.`);
  }

  id(field = "id"): string {
    return this.optionalId(field) ?? this.fail(`“${field}” is missing.`);
  }

  optionalId(field: string): string | null {
    const value = this.text(field);
    if (value && !isUuid(value)) this.fail(`“${field}” is not an ID.`);
    return value.toLowerCase() || null;
  }

  optionalMoment(field: string): Date | null {
    const value = this.text(field);
    if (!value) return null;
    const isWritten =
      /^(19|[2-9]\d)\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(value);
    const moment = new Date(value);
    // February 30 becomes March 2 in some engines and invalid in others.
    const isReal =
      isWritten &&
      !Number.isNaN(moment.getTime()) &&
      moment.toISOString().startsWith(value.slice(0, 19));
    return isReal ? moment : this.fail(`“${field}” is not a time.`);
  }

  /** For things that have happened, which cannot be in the future. */
  optionalPast(field: string): Date | null {
    const moment = this.optionalMoment(field);
    if (moment && moment > this.now) this.fail(`“${field}” is in the future.`);
    return moment;
  }

  past(field: string): Date {
    return this.optionalPast(field) ?? this.fail(`“${field}” is missing.`);
  }

  value(field: string): unknown {
    return this.fields[field];
  }

  /** The records in a list. `name` is what to call one of them. */
  list(field: string, name: string): RecordReader[] {
    const items = this.fields[field] ?? [];
    if (!Array.isArray(items)) this.fail(`“${field}” is not a list.`);
    const suffix = this.place === "The file" ? "" : ` of ${this.place}`;
    return (items as unknown[]).map(
      (item, index) =>
        new RecordReader(item, `${name} ${index + 1}${suffix}`, this.now),
    );
  }
}

/**
 * A moment as the forms submit it, for their checks in UTC. It has no seconds, so
 * keep the moment itself.
 */
const toFormValue = (moment: Date | null) =>
  moment?.toISOString().slice(0, 16) ?? "";

function readCompany(record: RecordReader) {
  const { input, error } = parseCompany({
    name: record.text("name"),
    website: record.text("website"),
    location: record.text("location"),
    notes: record.text("notes"),
  });
  if (!input) return record.fail(error);
  return {
    id: record.id(),
    ...input,
    createdAt: record.past("createdAt"),
    updatedAt: record.past("updatedAt"),
  };
}

function readContact(record: RecordReader) {
  const { input, error } = parseContact({
    name: record.text("name"),
    companyId: record.optionalId("companyId") ?? "",
    jobTitle: record.text("jobTitle"),
    email: record.text("email"),
    phone: record.text("phone"),
    linkedinUrl: record.text("linkedinUrl"),
    notes: record.text("notes"),
  });
  if (!input) return record.fail(error.message);
  return {
    id: record.id(),
    ...input,
    createdAt: record.past("createdAt"),
    updatedAt: record.past("updatedAt"),
  };
}

function readApplication(record: RecordReader) {
  const companyId = record.id("companyId");
  const { input, error } = parseApplication({
    companyId,
    newCompanyName: "",
    jobTitle: record.text("jobTitle"),
    status: record.text("status"),
    appliedOn: record.text("appliedOn"),
    jobUrl: record.text("jobUrl"),
    location: record.text("location"),
    workArrangement: record.text("workArrangement"),
    employmentType: record.text("employmentType"),
    salaryMin: record.text("salaryMin"),
    salaryMax: record.text("salaryMax"),
    salaryCurrency: record.text("salaryCurrency"),
    salaryPeriod: record.text("salaryPeriod"),
    responsibilities: record.text("responsibilities"),
    requirements: record.text("requirements"),
    jobDescription: record.text("jobDescription"),
  });
  if (!input) return record.fail(error.message);

  const statusHistory = record
    .list("statusHistory", "History entry")
    .map(readHistoryEntry);
  if (statusHistory.length === 0) record.fail("The status history is missing.");

  const practiceSets = record
    .list("practiceSets", "Practice questions")
    .map(readPracticeSet);
  if (new Set(practiceSets.map(({ type }) => type)).size < practiceSets.length) {
    record.fail("There are two sets of practice questions of one type.");
  }
  const links = record.list("contacts", "Contact link").map(readLink);
  if (new Set(links.map(({ contactId }) => contactId)).size < links.length) {
    record.fail("The same contact is linked twice.");
  }

  return {
    id: record.id(),
    companyId,
    input,
    archivedAt: record.optionalPast("archivedAt"),
    createdAt: record.past("createdAt"),
    updatedAt: record.past("updatedAt"),
    statusHistory,
    practiceSets,
    links,
    interviews: record.list("interviews", "Interview").map(readInterview),
    assessments: record.list("assessments", "Assessment").map(readAssessment),
    notes: record.list("notes", "Note").map(readNote),
  };
}

function readHistoryEntry(record: RecordReader) {
  const previousStatus = readOption(STATUS_LABELS, record.text("previousStatus"));
  const newStatus = readOption(STATUS_LABELS, record.text("newStatus"));
  if (previousStatus === undefined || !newStatus) {
    return record.fail("There is no such status.");
  }
  return {
    previousStatus,
    newStatus,
    changedAt: record.past("changedAt"),
    recordedAt: record.past("recordedAt"),
    markedMistakeAt: record.optionalPast("markedMistakeAt"),
  };
}

function readPracticeSet(record: RecordReader) {
  const type = record.text("type");
  if (!isPracticeType(type)) return record.fail("There is no such type.");
  const questions = readSavedQuestions(record.value("questions"));
  if (!questions) return record.fail("The questions cannot be read.");
  return { type, questions, createdAt: record.past("createdAt") };
}

function readLink(record: RecordReader) {
  const { role, error } = parseRole(record.text("role"));
  if (role === undefined) return record.fail(error);
  return {
    contactId: record.id("contactId"),
    role,
    createdAt: record.past("createdAt"),
  };
}

function readInterview(record: RecordReader) {
  const scheduledAt = record.optionalMoment("scheduledAt");
  const minutes = record.value("durationMinutes") ?? "";
  const { input, error } = parseInterview(
    {
      type: record.text("type"),
      typeDescription: record.text("typeDescription"),
      scheduledAt: toFormValue(scheduledAt),
      // The only number in the file.
      durationMinutes: String(minutes),
      location: record.text("location"),
      outcome: record.text("outcome"),
    },
    "UTC",
  );
  if (!input) return record.fail(error.message);
  return {
    id: record.id(),
    ...input,
    scheduledAt: scheduledAt ?? input.scheduledAt,
    createdAt: record.past("createdAt"),
    updatedAt: record.past("updatedAt"),
  };
}

function readAssessment(record: RecordReader) {
  const deadline = record.optionalMoment("deadline");
  const { input, error } = parseAssessment(
    {
      type: record.text("type"),
      typeDescription: record.text("typeDescription"),
      deadline: toFormValue(deadline),
      status: record.text("status"),
    },
    "UTC",
  );
  if (!input) return record.fail(error.message);
  return {
    id: record.id(),
    ...input,
    deadline,
    createdAt: record.past("createdAt"),
    updatedAt: record.past("updatedAt"),
  };
}

function readNote(record: RecordReader) {
  const { text, error } = parseNote(record.text("text"));
  if (text === undefined) return record.fail(error);
  return {
    id: record.id(),
    text,
    createdAt: record.past("createdAt"),
    updatedAt: record.past("updatedAt"),
  };
}

function readReminder(record: RecordReader) {
  const dueAt = record.optionalMoment("dueAt");
  const { input, error } = parseReminder(
    {
      text: record.text("text"),
      dueAt: toFormValue(dueAt),
      applicationId: record.optionalId("applicationId") ?? "",
    },
    "UTC",
  );
  if (!input) return record.fail(error.message);
  return {
    id: record.id(),
    ...input,
    dueAt,
    completedAt: record.optionalPast("completedAt"),
    createdAt: record.past("createdAt"),
    updatedAt: record.past("updatedAt"),
  };
}

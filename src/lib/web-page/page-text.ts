import { Parser } from "htmlparser2";

/** The parts of a web page that JAT uses. All of it is text from a stranger. */
export type PageText = {
  title: string;
  /** What a reader sees, without the site's menus. */
  text: string;
  /** Data for search engines, as JSON text. */
  structuredData: string[];
};

const words = (names: string) => new Set(names.split(" "));

const HIDDEN = words(
  "script style noscript template svg math iframe object select button textarea dialog",
);
/** Left out, unless they are inside the page's main part. */
const AROUND_MAIN = words("nav footer aside");
const BLOCKS = words(
  "address article aside blockquote body dd details div dl dt fieldset figcaption figure footer form header hr li main nav pre section summary tr",
);
/** These have an empty line around them. */
const PARAGRAPHS = words("h1 h2 h3 h4 h5 h6 ol p table ul");

// Real pages stay far below this. Deep ones can make reading very slow.
const MAX_DEPTH = 1_000;
// A shorter main part is a frame that a browser would fill in later.
const MIN_MAIN_LENGTH = 200;

/** Reads HTML without running anything in it. Returns null if it is too deep. */
export function readPageText(html: string): PageText | null {
  const page = new Lines();
  const main = new Lines();
  const structuredData: string[] = [];
  let title = "";
  let depth = 0;
  // The depth of the element that began each part, or 0 outside of it.
  let hiddenAt = 0;
  let mainAt = 0;
  let reading: "title" | "data" | undefined;
  let isTooDeep = false;

  const addTo = (add: (lines: Lines) => void) => {
    if (hiddenAt) return;
    add(page);
    if (mainAt) add(main);
  };
  const breakLine = (name: string) => {
    if (PARAGRAPHS.has(name)) addTo((lines) => lines.break(true));
    else if (BLOCKS.has(name)) addTo((lines) => lines.break(false));
  };

  const parser = new Parser({
    onopentag(name, attributes) {
      depth += 1;
      if (depth > MAX_DEPTH) {
        isTooDeep = true;
        return;
      }
      if (name === "title" && !title && !hiddenAt) reading = "title";
      if (name === "script" && isStructuredData(attributes.type)) {
        reading = "data";
        structuredData.push("");
      }
      if (!mainAt && (name === "main" || attributes.role === "main")) {
        mainAt = depth;
      }
      breakLine(name);
      if (!hiddenAt && isHidden(name, attributes, mainAt > 0)) hiddenAt = depth;

      if (name === "li") addTo((lines) => lines.startItem());
      if (name === "br") addTo((lines) => lines.break(false));
      if (name === "td" || name === "th") addTo((lines) => lines.add(" "));
    },
    ontext(text) {
      if (reading === "title") title += text;
      else if (reading === "data") structuredData[structuredData.length - 1] += text;
      else addTo((lines) => lines.add(text));
    },
    onclosetag(name) {
      if (name === "title" || name === "script") reading = undefined;
      if (depth === hiddenAt) hiddenAt = 0;
      breakLine(name);
      if (name === "li") addTo((lines) => lines.endItem());
      if (depth === mainAt) mainAt = 0;
      depth -= 1;
    },
  });
  // In parts, to stop soon after the page gets too deep.
  for (let at = 0; at < html.length && !isTooDeep; at += 4_096) {
    parser.write(html.slice(at, at + 4_096));
  }
  if (isTooDeep) return null;
  parser.end();

  const mainText = main.toString();
  return {
    title: title.replace(/\s+/g, " ").trim(),
    text: mainText.length >= MIN_MAIN_LENGTH ? mainText : page.toString(),
    structuredData,
  };
}

function isStructuredData(type = ""): boolean {
  return type.trim().toLowerCase().startsWith("application/ld+json");
}

function isHidden(
  name: string,
  attributes: Record<string, string>,
  isInMain: boolean,
): boolean {
  return (
    HIDDEN.has(name) ||
    (AROUND_MAIN.has(name) && !isInMain) ||
    "hidden" in attributes ||
    attributes["aria-hidden"] === "true" ||
    /display\s*:\s*none/i.test(attributes.style ?? "")
  );
}

/** Collects text into lines, with at most one empty line in a row. */
class Lines {
  private lines: string[] = [];
  private line = "";

  add(text: string) {
    this.line += text.replace(/\s+/g, " ");
  }

  startItem() {
    this.line = "- ";
  }

  endItem() {
    if (this.line === "- ") this.line = "";
  }

  break(isParagraph: boolean) {
    const line = this.line.replace(/ +/g, " ").trim();
    // The first block inside a list item belongs on the item's line.
    if (line === "-") return;
    if (line) this.lines.push(line);
    if (isParagraph && this.lines.length > 0 && this.lines.at(-1) !== "") {
      this.lines.push("");
    }
    this.line = "";
  }

  toString(): string {
    this.break(false);
    return this.lines.join("\n").trim();
  }
}

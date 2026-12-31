import type { Suggestion } from "@/lib/vacancies/suggestions";

const MAX_QUOTE_LENGTH = 160;

/** Says whether a value is the vacancy's own or AI's reading of it. */
export function SuggestionNote({ suggestion }: { suggestion: Suggestion }) {
  const isAi = suggestion.source === "ai";
  const quote = suggestion.quote?.replace(/\s+/g, " ");

  return (
    <>
      <span
        className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
          isAi
            ? "border-dashed border-amber-700 text-amber-800 dark:border-amber-400 dark:text-amber-300"
            : "border-emerald-700 text-emerald-800 dark:border-emerald-400 dark:text-emerald-300"
        }`}
      >
        {isAi ? "AI interpretation" : "From the vacancy"}
      </span>
      {quote && (
        <span className="[overflow-wrap:anywhere]">
          {" "}
          “
          {quote.length > MAX_QUOTE_LENGTH
            ? `${quote.slice(0, MAX_QUOTE_LENGTH)}…`
            : quote}
          ”
        </span>
      )}
    </>
  );
}

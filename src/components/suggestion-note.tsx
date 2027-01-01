import type { Suggestion } from "@/lib/vacancies/suggestions";

const MAX_QUOTE_LENGTH = 160;

/** Says whether a value is the vacancy's own or AI's reading of it. */
export function SuggestionNote({ suggestion }: { suggestion: Suggestion }) {
  const isAi = suggestion.source === "ai";
  const quote = suggestion.quote?.replace(/\s+/g, " ");

  return (
    <>
      <span
        data-tone={isAi ? "violet" : "green"}
        className={`pill ${isAi ? "border-2 border-dashed border-[#15120f]" : ""}`}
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

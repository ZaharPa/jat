/**
 * The longest text the AI features accept, in characters. Longer ones could use
 * up the free plan's tokens for a whole minute and be refused.
 */
export const MAX_AI_TEXT_LENGTH = 15_000;

/** What JAT sends to an AI service. The same for every service. */
export type AiPrompt = {
  /** What the AI should do. Written by JAT, never by the user. */
  instructions: string;
  /** The text to work on, such as a job description. */
  text: string;
  /**
   * The answer's shape. Every object must list all its properties as required
   * and set additionalProperties to false. Allow null for missing values.
   */
  answer: { name: string; schema: object };
};

export type AiFailure =
  /** Too many requests in the last minute. */
  | "busy"
  /** The free plan is used up for longer than a few minutes. */
  | "used-up"
  | "too-long"
  /** The service refused JAT's key or settings, so trying again won't help. */
  | "refused"
  | "unavailable"
  /** The answer was cut off or was not in the requested shape. */
  | "bad-answer";

export type AiReply =
  | { answer: unknown; failure?: undefined }
  /** `detail` is for the server's log. It never holds the user's text. */
  | { answer?: undefined; failure: AiFailure; detail: string };

/**
 * An AI service. To change the service, write another one of these and use it in
 * ai.ts. It returns failures and never throws.
 */
export type AiProvider = {
  /** Shown to users, so they know where their text goes. */
  name: string;
  isConfigured(): boolean;
  ask(prompt: AiPrompt): Promise<AiReply>;
};

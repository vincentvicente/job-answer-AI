import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  // We don't throw at import time — that would break `next build`.
  // Routes using this client should fail with a clear error if the key is missing.
  console.warn("[claude] ANTHROPIC_API_KEY is not set in .env.local");
}

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export const DEFAULT_MODEL = "claude-sonnet-4-6";
export const OPUS_MODEL = "claude-opus-4-6";

// Translate SDK errors to user-facing English messages.
export function friendlyClaudeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return "ANTHROPIC_API_KEY is invalid or expired — check .env.local";
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "Claude rate limit hit — wait a few seconds and retry";
  }
  if (err instanceof Anthropic.BadRequestError) {
    return `Claude rejected the request: ${err.message}`;
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return "Cannot reach Claude API (network or DNS issue)";
  }
  if (err instanceof Anthropic.InternalServerError) {
    return "Claude server error — please try again later";
  }
  if (err instanceof Anthropic.APIError) {
    return `Claude API error (${err.status}): ${err.message}`;
  }
  return err instanceof Error ? err.message : String(err);
}

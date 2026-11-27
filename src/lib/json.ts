/**
 * Model output is untrusted text. These helpers pull the first complete JSON
 * value out of a response that may contain prose, code fences, smart quotes or
 * trailing commas, then parse it. They never evaluate code.
 */

function stripFences(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .replace(/```(?:json|JSON)?/g, "")
    .replace(/```/g, "")
    .trim();
}

function repair(text: string): string {
  return text
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/,\s*([}\]])/g, "$1")
    .trim();
}

/** Returns the first balanced object/array, respecting strings and escapes. */
export function extractJsonValue(raw: string): string | null {
  const text = stripFences(raw);
  const start = text.search(/[\[{]/);
  if (start < 0) return null;

  const opener = text[start];
  const closer = opener === "{" ? "}" : "]";
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === opener) depth += 1;
    if (char === closer) {
      depth -= 1;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }

  // Truncated response: try the largest prefix that still parses.
  const lastClose = text.lastIndexOf(closer);
  if (lastClose > start) return text.slice(start, lastClose + 1);
  return null;
}

export function parseModelJson<T>(raw: string): T {
  const candidate = extractJsonValue(raw) ?? stripFences(raw);
  const attempts = [candidate, repair(candidate)];

  for (const attempt of attempts) {
    try {
      return JSON.parse(attempt) as T;
    } catch {
      // try the next repair
    }
  }

  // Last resort: a greedy first-brace/last-brace slice (handles models that
  // put JSON inside a sentence with punctuation after it).
  const first = candidate.indexOf("{");
  const last = candidate.lastIndexOf("}");
  if (first >= 0 && last > first) {
    const sliced = repair(candidate.slice(first, last + 1));
    try {
      return JSON.parse(sliced) as T;
    } catch {
      // fall through to the shared error
    }
  }

  throw new Error("The model did not return valid JSON.");
}

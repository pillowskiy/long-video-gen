import type { ErrorBody } from './contract.ts';
import { transport } from './transport.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly body: ErrorBody;

  constructor(status: number, body: ErrorBody) {
    super(body.error.message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

// A proxy or a crashed server answers with text, not the API's JSON.
function read(text: string, status: string) {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return { error: { kind: 'internal', message: status || text.slice(0, 200) } };
  }
}

/** One call to the API. Its bodies are the library's types, served by our own API, so they are trusted. */
export async function request<T>(
  path: string,
  { method = 'GET', body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  const init: RequestInit =
    body === undefined
      ? { method }
      : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
  const response = await transport().fetch(`/api${path}`, init);

  const text = await response.text();
  const answer = read(text, response.statusText);
  if (!response.ok) {
    const empty: ErrorBody = { error: { kind: 'internal', message: response.statusText } };
    throw new ApiError(response.status, answer ?? empty);
  }

  return answer;
}

/** Each issue of an invalid input, keyed by its path joined with dots: "storyboard.segments.2.seconds". */
export function issuesByPath(error: unknown): Map<string, string> {
  const issues = error instanceof ApiError ? (error.body.error.issues ?? []) : [];
  return new Map(issues.map((issue) => [issue.path, issue.message]));
}

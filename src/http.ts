import { CronjobusError } from "./error.js";

const SDK_VERSION = "0.1.0";
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_RESPONSE_SIZE = 10 * 1024 * 1024; // 10MB

interface RequestOptions {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  body?: unknown;
  query?: Record<string, string | number | undefined>;
}

export class HttpClient {
  private baseUrl: string;
  private apiKey: string;
  private timeoutMs: number;

  constructor(baseUrl: string, apiKey: string, timeoutMs?: number) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async request<T>(options: RequestOptions): Promise<T> {
    const url = new URL(`${this.baseUrl}${options.path}`);

    if (options.query) {
      for (const [key, value] of Object.entries(options.query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${this.apiKey}`,
      "User-Agent": `cronjobus-sdk-ts/${SDK_VERSION}`,
    };

    try {
      const response = await fetch(url.toString(), {
        method: options.method,
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      const contentLength = response.headers.get("content-length");
      if (contentLength && parseInt(contentLength, 10) > MAX_RESPONSE_SIZE) {
        throw new CronjobusError(413, "response_too_large", "Response exceeds maximum size");
      }

      const text = await response.text();

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorBody = JSON.parse(text) as { error?: string };
          if (errorBody.error) errorMessage = errorBody.error;
        } catch {
          errorMessage = text || errorMessage;
        }
        throw new CronjobusError(response.status, "api_error", errorMessage);
      }

      if (!text) return {} as T;

      try {
        return JSON.parse(text) as T;
      } catch {
        throw new CronjobusError(0, "parse_error", "Failed to parse response JSON");
      }
    } catch (error) {
      if (error instanceof CronjobusError) throw error;
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new CronjobusError(0, "timeout", `Request timed out after ${this.timeoutMs}ms`);
      }
      throw new CronjobusError(
        0,
        "network_error",
        error instanceof Error ? error.message : "Unknown network error",
      );
    }
  }
}

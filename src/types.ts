// ─── Client Config ───

export interface CronjobusConfig {
  apiKey: string;
  baseUrl: string;
  timeoutMs?: number;
}

// ─── Events ───

export interface SendEventParams {
  name: string;
  data?: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface SendEventResponse {
  data: {
    id: string;
    runs: string[];
  };
}

// ─── Function Definition ───

export interface EventTrigger {
  event: string;
}

export interface CronTrigger {
  cron: string;
}

export type Trigger = EventTrigger | CronTrigger;

export interface FunctionConfig {
  id: string;
  name: string;
  trigger: Trigger;
  retries?: number;
  timeout?: string;
  concurrency?: number;
}

// ─── Event Context ───

export interface EventPayload {
  id: string;
  name: string;
  data: Record<string, unknown>;
}

// ─── Step Interface ───

export interface StepTools {
  run: <T>(stepId: string, fn: () => T | Promise<T>) => Promise<T>;
  sleep: (stepId: string, duration: string) => Promise<void>;
}

// ─── Function Handler ───

export interface FunctionContext {
  event: EventPayload;
  step: StepTools;
}

export type FunctionHandler = (ctx: FunctionContext) => Promise<unknown>;

// ─── Engine Request (what the engine sends to user app) ───

export interface EngineRequest {
  event: EventPayload | null;
  run_id: string;
  function_id: string;
  steps: Record<string, { output: unknown; status: string }>;
}

// ─── SDK Response (what the user app returns to the engine) ───

export interface StepCompletedResponse {
  type: "step_completed";
  stepId: string;
  output: unknown;
}

export interface SleepResponse {
  type: "sleep";
  stepId: string;
  duration: string;
}

export interface FunctionCompletedResponse {
  type: "function_completed";
  output: unknown;
}

export interface ErrorResponse {
  type: "error";
  error: { message: string; stack?: string };
  stepId?: string;
}

export type SDKResponse =
  | StepCompletedResponse
  | SleepResponse
  | FunctionCompletedResponse
  | ErrorResponse;

// ─── Serve Config ───

export interface ServeConfig {
  functions: CronjobusFunction[];
  /** HMAC-SHA256 signing key shared with the Cronjobus engine. When set, POST requests without a valid signature are rejected. */
  signingKey?: string;
}

// ─── Internal Function Type ───

export interface CronjobusFunction {
  config: FunctionConfig;
  handler: FunctionHandler;
}

// ─── Registration Payload ───

export interface RegisterPayload {
  appUrl: string;
  functions: Array<{
    id: string;
    name: string;
    trigger: Trigger;
    retries?: number;
    timeout?: string;
    concurrency?: number;
  }>;
}

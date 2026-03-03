import { HttpClient } from "./http.js";
import { CronjobusError } from "./error.js";
import type { CronjobusConfig, SendEventParams, SendEventResponse } from "./types.js";

export class Cronjobus {
  private http: HttpClient;

  constructor(config: CronjobusConfig) {
    if (!config.apiKey) {
      throw new CronjobusError(0, "configuration_error", "apiKey is required");
    }
    if (!config.baseUrl) {
      throw new CronjobusError(0, "configuration_error", "baseUrl is required");
    }

    this.http = new HttpClient(config.baseUrl, config.apiKey, config.timeoutMs);
  }

  /** Send an event to the Cronjobus engine */
  async send(params: SendEventParams): Promise<SendEventResponse> {
    return this.http.request<SendEventResponse>({
      method: "POST",
      path: "/v1/events",
      body: params,
    });
  }
}

// Re-export everything
export { createFunction } from "./function.js";
export { serve } from "./serve.js";
export { CronjobusError } from "./error.js";
export type {
  CronjobusConfig,
  SendEventParams,
  SendEventResponse,
  FunctionConfig,
  FunctionHandler,
  FunctionContext,
  StepTools,
  EventPayload,
  Trigger,
  EventTrigger,
  CronTrigger,
  CronjobusFunction,
  ServeConfig,
} from "./types.js";

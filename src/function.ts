import type { FunctionConfig, FunctionHandler, CronjobusFunction } from "./types.js";

export function createFunction(
  config: FunctionConfig,
  handler: FunctionHandler,
): CronjobusFunction {
  return { config, handler };
}

import type { StepTools, SDKResponse } from "./types.js";

/**
 * Sentinel error used to interrupt function execution when a step
 * needs to report back to the engine (new step result or sleep).
 */
export class StepInterrupt extends Error {
  public readonly response: SDKResponse;

  constructor(response: SDKResponse) {
    super("StepInterrupt");
    this.name = "StepInterrupt";
    this.response = response;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Creates step tools that use memoized outputs from previous executions.
 * When a step has already been completed, its output is returned from the cache.
 * When a new step is encountered, it executes and throws a StepInterrupt
 * to report the result back to the engine.
 */
export function createStepTools(
  memoizedSteps: Record<string, { output: unknown; status: string }>,
): StepTools {
  return {
    async run<T>(stepId: string, fn: () => T | Promise<T>): Promise<T> {
      // Check if this step was already completed
      const cached = memoizedSteps[stepId];
      if (cached && cached.status === "COMPLETED") {
        return cached.output as T;
      }

      // Execute the step
      try {
        const output = await fn();

        // Throw interrupt to report step completion to the engine
        throw new StepInterrupt({
          type: "step_completed",
          stepId,
          output,
        });
      } catch (error) {
        if (error instanceof StepInterrupt) throw error;

        // Step failed
        throw new StepInterrupt({
          type: "error",
          stepId,
          error: {
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
          },
        });
      }
    },

    async sleep(stepId: string, duration: string): Promise<void> {
      // Check if this sleep was already completed
      const cached = memoizedSteps[stepId];
      if (cached && cached.status === "COMPLETED") {
        return;
      }

      // Report sleep to engine
      throw new StepInterrupt({
        type: "sleep",
        stepId,
        duration,
      });
    },
  };
}

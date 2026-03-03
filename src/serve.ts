import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  ServeConfig,
  EngineRequest,
  SDKResponse,
  CronjobusFunction,
} from "./types.js";
import { createStepTools, StepInterrupt } from "./step.js";

const SIGNATURE_TOLERANCE_SECONDS = 300; // 5 minutes

/**
 * Creates HTTP handlers for serving Cronjobus functions.
 *
 * Works with Next.js App Router:
 * ```ts
 * export const { GET, POST } = serve({
 *   functions: [myFunction],
 *   signingKey: process.env.CRONJOBUS_SIGNING_KEY,
 * });
 * ```
 */
export function serve(config: ServeConfig) {
  const functionsMap = new Map<string, CronjobusFunction>();
  for (const fn of config.functions) {
    functionsMap.set(fn.config.id, fn);
  }

  async function GET(): Promise<Response> {
    const functionDefs = config.functions.map((fn) => ({
      id: fn.config.id,
      name: fn.config.name,
      trigger: fn.config.trigger,
      retries: fn.config.retries,
      timeout: fn.config.timeout,
      concurrency: fn.config.concurrency,
    }));

    return new Response(JSON.stringify({ functions: functionDefs }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  async function POST(request: Request): Promise<Response> {
    // Read raw body for signature verification
    const rawBody = await request.text();

    // Verify HMAC signature if signingKey is configured
    if (config.signingKey) {
      const sigHeader = request.headers.get("x-cronjobus-signature");
      if (!sigHeader) {
        return jsonResponse({ type: "error", error: { message: "Missing signature" } }, 401);
      }
      if (!verifySignature(rawBody, sigHeader, config.signingKey)) {
        return jsonResponse({ type: "error", error: { message: "Invalid signature" } }, 401);
      }
    }

    let body: EngineRequest;
    try {
      body = JSON.parse(rawBody) as EngineRequest;
    } catch {
      return jsonResponse({ type: "error", error: { message: "Invalid JSON body" } }, 400);
    }

    const { function_id, event, steps: memoizedSteps } = body;

    let fn: CronjobusFunction | undefined;
    for (const [id, f] of functionsMap) {
      if (id === function_id) {
        fn = f;
        break;
      }
    }

    if (!fn) {
      return jsonResponse(
        { type: "error", error: { message: `Function ${function_id} not found` } },
        404,
      );
    }

    const stepTools = createStepTools(memoizedSteps ?? {});

    try {
      const output = await fn.handler({
        event: event ?? { id: "", name: "", data: {} },
        step: stepTools,
      });

      const response: SDKResponse = {
        type: "function_completed",
        output,
      };

      return jsonResponse(response);
    } catch (error) {
      if (error instanceof StepInterrupt) {
        return jsonResponse(error.response);
      }

      const response: SDKResponse = {
        type: "error",
        error: {
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        },
      };

      return jsonResponse(response);
    }
  }

  return { GET, POST };
}

/**
 * Verify HMAC-SHA256 signature from the Cronjobus engine.
 * Header format: "t=<unix_timestamp>,v1=<hex_hmac>"
 */
function verifySignature(body: string, sigHeader: string, secret: string): boolean {
  const parts: Record<string, string> = {};
  for (const part of sigHeader.split(",")) {
    const [key, ...rest] = part.split("=");
    if (key) parts[key] = rest.join("=");
  }

  const timestamp = parts["t"];
  const signature = parts["v1"];
  if (!timestamp || !signature) return false;

  // Reject timestamps outside tolerance window (replay protection)
  const ts = parseInt(timestamp, 10);
  if (isNaN(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");

  // Timing-safe comparison to prevent timing attacks
  if (expected.length !== signature.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

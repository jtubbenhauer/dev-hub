export type OpenCodeReachability =
  | { isReachable: true }
  | { isReachable: false; reason: string };

// Tailscale Serve (and Go's TLS listener) answers plain HTTP with this body.
const HTTPS_ONLY_RESPONSE_MARKER = "HTTP request to an HTTPS server";

export async function checkOpenCodeReachable(
  openCodeUrl: string,
): Promise<OpenCodeReachability> {
  try {
    const response = await globalThis.fetch(
      new URL("/path", openCodeUrl).toString(),
      { signal: AbortSignal.timeout(10_000) },
    );
    if (response.ok) return { isReachable: true };

    const body = await response.text();
    if (body.includes(HTTPS_ONLY_RESPONSE_MARKER)) {
      return {
        isReachable: false,
        reason: `${openCodeUrl} only accepts HTTPS, but the provider reported a plain HTTP URL`,
      };
    }
    return {
      isReachable: false,
      reason: `${openCodeUrl} answered HTTP ${response.status}`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      isReachable: false,
      reason: `${openCodeUrl} is unreachable (${message})`,
    };
  }
}

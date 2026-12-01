import { afterEach, describe, expect, it, vi } from "vitest";
import { checkOpenCodeReachable } from "@/lib/workspaces/opencode-reachability";

const openCodeUrl = "http://dev-rig.example.ts.net:15016";

function stubFetch(implementation: () => Promise<Response>) {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("checkOpenCodeReachable", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is reachable when OpenCode answers its path endpoint", async () => {
    const fetchMock = stubFetch(async () =>
      Response.json({ directory: "/home/dev/code" }),
    );

    await expect(checkOpenCodeReachable(openCodeUrl)).resolves.toEqual({
      isReachable: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `${openCodeUrl}/path`,
      expect.anything(),
    );
  });

  it("is not reachable when an HTTPS-only port rejects plain HTTP", async () => {
    stubFetch(
      async () =>
        new Response("Client sent an HTTP request to an HTTPS server.\n", {
          status: 400,
        }),
    );

    const result = await checkOpenCodeReachable(openCodeUrl);

    expect(result.isReachable).toBe(false);
  });

  it("is not reachable when OpenCode answers with a server error", async () => {
    stubFetch(async () => new Response("bad gateway", { status: 502 }));

    const result = await checkOpenCodeReachable(openCodeUrl);

    expect(result.isReachable).toBe(false);
  });

  it("is not reachable when the request fails", async () => {
    stubFetch(async () => {
      throw new TypeError("fetch failed");
    });

    const result = await checkOpenCodeReachable(openCodeUrl);

    expect(result.isReachable).toBe(false);
  });
});

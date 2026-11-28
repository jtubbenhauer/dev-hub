import { afterEach, describe, expect, it, vi } from "vitest";
import { createRandomId } from "@/lib/random-id";
import { createPanelId } from "@/lib/workbench/tab-descriptors";

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("createRandomId", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses crypto.randomUUID when the page is a secure context", () => {
    const randomUUID = vi.spyOn(crypto, "randomUUID");

    const id = createRandomId();

    expect(randomUUID).toHaveBeenCalledOnce();
    expect(id).toMatch(UUID_V4_PATTERN);
    randomUUID.mockRestore();
  });

  it("builds a v4 UUID from getRandomValues when randomUUID is missing", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: crypto.getRandomValues.bind(crypto),
    });

    const ids = new Set(Array.from({ length: 50 }, () => createRandomId()));

    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(UUID_V4_PATTERN);
  });

  it("lets the workbench create panel ids when randomUUID is missing", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: crypto.getRandomValues.bind(crypto),
    });

    expect(createPanelId()).toMatch(/^tab-[0-9a-f]{8}$/);
  });
});

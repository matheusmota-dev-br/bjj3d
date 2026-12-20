// The technique data cannot be loaded: the page says so on the stage instead of staying blank.

import { expect, test, vi } from "vitest";
import { $, boot } from "./test/app-harness.ts";

vi.setConfig({ testTimeout: 120_000 });

test("a graph that does not load: logged, shown on the stage, and the boot stops", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(boot({ search: "?graph=/no-such-graph.json" })).rejects.toThrow();
  expect(error.mock.calls[0][0]).toBe("Failed to load graph data:");
  expect($("#stage-fallback").textContent).toContain("Ungültiger Techniklink");
  // Without an address the card names the data file.
  expect($("#stage-fallback").textContent).toContain("graph.json");
});

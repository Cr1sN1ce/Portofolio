import {afterEach, expect, it, vi} from "vitest";
import {r2} from "@/lib/r2";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

it.each([
  ["preview", "portfolio-files", "Preview"],
  ["production", "portfolio-files-test", "Production"],
  ["preview", "", "Preview"],
  ["production", "", "Production"],
])("rejects a missing or mismatched R2 bucket for %s (%s)", (environment, bucket, label) => {
  vi.stubEnv("VERCEL_ENV", environment);
  vi.stubEnv("R2_BUCKET_NAME", bucket);
  expect(r2).toThrow(label + " storage unavailable");
});

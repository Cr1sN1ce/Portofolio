import { expect, it } from "vitest";
import { releaseInput } from "@/lib/admin-schema";

const input = {
  project_id: "c4ca4238-a0b9-4382-8dcc-509a6f75849b", version: "2.0.0-beta.1", channel: "beta",
  released_on: "2026-11-22", notes: "Test fixture",
  assets: [{
    os: "linux", architecture: "arm64", format: "zip", asset_id: null,
    url: "https://downloads.example.test/app.zip", bytes: 1000, sha256: "a".repeat(64), external_verified: false,
  }],
};

it("allows recording an unverified external installer for review by the owner", () => {
  expect(releaseInput.parse(input).assets[0].external_verified).toBe(false);
});

it("rejects invalid metadata, channels and non-web install URLs", () => {
  expect(releaseInput.safeParse({...input, channel:"nightly"}).success).toBe(false);
  expect(releaseInput.safeParse({...input, assets:[{...input.assets[0], sha256:"123"}]}).success).toBe(false);
  expect(releaseInput.safeParse({...input, assets:[{...input.assets[0], url:"file:///installer.zip"}]}).success).toBe(false);
});

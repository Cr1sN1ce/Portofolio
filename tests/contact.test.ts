import { beforeEach, expect, it, vi } from "vitest";
import { submitContact } from "@/app/[locale]/contact/action";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/public", () => ({ publicClient: () => ({rpc}) }));

function message() {
  const form = new FormData();
  form.set("name", "Test visitor");
  form.set("email", "visitor@example.test");
  form.set("message", "A test message for the portfolio.");
  return form;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("PORTFOLIO_MODE", "supabase");
});

it("ignores invalid and honeypot requests without querying the database", async () => {
  const invalid = message();
  invalid.set("email", "invalid");
  const spam = message();
  spam.set("website", "filled");
  await expect(submitContact("", invalid)).resolves.toBe("failed");
  await expect(submitContact("", spam)).resolves.toBe("failed");
  expect(rpc).not.toHaveBeenCalled();
});
it("reports success only after the RPC confirms the insert", async () => {
  rpc.mockResolvedValueOnce({data:true}).mockResolvedValueOnce({data:false})
    .mockResolvedValueOnce({error:{message:"Database down"}}).mockRejectedValueOnce(new Error("No connection"));
  for (const status of ["delivered","failed","failed","failed"]) {
    await expect(submitContact("",message())).resolves.toBe(status);
  }
});

import { beforeEach, expect, it, vi } from "vitest";
import { logout } from "@/app/admin/auth-actions";
import { ownerSession, requireOwner, checkMutation } from "@/lib/supabase/owner";

const mocks = vi.hoisted(() => ({ session: vi.fn(), claims: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase/session", () => ({ sessionClient: mocks.session }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(path); } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PORTFOLIO_OWNER_ID", "owner");
  mocks.session.mockResolvedValue({ auth: { getClaims: mocks.claims }, rpc: mocks.rpc });
});

it("rejects guest and authenticated non-owner before granting access", async () => {
  mocks.claims.mockResolvedValueOnce({data:null}).mockResolvedValueOnce({data:{claims:{sub:"visitor", aal:"aal2"}}});
  await expect(ownerSession()).resolves.toBeNull();
  await expect(requireOwner()).rejects.toThrow("/");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("requires AAL2 for the configured owner", async () => {
  mocks.claims.mockResolvedValue({data:{claims:{sub:"owner", aal:"aal1"}}});
  await expect(requireOwner()).rejects.toThrow("/studio/mfa");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("requires database approval and a successful rate check", async () => {
  mocks.claims.mockResolvedValue({data:{claims:{sub:"owner", aal:"aal2"}}});
  mocks.rpc.mockResolvedValueOnce({data:false});
  await expect(requireOwner()).rejects.toThrow("/");
  mocks.rpc.mockResolvedValueOnce({data:true}).mockResolvedValueOnce({data:false});
  await expect(checkMutation()).rejects.toThrow("Лимит");
  mocks.rpc.mockResolvedValue({data:true});
  await expect(checkMutation()).resolves.toHaveProperty("rpc");
  expect(mocks.rpc).toHaveBeenLastCalledWith("allow_portfolio_mutation");
});

it("permits public project keys and refuses service credentials", async () => {
  const { isPublicProjectKey } = await import("@/lib/supabase/config");
  const legacy = (role: string) => "header." + Buffer.from(JSON.stringify({role})).toString("base64url") + ".fixture";
  expect(isPublicProjectKey("sb_publishable_example")).toBe(true);
  expect(isPublicProjectKey(legacy("anon"))).toBe(true);
  expect(isPublicProjectKey(legacy("service_role"))).toBe(false);
  expect(isPublicProjectKey("sb_secret_fixture")).toBe(false);
});

it("does not report logout success when Supabase cannot revoke the session", async () => {
  const signOut = vi.fn().mockResolvedValue({error: new Error("Auth unavailable")});
  mocks.session.mockResolvedValue({auth: {signOut}});
  await expect(logout()).rejects.toThrow("Не удалось завершить сеанс");
  expect(signOut).toHaveBeenCalledWith({scope: "local"});
});
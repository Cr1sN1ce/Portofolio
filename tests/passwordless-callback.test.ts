import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/owner-confirm/route";
import { authCallback } from "@/lib/supabase/identity";

const client=vi.hoisted(()=>({
  auth:{exchangeCodeForSession:vi.fn(),signOut:vi.fn(),mfa:{listFactors:vi.fn()}}
}));
vi.mock("@/lib/supabase/session",()=>({sessionClient:async()=>client}));
const callback="https://fixture.example/api/owner-confirm";
beforeEach(()=>{
  vi.stubEnv("OWNER_ENTRY_PATH","/"+crypto.randomUUID());
  vi.stubEnv("VERCEL_ENV","preview");
  vi.stubEnv("VERCEL_URL","fixture.example");
  vi.stubEnv("SITE_URL","https://production.example");
  vi.stubEnv("PREVIEW_PORTFOLIO_OWNER_ID","fixture");
  vi.stubEnv("OWNER_LOGIN_EMAIL","owner@example.test");
  client.auth.exchangeCodeForSession.mockResolvedValue({data:{user:{id:"fixture"}}});
  client.auth.mfa.listFactors.mockResolvedValue({data:{totp:[{id:"totp"}]}});
});
afterEach(()=>{vi.unstubAllEnvs();vi.resetAllMocks()});

it("uses only the deployment host and rejects missing codes before exchange",async()=>{
  expect(authCallback()).toBe(callback);
  for(const path of [callback, "https://production.example/api/owner-confirm?code=example"]){
    expect((await GET(new Request(path))).status).toBe(404);
  }
  expect(client.auth.exchangeCodeForSession).not.toHaveBeenCalled();
});

it("requires the owner and an enrolled TOTP before continuing",async()=>{
  client.auth.exchangeCodeForSession.mockResolvedValueOnce({data:{user:{id:"another"}}});
  client.auth.mfa.listFactors.mockResolvedValueOnce({data:{totp:[{}]}}).mockResolvedValueOnce({data:{totp:[]}});
  for(let i=0;i<2;i++){
    const result=await GET(new Request(callback+"?code=fixture"));
    expect(result.status).toBe(404);
    expect(result.headers.has("location")).toBe(false);
  }
  expect(client.auth.signOut).toHaveBeenCalledTimes(2);
});

it("continues to MFA without exposing the code or entry URL",async()=>{
  const result=await GET(new Request(callback+"?code=fixture"));
  expect(result.status).toBe(303);
  expect(result.headers.get("location")).toBe("/studio/mfa");
  expect(result.headers.get("referrer-policy")).toBe("no-referrer");
  expect(result.headers.get("cache-control")).toContain("no-store");
});

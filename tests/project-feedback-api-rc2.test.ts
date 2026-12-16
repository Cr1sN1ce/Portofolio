import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
const stub=vi.hoisted(()=>({client:vi.fn(()=>({local:true})),process:vi.fn()}));
vi.mock("@/lib/supabase/storage-admin",()=>({storageAdmin:stub.client}));
vi.mock("@/lib/project-feedback-worker",()=>({processFeedbackChannel:stub.process}));
import {GET} from "@/app/api/project-feedback/deliver/route";

const secret="only-a-test-fixture-no-credential";
const endpoint="https://portfolio.example.test/api/project-feedback/deliver";
function request(auth?:string) {
  return new Request(endpoint,auth===undefined ? undefined : {headers:{authorization:auth}});
}
beforeEach(()=>{
  vi.stubEnv("NODE_ENV","production");
  vi.stubEnv("PORTFOLIO_MODE","");
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("CRON_SECRET",secret);
  vi.stubEnv("PROJECT_FEEDBACK_DELIVERY","enabled");
  vi.stubEnv("PROJECT_FEEDBACK_RECIPIENT_SECRET","a-distinct-test-only-recipient-key");
  vi.stubEnv("TELEGRAM_BOT_TOKEN","123:mock_token_for_testing_only");
  vi.stubEnv("PROJECT_FEEDBACK_CHAT_ID","123456789");
  vi.stubEnv("PROJECT_FEEDBACK_RESEND_KEY","test-only");
  vi.stubEnv("PROJECT_FEEDBACK_FROM","sender@example.test");
  vi.stubEnv("PROJECT_FEEDBACK_TO","owner@example.test");
  stub.client.mockClear();
  stub.process.mockReset();
  stub.process.mockResolvedValue({ok:true,states:["sent"]});
});
afterEach(()=>vi.unstubAllEnvs());

describe("scheduled feedback endpoint (mock DB and worker only)",()=>{
  it("rejects omitted and incorrect keys before reading the database",async()=>{
    for (const candidate of [undefined,"Bearer "+"x".repeat(secret.length),"Bearer short"]) {
      const response=await GET(request(candidate));
      expect(response.status).toBe(401);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(stub.client).not.toHaveBeenCalled();
    expect(stub.process).not.toHaveBeenCalled();
  });
  it("does not run a verified schedule in Preview, demo, or disabled mode",async()=>{
    for (const [name,value] of [["VERCEL_ENV","preview"],["PORTFOLIO_MODE","demo"],["PROJECT_FEEDBACK_DELIVERY","disabled"]] as const) {
      const original=process.env[name]!;
      vi.stubEnv(name,value);
      expect((await GET(request("Bearer "+secret))).status).toBe(404);
      vi.stubEnv(name,original);
    }
    expect(stub.process).not.toHaveBeenCalled();
  });
  it("does not let failure of one channel prevent work on the other",async()=>{
    stub.process.mockImplementation(async (_db,target)=> {
      if(target.channel==="telegram") throw new Error("fixture failure");
      return {ok:true,states:["sent"]};
    });
    expect((await GET(request("Bearer "+secret))).status).toBe(503);
    expect(stub.process.mock.calls.map(call=>call[1].channel).sort()).toEqual(["email","telegram"]);
    expect(stub.process.mock.calls.every(call=>/^[a-f0-9]{64}$/.test(call[2]))).toBe(true);
  });
});

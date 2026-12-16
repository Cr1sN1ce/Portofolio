import {afterEach,describe,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
const storage=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabase/storage-admin",()=>({storageAdmin:storage}));
import type {storageAdmin} from "@/lib/supabase/storage-admin";
import {createFeedbackChallenge,feedbackChallengeHash,feedbackRecipientFingerprint,sendFeedbackVerification,type DeliveryTarget,type FeedbackJob} from "@/lib/project-feedback-delivery";
import {feedbackChannelSettings,processFeedbackChannel} from "@/lib/project-feedback-worker";
import {feedbackEndDate,feedbackInboxUrl,parseFeedbackFilters} from "@/lib/project-feedback-filters";

const telegram:DeliveryTarget={channel:"telegram",token:"123:mock-token-000000000000",chatId:"987654"};
const email:DeliveryTarget={channel:"email",apiKey:"mock",from:"from@example.test",to:"to@example.test"};
const job:FeedbackJob={message_id:"7229b15b-e5c7-4665-874c-e5c50852a82b",attempts:1,project_slug:"n1ce-os",feedback_kind:"bug",subject:"Window issue",body:"Local synthetic feedback",app_version:"3.2.0",app_os:"linux"};
const secret="fake-local-unit-test-key-only!".repeat(2);

afterEach(()=>{vi.unstubAllEnvs();vi.useRealTimers();storage.mockReset();});

describe("RC2 Feedback Inbox and recipient proof",()=>{
  it("validates and preserves every Inbox filter through pagination",()=>{
    const params={inbox:"read",project:"n1ce-os",kind:"bug",version:"3.2.0",os:"linux",channel:"email",delivery:"not_configured",find:" install failed ",from:"2026-12-15",to:"2026-12-16",page:"3"};
    const parsed=parseFeedbackFilters(params);
    expect(parsed).toEqual({inbox:"read",project:"n1ce-os",kind:"bug",version:"3.2.0",os:"linux",channel:"email",state:"not_configured",q:"install failed",from:"2026-12-15",to:"2026-12-16",page:3});
    const url=new URL(feedbackInboxUrl(parsed,{page:4}),"https://local.invalid");
    expect(parseFeedbackFilters(Object.fromEntries(url.searchParams))).toEqual({...parsed,page:4});
    expect(url.hash).toBe("#inbox");
    expect(feedbackEndDate("2026-12-31")).toBe("2027-01-01T00:00:00.000Z");
    const rejected=parseFeedbackFilters({inbox:["new","all"],project:"../admin",delivery:"broken",os:"unknown",from:"2026-12-16",to:"2026-12-15",page:"1000"});
    expect(rejected).toMatchObject({inbox:"new",project:undefined,state:undefined,os:undefined,to:undefined,page:1});
  });
  it("reports disabled, missing, unconfirmed, and confirmed channels without exposing the recipient",async()=>{
    vi.stubEnv("NODE_ENV","production"); // Only the in-memory settings reader is called; no send path.
    vi.stubEnv("PORTFOLIO_MODE","");
    vi.stubEnv("VERCEL_ENV","");
    vi.stubEnv("PROJECT_FEEDBACK_DELIVERY","");
    expect((await feedbackChannelSettings()).map(({status})=>status)).toEqual(["disabled","disabled"]);
    expect(storage).not.toHaveBeenCalled();
    vi.stubEnv("PROJECT_FEEDBACK_DELIVERY","enabled");
    vi.stubEnv("PROJECT_FEEDBACK_RECIPIENT_SECRET","");
    expect((await feedbackChannelSettings()).map(({status})=>status)).toEqual(["not_configured","not_configured"]);
    vi.stubEnv("PROJECT_FEEDBACK_RECIPIENT_SECRET",secret);
    vi.stubEnv("TELEGRAM_BOT_TOKEN",telegram.token);
    vi.stubEnv("PROJECT_FEEDBACK_CHAT_ID",telegram.chatId);
    vi.stubEnv("PROJECT_FEEDBACK_RESEND_KEY","");
    const not=vi.fn().mockResolvedValue({data:[],error:null});
    storage.mockReturnValue({from:()=>({select:()=>({not})})});
    expect(await feedbackChannelSettings()).toEqual([{channel:"telegram",status:"verification_required",recipient:"••••7654"},{channel:"email",status:"not_configured",recipient:undefined}]);
    not.mockResolvedValue({data:[{channel:"telegram",fingerprint:feedbackRecipientFingerprint(telegram,secret),confirmed_at:"2026-12-16"}],error:null});
    expect((await feedbackChannelSettings())[0].status).toBe("ready");
    vi.stubEnv("PROJECT_FEEDBACK_CHAT_ID","123456");
    expect((await feedbackChannelSettings())[0].status).toBe("verification_required");
    vi.stubEnv("VERCEL_ENV","preview");
    expect((await feedbackChannelSettings())[0].status).toBe("disabled");
  });
  it("binds the code to the changed configuration and sends no feedback in a verification mock",async()=>{
    const current=feedbackRecipientFingerprint(email,secret), replacement=feedbackRecipientFingerprint({...email,to:"new@example.test"},secret);
    const code=createFeedbackChallenge();
    expect(code).toMatch(/^\d{8}$/);
    expect(current).not.toBe(replacement);
    expect(feedbackChallengeHash(current,code,secret)).not.toBe(feedbackChallengeHash(replacement,code,secret));
    const send=vi.fn<typeof fetch>().mockResolvedValue(Response.json({id:"local-test-only"}));
    await expect(sendFeedbackVerification(email,code,send)).resolves.toBe("sent");
    const payload=JSON.parse(String(send.mock.calls[0][1]?.body));
    expect(payload.text).toContain(code);
    expect(payload.text).not.toContain(job.body);
    expect(payload.to).toEqual([email.to]);
  });
});

describe("RC2 delivery orchestration with fake database and transport",()=>{
  it("fails and retries Telegram independently of email, with target/attempt compare-and-set",async()=>{
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
    type Row={state:string;attempts:number;next_attempt_at:number};
    const rows:Record<string,Row>={telegram:{state:"pending",attempts:0,next_attempt_at:0},email:{state:"pending",attempts:0,next_attempt_at:0}};
    const rpc=vi.fn(async(_name:string,params:{target_channel:string;target_message:string|null;target_fingerprint:string})=>{
      const row=rows[params.target_channel];
      if (!row || !["pending","failed"].includes(row.state) || row.next_attempt_at>Date.now()) return {data:[],error:null};
      row.state="sending";
      return {data:[{...job,attempts:++row.attempts}],error:null};
    });
    const updates:Record<string,unknown>[]=[];
    const from=vi.fn(()=>({
      update:(patch:{state:string;next_attempt_at:string})=>{
        const where:Record<string,unknown>={};
        const query={
          eq:(key:string,v:unknown)=>{where[key]=v;return query;},
          select:()=>({maybeSingle:async()=>{
            const row=rows[String(where.channel)];
            if (where.message_id!==job.message_id || row.state!==where.state || row.attempts!==where.attempts) return {data:null,error:null};
            updates.push(where);
            Object.assign(row,{state:patch.state,next_attempt_at:new Date(patch.next_attempt_at).getTime()});
            return {data:{message_id:job.message_id},error:null};
          }}),
        };
        return query;
      },
    }));
    const db={rpc,from} as unknown as ReturnType<typeof storageAdmin>;
    const transport=vi.fn(async(t:DeliveryTarget,j:FeedbackJob)=>t.channel==="telegram" && j.attempts===1 ? "failed" as const : "sent" as const);
    const run=(t:DeliveryTarget)=>processFeedbackChannel(db,t,feedbackRecipientFingerprint(t,secret),job.message_id,transport);
    expect(await Promise.all([run(telegram),run(email)])).toEqual([{ok:true,states:["failed"]},{ok:true,states:["sent"]}]);
    expect(rows.telegram.next_attempt_at-Date.now()).toBe(120000);
    expect(await run(telegram)).toEqual({ok:true,states:[]});
    vi.advanceTimersByTime(120000);
    expect(await run(telegram)).toEqual({ok:true,states:["sent"]});
    expect(await run(email)).toEqual({ok:true,states:[]});
    expect(transport).toHaveBeenCalledTimes(3);
    expect(rpc.mock.calls[0]).toEqual(["claim_project_feedback_v2",{target_channel:"telegram",target_fingerprint:feedbackRecipientFingerprint(telegram,secret),target_message:job.message_id}]);
    expect(updates.map(({channel,state,attempts})=>[channel,state,attempts])).toEqual([["telegram","sending",1],["email","sending",1],["telegram","sending",2]]);
  });
});

import {describe, expect, it, vi} from "vitest";
vi.mock("server-only",()=>({}));
import {deliverProjectFeedback, type DeliveryTarget, type FeedbackJob} from "@/lib/project-feedback-delivery";

const job:FeedbackJob={message_id:"7229b15b-e5c7-4665-874c-e5c50852a82b",attempts:1,project_slug:"n1ce-os",feedback_kind:"bug",subject:"Window issue",body:"<Sample> from the form"};
const telegram:DeliveryTarget={channel:"telegram",token:"123:mock-token-000000000000",chatId:"123456"};
const email:DeliveryTarget={channel:"email",apiKey:"mock",from:"from@example.test",to:"to@example.test"};

describe("private feedback delivery (mock adapters)",()=>{
  it("sends Telegram plain text only to the configured personal chat", async()=>{
    const send=vi.fn<typeof fetch>().mockResolvedValue(Response.json({ok:true}));
    expect(await deliverProjectFeedback(telegram,job,send)).toBe("sent");
    const [,init]=send.mock.calls[0];
    const payload=JSON.parse(String(init?.body));
    expect(payload.chat_id).toBe("123456");
    expect(payload).not.toHaveProperty("parse_mode");
    expect(payload.text).toContain(job.body);
  });
  it("keeps the email request idempotent and handles explicit failure separately",async()=>{
    const send=vi.fn<typeof fetch>().mockResolvedValue(new Response(null,{status:429}));
    expect(await deliverProjectFeedback(email,job,send)).toBe("failed");
    expect(new Headers(send.mock.calls[0][1]?.headers).get("Idempotency-Key")).toBe("portfolio-feedback/"+job.message_id);
  });
  it("does not mark an ambiguous Telegram response retryable",async()=>{
    const send=vi.fn<typeof fetch>().mockRejectedValue(new Error("timeout"));
    expect(await deliverProjectFeedback(telegram,job,send)).toBe("unknown");
    expect(await deliverProjectFeedback(email,job,send)).toBe("unknown");
  });
});

import {z} from "zod";
import {deliveryStates,feedbackChannels,feedbackKinds,feedbackPlatforms} from "@/lib/project-feedback";

const statuses=["new","read","archived","all"] as const;
const statusSchema=z.enum(statuses);
const channelSchema=z.enum(feedbackChannels);
const stateSchema=z.enum(deliveryStates);
const kindSchema=z.enum(feedbackKinds);
const osSchema=z.enum(feedbackPlatforms);
const dateSchema=z.iso.date();
const projectSchema=z.string().trim().max(100).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const versionSchema=z.string().trim().min(1).max(200);
const searchSchema=z.string().trim().min(1).max(100);
const pageSchema=z.string().regex(/^[1-9]\d{0,2}$/).transform(Number);

export function parseFeedbackFilters(query:Record<string,string|string[]|undefined>) {
  const from=dateSchema.safeParse(query.from).data, to=dateSchema.safeParse(query.to).data;
  return {
    inbox:statusSchema.safeParse(query.inbox).data??"new",
    project:projectSchema.safeParse(query.project).data,
    kind:kindSchema.safeParse(query.kind).data,
    os:osSchema.safeParse(query.os).data,
    version:versionSchema.safeParse(query.version).data,
    channel:channelSchema.safeParse(query.channel).data,
    state:stateSchema.safeParse(query.delivery).data,
    from,
    to:from && to && to<from ? undefined : to,
    q:searchSchema.safeParse(query.find).data,
    page:pageSchema.safeParse(query.page).data??1,
  };
}
export type FeedbackFilters=ReturnType<typeof parseFeedbackFilters>;

export function feedbackInboxUrl(filters:FeedbackFilters,patch:Partial<FeedbackFilters>={}) {
  const entries=Object.entries({...filters,...patch}).filter(([key,value])=>value!==undefined && value!=="" && !(key==="page" && value===1));
  const query=new URLSearchParams(entries.map(([key,value])=>[key==="state"?"delivery":key==="q"?"find":key,String(value)]));
  return `/studio?${query}#inbox`;
}

export function feedbackEndDate(date:string) {
  const end=new Date(date+"T00:00:00.000Z");
  end.setUTCDate(end.getUTCDate()+1);
  return end.toISOString();
}

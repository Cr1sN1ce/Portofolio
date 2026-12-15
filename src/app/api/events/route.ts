import {countEvent} from "@/lib/studio-count";
import {z} from "zod";
export async function POST(request:Request){
 const url=new URL(request.url);
 if(request.headers.get("origin")!==url.origin||request.headers.get("sec-fetch-site")!=="same-origin"||request.headers.get("content-type")!=="application/json"||!/^\d{1,3}$/.test(request.headers.get("content-length")||""))return new Response(null,{status:403});
 const event=z.object({kind:z.enum(["view","release","github","telegram","website"]),id:z.uuid()}).strict().safeParse(await request.json().catch(()=>null));
 if(!event.success)return new Response(null,{status:400});
 countEvent(event.data.kind,event.data.id);return new Response(null,{status:204})
}

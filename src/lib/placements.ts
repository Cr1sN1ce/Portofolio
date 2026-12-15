import {z} from "zod";
import {validLink} from "./studio-links";
import {linkedinProfileUrl} from "./social-links";
export const placement=z.object({
 platform:z.enum(["github","telegram","linkedin","website","email","documentation","other"]),
 label:z.string().trim().min(1).max(80),url:z.string().trim().min(1).max(2048),
 visible:z.boolean(),places:z.array(z.enum(["home","footer","contact"])).max(3)
}).refine(({platform,url})=>platform==="email"?z.email().safeParse(url).success:platform==="linkedin"?!!linkedinProfileUrl(url):url.startsWith("https://")&&validLink(platform,url));
export type Placement=z.infer<typeof placement>;
export function parsePlacements(data:unknown){
 const parsed=z.array(placement).max(24).safeParse(data);return parsed.success?parsed.data:[]
}

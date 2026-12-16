import {z} from "zod";
import {slug} from "./admin-schema";

export const feedbackKinds=["bug","idea","general","installation","compatibility","other"] as const;
export const feedbackPlatforms=["windows","macos","linux","android","ios","web","other"] as const;
export const feedbackChannels=["telegram","email"] as const;
export const deliveryStates=["pending","sending","sent","failed","unknown","disabled","not_configured","verification_required"] as const;
export const feedbackPlatformNames={windows:"Windows",macos:"macOS",linux:"Linux",android:"Android",ios:"iOS",web:"Web"} as const;

export const feedbackInput=z.object({
  project:slug, kind:z.enum(feedbackKinds), name:z.string().trim().max(100),
  appVersion:z.string().trim().max(200).default(""), appOS:z.enum(["",...feedbackPlatforms]).default(""),
  email:z.string().trim().max(254).pipe(z.union([z.literal(""),z.email()])), subject:z.string().trim().min(3).max(120), message:z.string().trim().min(10).max(4000), requestKey:z.uuid(),
});

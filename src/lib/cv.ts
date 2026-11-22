import { z } from "zod";

export const cvInput = z.object({
  title: z.string().trim().min(1).max(200),
  document_type: z.string().trim().min(1).max(80),
  locale: z.enum(["ro","en","ru"]),
  media_asset_id: z.uuid(),
  publication_status: z.enum(["draft","published"]),
  is_default: z.boolean(),
  sort_order: z.coerce.number().int().min(0).max(100000),
}).refine(cv => !cv.is_default || cv.publication_status === "published");

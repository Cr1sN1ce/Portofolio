"use server";
import { checkMutation } from "@/lib/supabase/owner";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
export async function bulkProjects(input: unknown, operation: unknown) {
  const client = await checkMutation();
  const items = z
    .array(z.object({ id: z.uuid(), updated_at: z.iso.datetime({ offset: true }) }))
    .min(1)
    .max(50)
    .parse(input);
  const op = z.enum(["archive", "draft", "order"]).parse(operation);
  const errors: string[] = [];
  for (const [i, item] of items.entries()) {
    const patch =
      op === "order"
        ? { position: i + 1 }
        : op === "archive"
          ? { publication_status: "draft", lifecycle: "archived" }
          : { publication_status: "draft", lifecycle: "unknown" };
    const { data, error } = await client
      .from("projects")
      .update(patch)
      .eq("id", item.id)
      .eq("updated_at", item.updated_at)
      .select("id")
      .maybeSingle();
    if (error || !data) errors.push(item.id);
  }
  updateTag("portfolio");
  revalidatePath("/studio/projects");
  return errors;
}

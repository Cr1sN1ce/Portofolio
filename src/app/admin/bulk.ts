"use server";
import { checkMutation } from "@/lib/supabase/owner";
import { revalidatePath, updateTag } from "next/cache";
import { writeProject } from "@/lib/studio-save";
import { projectEditorData } from "@/lib/admin-project";
import { lifecycles } from "@/lib/admin-schema";
import { z } from "zod";
export async function bulkProjects(input: unknown, operation: unknown, value?: unknown) {
  const client = await checkMutation();
  const items = z
    .array(z.object({ id: z.uuid(), updated_at: z.iso.datetime({ offset: true }) }))
    .min(1)
    .max(50)
    .parse(input);
  const op = z
    .enum([
      "archive",
      "draft",
      "order",
      "publish",
      "lifecycle",
      "categoryAdd",
      "categoryRemove",
      "techAdd",
      "techRemove",
    ])
    .parse(operation);
  const errors: string[] = [];
  for (const [i, item] of items.entries()) {
    if (op !== "order" && op !== "archive" && op !== "draft") {
      try {
        const project = await projectEditorData(item.id);
        if (!project || project.expected !== item.updated_at) {
          errors.push(item.id);
          continue;
        }
        const payload = project.initial;
        if (op === "publish") payload.publication_status = "published";
        if (op === "lifecycle") payload.lifecycle = z.enum(lifecycles).exclude(["archived"]).parse(value);
        if (op === "categoryAdd" || op === "categoryRemove") {
          const category = z.uuid().parse(value);
          payload.categories =
            op === "categoryAdd"
              ? [...new Set([...payload.categories, category])]
              : payload.categories.filter((c) => c !== category);
        }
        if (op === "techAdd" || op === "techRemove") {
          const tech = z.string().trim().min(1).max(200).parse(value);
          payload.technologies =
            op === "techAdd"
              ? [...new Set([...payload.technologies, tech])]
              : payload.technologies.filter((t) => t !== tech);
        }
        const result = await writeProject(client, payload, item.id, item.updated_at);
        if ("error" in result) errors.push(item.id);
      } catch {
        errors.push(item.id);
      }
      continue;
    }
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

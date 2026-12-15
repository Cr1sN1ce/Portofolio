import "server-only";
import { after } from "next/server";
import { storageAdmin } from "@/lib/supabase/storage-admin";
import { z } from "zod";
const budget = new Map<string, number>();
let minute = -1;
export function countEvent(kind: string, id: string) {
  if (!z.uuid().safeParse(id)) return;
  const current = Math.floor(Date.now() / 60000);
  if (current !== minute) {
    minute = current;
    budget.clear();
  }
  const key = kind + id,
    n = budget.get(key) || 0;
  if (n >= 60 || budget.size >= 256) return;
  budget.set(key, n + 1);
  try {
    after(async () => {
      try {
        await storageAdmin().rpc("count_studio_event", { event_kind: kind, target: id });
      } catch {
        /* optional aggregate */
      }
    });
  } catch {
    /* outside a request */
  }
}

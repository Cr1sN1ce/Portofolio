import { createHash } from "node:crypto";
// Imported only by Proxy and server actions. No fallback path.
export function ownerEntry() {
  const path = process.env.OWNER_ENTRY_PATH;
  return path && /^\/[a-zA-Z0-9_-]{24,80}$/.test(path) ? path : null;
}

export function entryMarker(path:string) {
  return createHash("sha256").update(path).digest("hex");
}

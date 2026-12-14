import {ownerId as configuredOwner} from "./identity";
import { redirect } from "next/navigation";
import { sessionClient } from "./session";

export async function ownerSession(writable = false) {
  const client = await sessionClient(writable);
  const ownerId = configuredOwner();
  if (!client || !ownerId) return null;
  const {data} = await client.auth.getClaims();
  if (data?.claims.sub !== ownerId) return null;
  return {client, aal: data.claims.aal};
}

export async function requireOwner(writable = false) {
  const session = await ownerSession(writable);
  if (!session) redirect("/");
  if (session.aal !== "aal2") redirect("/studio/mfa");
  const {data} = await session.client.rpc("is_portfolio_owner");
  if (data !== true) redirect("/");
  return session.client;
}

export async function checkMutation() {
  const client = await requireOwner(true);
  const {data, error} = await client.rpc("allow_portfolio_mutation");
  if (error || !data) throw new Error("Лимит изменений исчерпан или хранилище недоступно");
  return client;
}

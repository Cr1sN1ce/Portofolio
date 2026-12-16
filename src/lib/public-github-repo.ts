import "server-only";

import {z} from "zod";
import {repository} from "./studio-links";

const publicRepository=z.object({
  full_name:z.string().max(145), private:z.literal(false), visibility:z.literal("public").optional(),
  description:z.string().max(1500).nullable().optional(), language:z.string().max(70).nullable().optional(),
  stargazers_count:z.number().int().nonnegative(), forks_count:z.number().int().nonnegative(),
  open_issues_count:z.number().int().nonnegative(), has_issues:z.boolean().optional(),
  archived:z.boolean().optional(), pushed_at:z.iso.datetime({offset:true}).nullable().optional(),
  license:z.object({spdx_id:z.string().max(80).nullable().optional()}).nullable().optional(),
});

export async function readPublicGitHubRepo(href:string,request:typeof fetch=fetch) {
  const repo=repository(href);
  if (!repo) return null;
  const path=repo.toLowerCase().split("/").map(encodeURIComponent).join("/");
  try {
    const result=await request("https://api.github.com/repos/"+path,{
      method:"GET", redirect:"error",signal:AbortSignal.timeout(1800),
      headers:{Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},
      next:{revalidate:3600},
    });
    if (!result.ok) return null;
    const parsed=publicRepository.safeParse(await result.json());
    if (!parsed.success || parsed.data.full_name.toLowerCase()!==repo.toLowerCase()) return null;
    return parsed.data;
  } catch { return null; }
}

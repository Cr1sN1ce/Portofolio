import "server-only";

import {Code2} from "lucide-react";
import {
  siCloudflare,siCss,siElectron,siHtml5,siJavascript,siNextdotjs,siPostgresql,
  siPython,siReact,siRust,siSupabase,siTailwindcss,siTauri,siThreedotjs,siTypescript,siVercel,
} from "simple-icons/icons";
import type {SimpleIcon} from "simple-icons";

const brands:Record<string,SimpleIcon>={
  cloudflare:siCloudflare,css:siCss,css3:siCss,electron:siElectron,html:siHtml5,html5:siHtml5,
  javascript:siJavascript,js:siJavascript,nextjs:siNextdotjs,postgresql:siPostgresql,postgres:siPostgresql,
  python:siPython,react:siReact,reactjs:siReact,rust:siRust,supabase:siSupabase,tailwind:siTailwindcss,
  tailwindcss:siTailwindcss,tauri:siTauri,threejs:siThreedotjs,typescript:siTypescript,ts:siTypescript,vercel:siVercel,
};
export function ProjectTech({technologies}: {technologies: string[]}) {
  return <ul className="tags">{technologies.map(name=>{
    const key=name.toLowerCase().replace(/[^a-z0-9]/g,"");
    const brand=Object.hasOwn(brands,key)?brands[key]:undefined;
    return <li key={name}>{brand ? <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden focusable="false"><path d={brand.path} fill="currentColor"/></svg>
      : <Code2 size={13} aria-hidden/>}{name}</li>;
  })}</ul>;
}

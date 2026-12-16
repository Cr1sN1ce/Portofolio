"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Copy, Share2 } from "lucide-react";
import { normalizeArchitecture, releaseAnchor, releaseFragment, releaseFromHash, suggestedAsset, visitorOS } from "@/lib/project-experience";
import type { ReleaseAsset } from "@/content/data";

const subscribe = (callback: () => void) => {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
};
const getSection = () => {
  const section=window.location.hash.slice(1).split("/")[0];
  return section==="downloads"?"releases":section;
};

export function ProjectSections({sections, label}: {sections: {id: string; label: string; content: ReactNode}[]; label: string}) {
  const hash = useSyncExternalStore(subscribe, getSection, () => "");
  const active = sections.some(section => section.id === hash) ? hash : sections[0]?.id;
  return <>
    {sections.length > 1 && <nav className="product-nav" aria-label={label}>
      {sections.map(section => <a href={`#${section.id}`} aria-current={active === section.id ? "page" : undefined} key={section.id}>{section.label}</a>)}
    </nav>}
    {sections.map(section => <section className="product-panel" id={section.id} key={section.id} aria-label={section.label} hidden={section.id !== active}>
      {section.content}
    </section>)}
  </>;
}

export function DownloadRecommendation({assets, labels}: {assets: ReleaseAsset[]; labels: {download:string; choose:string}}) {
  const [selected, setSelected] = useState<ReleaseAsset>();
  useEffect(() => {
    let active = true;
    const os = visitorOS(navigator.userAgent);
    const uaData = (navigator as Navigator & {userAgentData?: {getHighEntropyValues?: (keys: string[]) => Promise<{architecture?: string;bitness?:string}>}}).userAgentData;
    Promise.resolve().then(async () => {
      let arch: string | undefined;
      try {
        const info = await uaData?.getHighEntropyValues?.(["architecture", "bitness"]);
        if (info?.architecture === "x86") arch = info.bitness === "64" ? "x64" : "x86";
        else if (info?.architecture === "arm" && info.bitness) arch = `arm${info.bitness}`;
        else if (info?.architecture) arch = normalizeArchitecture(info.architecture);
      } catch { /* An OS-only recommendation remains optional. */ }
      if (active) setSelected(suggestedAsset(assets, os, arch));
    });
    return () => { active = false; };
  }, [assets]);
  return selected
    ? <a className="site-button primary" href={`/downloads/${selected.id}`}>{labels.download} · {selected.os} {selected.architecture}</a>
    : <a className="site-button primary" href="#releases">{labels.choose}</a>;
}

export function ShareProject({title, label, copied, copyHint}: {title:string; label:string; copied:string; copyHint:string}) {
  const [status, setStatus] = useState("");
  const [copyUrl, setCopyUrl] = useState("");
  return <div className="product-share">
    <button type="button" className="site-button secondary" onClick={async () => {
      const url = window.location.href.split("#")[0];
      setStatus("");
      try {
        if (typeof navigator.share === "function") { await navigator.share({title,url}); return; }
        await navigator.clipboard.writeText(url);
        setStatus(copied);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setCopyUrl(url);
      }
    }}><Share2 size={15} aria-hidden />{label}</button>
    {status && <span role="status">{status}</span>}
    {copyUrl && <input aria-label={copyHint} value={copyUrl} readOnly onFocus={e => e.currentTarget.select()} />}
  </div>;
}

function getRelease() { return releaseFromHash(window.location.hash); }
export function ReleaseAnchorEffect() {
  const version=useSyncExternalStore(subscribe,getRelease,()=>"");
  useEffect(()=>{
    if (!version) return;
    const frame=requestAnimationFrame(()=>{
      const node=document.getElementById(releaseAnchor(version));
      if (!node) return;
      if (node instanceof HTMLDetailsElement) node.open=true;
      node.scrollIntoView({block:"start",behavior:"instant"});
    });
    return ()=>cancelAnimationFrame(frame);
  },[version]);
  return null;
}

export function CopyReleaseValue({value,version,label,copied,copyHint}: {
  value?:string;version?:string;label:string;copied:string;copyHint:string;
}) {
  const [status,setStatus]=useState("");
  const [manual,setManual]=useState("");
  async function copy() {
    const output=version ? window.location.href.split("#")[0]+releaseFragment(version) : (value??"");
    setStatus("");setManual("");
    try {
      await navigator.clipboard.writeText(output);
      setStatus(copied);
    } catch { setManual(output); }
  }
  return <span className="product-copy">
    <button type="button" className="site-button secondary" onClick={copy}><Copy size={14} aria-hidden/>{label}</button>
    {status && <span role="status">{status}</span>}
    {manual && <input value={manual} aria-label={copyHint} readOnly onFocus={event=>event.currentTarget.select()} />}
  </span>;
}

export function ReleaseHistory({releases,labels}:{
  releases:{id:string;version:string;channel:string;platforms:string[];date:string;content:ReactNode}[];
  labels:{history:string;channel:string;platform:string;all:string;sort:string;newest:string;oldest:string;more:string;none:string;channels:Record<string,string>;platforms:Record<string,string>};
}) {
  const [channel,setChannel]=useState("");
  const [platform,setPlatform]=useState("");
  const [order,setOrder]=useState("newest");
  const [limit,setLimit]=useState(5);
  const linkedVersion=useSyncExternalStore(subscribe,getRelease,()=>"");
  const highlighted=releases.find(release=>release.version===linkedVersion);
  const selected=releases.filter(release=>release!==highlighted && (!channel || release.channel===channel) && (!platform || release.platforms.includes(platform)));
  const sorted=order==="oldest" ? [...selected].sort((a,b)=>a.date.localeCompare(b.date)) : selected;
  if (!releases.length) return null;
  return <div className="product-history">
    <h3>{labels.history}</h3>
    <div className="product-filters">
      <label className="field">{labels.channel}<select value={channel} onChange={e=>{setChannel(e.target.value);setLimit(5);}}>
        <option value="">{labels.all}</option>{[...new Set(releases.map(r=>r.channel))].map(value=><option value={value} key={value}>{labels.channels[value]??value}</option>)}
      </select></label>
      <label className="field">{labels.platform}<select value={platform} onChange={e=>{setPlatform(e.target.value);setLimit(5);}}>
        <option value="">{labels.all}</option>{[...new Set(releases.flatMap(r=>r.platforms))].map(value=><option value={value} key={value}>{labels.platforms[value]??value}</option>)}
      </select></label>
      <label className="field">{labels.sort}<select value={order} onChange={e=>{setOrder(e.target.value);setLimit(5);}}>
        <option value="newest">{labels.newest}</option><option value="oldest">{labels.oldest}</option>
      </select></label>
    </div>
    {highlighted && <div key={highlighted.id}>{highlighted.content}</div>}
    {!sorted.length && !highlighted && <p role="status">{labels.none}</p>}
    {sorted.slice(0,limit).map(release=><div key={release.id}>{release.content}</div>)}
    {sorted.length>limit && <button type="button" className="site-button secondary" onClick={()=>setLimit(limit+5)}>{labels.more}</button>}
  </div>;
}

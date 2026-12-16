"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { Maximize, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { unoptimizedAsset } from "@/lib/urls";

const Viewer = dynamic(() => import("./project-media-viewer"), {ssr:false});
export type ProjectMedia = { kind:"image"|"video"; src:string; alt:string; caption?:string; lang?:string; poster?:string; videoType?:string };

export function ProjectMediaGallery({items}: {items:ProjectMedia[]}) {
  const t = useTranslations();
  const [ref, api] = useEmblaCarousel();
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const index = useSyncExternalStore(
    notify => {
      api?.on("select", notify).on("reInit", notify);
      return () => { api?.off("select", notify).off("reInit", notify); };
    }, () => api?.selectedScrollSnap() ?? 0, () => 0,
  );
  const move = (i:number) => api?.scrollTo(i, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const current = items[index];
  const canOpen = current?.kind === "image" || Boolean(current?.videoType && !failed[current.src]);
  return <div className="gallery">
    <div ref={ref} className="gallery-viewport">
      <div className="gallery-track">
        {items.map((item, i) => <div className="gallery-slide product-media-slide" key={item.src+"-"+i} aria-hidden={i !== index} inert={i !== index}>
          {item.kind === "image" ? <button type="button" className="product-image-button" aria-label={item.alt} onClick={() => setFull(true)}>
            <Image src={item.src} alt={item.alt} unoptimized={unoptimizedAsset(item.src)} fill sizes="(max-width: 760px) 100vw, 900px" />
          </button> : i === index && (item.videoType && !failed[item.src]
            ? <video controls playsInline preload="none" poster={item.poster} src={item.src} aria-label={item.alt} onError={() => setFailed(previous => ({...previous,[item.src]:true}))} />
            : <a className="site-button secondary" href={item.src} target={item.src.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{t("product.openVideo")}</a>)}
        </div>)}
      </div>
    </div>
    <div className="gallery-controls">
      <button type="button" className="site-button secondary" disabled={!index} onClick={() => move(index - 1)}>{t("previous")}</button>
      <span aria-live="polite">{index + 1} / {items.length}</span>
      <button type="button" className="site-button secondary" disabled={index >= items.length - 1} onClick={() => move(index + 1)}>{t("next")}</button>
      {canOpen && <button type="button" className="site-button secondary" onClick={() => setFull(true)}><Maximize size={14} aria-hidden />{t("product.fullscreen")}</button>}
    </div>
    {current?.caption && <p lang={current.lang}>{current.caption}</p>}
    <div className="gallery-thumbs" onKeyDown={e => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const next = index + (e.key === "ArrowLeft" ? -1 : 1);
        if (next >= 0 && next < items.length) {
          e.preventDefault(); move(next); e.currentTarget.querySelectorAll("button")[next]?.focus();
        }
      }
    }}>{items.map((item, i) => <button className="product-thumb" type="button" aria-label={item.alt} aria-current={i === index ? "true" : undefined} onClick={() => move(i)} key={item.src+"-"+i}>
      {(item.kind === "image" || item.poster) && <Image src={item.poster || item.src} alt="" width={96} height={64} unoptimized={unoptimizedAsset(item.poster || item.src)} />}
      {item.kind === "video" && <Play size={18} aria-hidden />}
    </button>)}</div>
    {full && canOpen && <Viewer items={items} selected={index} close={() => setFull(false)} />}
  </div>;
}

"use client";

import { unoptimizedAsset } from "@/lib/urls";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import useEmblaCarousel from "embla-carousel-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";

const GalleryLightbox = dynamic(() => import("./gallery-lightbox"), {ssr:false});

export function Gallery({images}: {images: {src: string; alt: string; caption?: string; lang?: string}[]}) {
  const [ref, api] = useEmblaCarousel();
  const [index, setIndex] = useState(-1);
  const t = useTranslations();
  const selected = useSyncExternalStore(
    notify => {
      api?.on("select", notify).on("reInit", notify);
      return () => { api?.off("select", notify).off("reInit", notify); };
    },
    () => api?.selectedScrollSnap() ?? 0,
    () => 0,
  );
  const move = (next: number) => {
    if (!api) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    api.scrollTo(next, reducedMotion);
  };
  return <div className="gallery">
    <div ref={ref} className="gallery-viewport" onKeyDown={event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      move(selected + (event.key === "ArrowLeft" ? -1 : 1));
    }}>
      <div className="gallery-track">
        {images.map((img, i) => <button type="button" className="gallery-slide" onClick={() => setIndex(i)} key={i}>
          <Image src={img.src} alt={img.alt} unoptimized={unoptimizedAsset(img.src)} fill sizes="(max-width: 760px) 100vw, 900px" />
        </button>)}
      </div>
    </div>
    <div className="gallery-controls">
      <button type="button" className="site-button secondary" disabled={selected === 0} onClick={() => move(selected - 1)}>{t("previous")}</button>
      <button type="button" className="site-button secondary" disabled={selected >= images.length - 1} onClick={() => move(selected + 1)}>{t("next")}</button>
    </div>
    {images[selected]?.caption && <p className="prose-text" lang={images[selected].lang}>{images[selected].caption}</p>}
    <div className="gallery-thumbs">{images.map((img, i) => <button type="button" aria-label={`${t("screenshots")} ${i+1}`} aria-current={i === selected ? "true" : undefined} onClick={() => move(i)} key={i}><Image src={img.src} alt="" width={96} height={64} unoptimized={unoptimizedAsset(img.src)} /></button>)}</div>
    {index >= 0 && <GalleryLightbox images={images} index={index} close={() => setIndex(-1)} />}
  </div>;
}

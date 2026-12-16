"use client";

import Lightbox, {type Slide} from "yet-another-react-lightbox";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import Video from "yet-another-react-lightbox/plugins/video";
import { useTranslations } from "next-intl";
import type { ProjectMedia } from "./project-media";
import "yet-another-react-lightbox/styles.css";

export default function ProjectMediaViewer({items, selected, close}: {items: ProjectMedia[]; selected: number; close: () => void}) {
  const t = useTranslations();
  const playable = items.filter(item => item.kind === "image" || item.videoType);
  const slides = playable.map<Slide>(item => item.kind === "image"
    ? {src:item.src, alt:item.alt}
    : {type:"video", poster:item.poster, sources:[{src:item.src, type:item.videoType!}], controls:true, playsInline:true, preload:"none"});
  return <Lightbox open index={playable.indexOf(items[selected])} slides={slides} close={close} plugins={[Video,Fullscreen]}
    labels={{Close:t("close"), Previous:t("previous"), Next:t("next")}} />;
}

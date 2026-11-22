"use client";

import Lightbox from "yet-another-react-lightbox";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import { useTranslations } from "next-intl";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/thumbnails.css";

export default function GalleryLightbox({images,index,close}: {images:{src:string;alt:string}[];index:number;close:()=>void}) {
  const t = useTranslations();
  return <Lightbox open close={close} index={index} slides={images} plugins={[Fullscreen,Thumbnails]}
    labels={{Close:t("close"),Previous:t("previous"),Next:t("next")}} />;
}

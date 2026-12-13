"use client";

import type { View } from "./models";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, CodeXml, Play, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import Image from "next/image";

type Slide = { slug:string; title:string; kind:string; summary:string; lang:string; tags:string[] };
const copy = {
  en: {
    demo:"Try demo", open:"View project", reset:"Reset", sorted:"4 files sorted", utility:"Windows utility",
    folder:"Sort messy folders by file type. Get a report of every move.",
    keys:"Press a key to add 1, 2 or 5 clicks to your score.", os:"One desktop, two styles. Select a laptop for a closer look.",click:"Click",zoom:"Explore",score:"Clicks", projects:"Selected projects"
  },
  ru: {
    demo:"Демо", open:"О проекте", reset:"Сбросить", sorted:"4 файла разобраны", utility:"Утилита для Windows",
    folder:"Распределите файлы по типам и получите отчёт о каждом перемещении.",
    keys:"Нажимайте клавиши, чтобы прибавить к счёту 1, 2 или 5 кликов.", os:"Один рабочий стол в двух стилях. Выберите ноутбук, чтобы рассмотреть интерфейс.",click:"Клик",zoom:"Приблизить",score:"Клики", projects:"Избранные проекты"
  },
  ro: {
    demo:"Încearcă", open:"Vezi proiectul", reset:"Reset", sorted:"4 fișiere sortate", utility:"Utilitar Windows",
    folder:"Sortează fișierele după tip și primește un raport pentru fiecare mutare.",
    keys:"Apasă o tastă pentru a adăuga 1, 2 sau 5 clicuri.", os:"Un desktop, două stiluri. Alege un laptop pentru a vedea detaliile.",click:"Clic",zoom:"Apropie",score:"Clicuri", projects:"Proiecte selectate"
  }
};


function Folder({sorted}:{sorted:boolean}) {
  return <div className={sorted ? "folio sorted" : "folio"}>
    <Image alt="" src="/showcase/folder.webp" width={1536} height={1024} unoptimized priority />
    {["text","photo","sound","code"].map((type,i)=>
      <div key={type} className={"sheet "+type} style={{transitionDelay:i*95+"ms"}}>
        {i===0 ? <i/> : i===1 ? <svg viewBox="0 0 100 82" preserveAspectRatio="xMidYMid slice"><rect width="100" height="82" fill="#9ecbff"/><circle cx="75" cy="19" r="9" fill="white"/><path fill="#455d84" d="M0 59L44 11 73 52 85 36 100 54V82H0"/><path fill="white" d="M21 36L44 11 60 34 44 25 37 34 34 29"/><path fill="#122b4b" d="M0 49L55 70 100 43V82H0"/></svg> :
          i===2 ? [2,4,6,3,8,10,5,3,7,4,2].map((h,j)=><b key={j} style={{height:h*6+"%"}}/>) : <CodeXml strokeWidth={2.6}/>}
      </div>)}
    <Image className="lip" alt="" src="/showcase/folder.webp" width={1536} height={1024} unoptimized />
  </div>;
}

function Model({slide,step}:{slide:Slide;step:number}) {
  if(slide.kind==="folder") return <Folder sorted={!!step}/>;
  if(slide.kind==="keys") return <div className="keyboard">{["1×","2×","5×"].map((key,i)=>
    <div key={key} className={step===i?"cap pressed":"cap"}>
      {Array.from({length:16},(_,z)=><i key={z} style={{transform:"translateZ("+z*.55+"cqw) scale("+(1-z*.009)+")"}}/>)}
      <strong>{key}</strong>
    </div>)}</div>;
  if(slide.kind==="os") return <div className={"notebooks focus-"+step}>
    {["furros","chocolate"].map(file=><div key={file} className="notebook">
      <Image src={"/showcase/"+file+".png"} width={1919} height={1079} alt="" unoptimized/>
    </div>)}
  </div>;
  return <div className="deck">{[2,1,0].map(i=><strong key={i} style={{transform:"translateZ("+(-i*6)+"cqw) rotate("+i*10+"deg)"}}>{slide.tags[(step+i)%slide.tags.length]}</strong>)}</div>;
}

function WebGLStage({kind,step,reduced,selectKey}:View & {selectKey:(i:number)=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const engine=useRef<ReturnType<typeof import("./models").mount>>(undefined);
  const onSelect=useRef(selectKey);
  const current=useRef({kind,step,reduced});
  useEffect(()=>{
    onSelect.current=selectKey;
    current.current={kind,step,reduced};
    engine.current?.set(current.current);
  },[kind,step,reduced,selectKey]);
  useEffect(()=>{
    let disposed=false;
    import("./models").then(({mount})=>{
      if(!disposed && canvas.current)engine.current=mount(canvas.current,current.current,i=>onSelect.current(i));
    }).catch(()=>{ /* CSS presentation remains interactive without the renderer. */ });
    return ()=>{disposed=true;engine.current?.dispose();engine.current=undefined};
  },[]);
  return <canvas className="show-gl" ref={canvas} aria-hidden="true"/>;
}

export function Showcase({slides}:{slides:Slide[]}) {
  const locale=useLocale();
  const c=copy[locale as keyof typeof copy] ?? copy.en;
  const t=useTranslations();
  const [index,setIndex]=useState(0);
  const [step,setStep]=useState(0);
  const [score,setScore]=useState(0);
  const kind=slides[index]?.kind ?? slides[0]?.kind;
  const select=useCallback((i:number)=>{
    setStep(i);
    if(kind==="keys") setScore(value=>value+[1,2,5][i]);
  },[kind]);
  const reduced=useReducedMotion();
  const x=useMotionValue(0), y=useMotionValue(0);
  const rotateX=useSpring(x,{stiffness:130,damping:19});
  const rotateY=useSpring(y,{stiffness:130,damping:19});
  const slide=slides[index] ?? slides[0];
  if(!slide) return null;
  const {title,slug}=slide;
  const description=kind==="folder"?c.folder:kind==="keys"?c.keys:kind==="os"?c.os:null;
  const count=kind==="folder"?2:description?3:slide.tags.length;
  const advance=()=>select((step+1)%count);
  const choose=(i:number)=>{setIndex((i+slides.length)%slides.length);setStep(0);setScore(0)};
  const action=kind==="keys"?c.click:step===count-1?c.reset:kind==="os"?c.zoom:c.demo;
  const status=kind==="folder"?(step?c.sorted+" · TXT / JPG / WAV / JS":""):kind==="keys"?c.score+" · "+score:kind==="os"?["FurrOS + Chocolate OS","FurrOS","Chocolate OS"][step]:slide.tags[step];
  return <section className="showcase" aria-label={c.projects}>
    <div className="show-body">
      <div className="show-copy" key={slug} aria-live="polite">
        <div className="show-label">{kind==="os"?"Desktop OS":kind==="keys"?"Clicker":description?c.utility:slide.tags[0]}</div>
        <h2 className={title.length>18 || title.split(" ").some(w=>w.length>9)?"long-title":""}>{description && title.includes(" ") ? <>{title.split(" ")[0]} <br/>{title.slice(title.indexOf(" ")+1)}</> : title}</h2>
        <p lang={description?locale:slide.lang}>{description || slide.summary}</p>
        <div className="show-actions">
          <button onClick={advance}>{action}{kind!=="keys" && step===count-1?<RotateCcw size={17}/>:<Play fill="currentColor" size={15}/>}</button>
          <Link href={`/projects/${slug}`}>{c.open}<ArrowUpRight size={21}/></Link>
        </div>
      </div>
      <div className="stage" onPointerMove={e=>{
        if(reduced || e.pointerType==="touch") return;
        const box=e.currentTarget.getBoundingClientRect();
        x.set((.5-(e.clientY-box.top)/box.height)*22);
        y.set(((e.clientX-box.left)/box.width-.5)*32);
      }} onPointerLeave={()=>{x.set(0);y.set(0)}}>
        <motion.button type="button" key={slug} className="model" aria-label={title+" · "+action} onClick={advance}
          style={reduced?{}:{rotateX,rotateY}} initial={reduced?false:{rotateZ:-9,scale:.82}}
          animate={{rotateZ:0,scale:1}} transition={{type:"spring",stiffness:115,damping:16}}>
          <div aria-hidden="true" className="object"><Model slide={slide} step={step}/></div>
        </motion.button>
        {description && <WebGLStage selectKey={select} kind={kind} step={step} reduced={!!reduced}/>}
        <div className="show-result" aria-live="polite">{status}</div>
      </div>
    </div>
    <div className="rail">
      {slides.map((item,i)=><button key={item.slug} aria-pressed={i===index} onClick={()=>choose(i)}>
        <div className="mini" aria-hidden="true"><Model slide={item} step={0}/></div>{item.title}
      </button>)}
      {slides.length>1 && <div className="arrows">
        <button aria-label={t("previous")} onClick={()=>choose(index-1)}><ArrowLeft/></button>
        <button aria-label={t("next")} onClick={()=>choose(index+1)}><ArrowRight/></button>
      </div>}
    </div>
  </section>;
}

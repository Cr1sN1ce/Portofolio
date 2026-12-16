"use client";

import type {ReactNode} from "react";
import {useLocale,useTranslations} from "next-intl";
import {
  contentSections,extensionStoreKeys,extensionStores,extensionStoreUrl,featureIcons,guidePlatforms,
  moveProjectItem,roadmapStatuses,type ProjectStructuredContent,
} from "@/lib/project-content";
import {projectContentCopy} from "@/lib/project-content-copy";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";

type FieldProps={label:string; children:ReactNode};
function Field({label,children}:FieldProps) {
  return <label className="field">{label}{children}</label>;
}

function RowControls({index,length,name,move,remove}:{
  index:number; length:number; name:string; move:(from:number,to:number)=>void; remove?:()=>void;
}) {
  const copy=projectContentCopy(useLocale());
  return <div className="actions">
    <Button type="button" variant="outline" disabled={index===0}
      aria-label={copy.up+": "+name} onClick={()=>move(index,index-1)}>↑ {copy.up}</Button>
    <Button type="button" variant="outline" disabled={index===length-1}
      aria-label={copy.down+": "+name} onClick={()=>move(index,index+1)}>↓ {copy.down}</Button>
    {remove && <Button type="button" variant="outline" aria-label={copy.remove+": "+name} onClick={remove}>{copy.remove}</Button>}
  </div>;
}

type LocalChange = <K extends "keyFeatures"|"installationGuides"|"roadmapEntries">(key:K,value:NonNullable<ProjectStructuredContent[K]>)=>void;

export function StructuredProjectEditor({content,onChange}:{content:ProjectStructuredContent;onChange:LocalChange}) {
  const t=useTranslations("product");
  const copy=projectContentCopy(useLocale());
  const features=content.keyFeatures??[];
  const guides=content.installationGuides??[];
  const milestones=content.roadmapEntries??[];
  const updateFeature=(i:number,value:Partial<(typeof features)[number]>)=>
    onChange("keyFeatures",features.map((item,index)=>index===i?{...item,...value}:item));
  const updateGuide=(i:number,value:Partial<(typeof guides)[number]>)=>
    onChange("installationGuides",guides.map((item,index)=>index===i?{...item,...value}:item));
  const updateMilestone=(i:number,value:Partial<(typeof milestones)[number]>)=>
    onChange("roadmapEntries",milestones.map((item,index)=>index===i?{...item,...value}:item));
  const available=guidePlatforms.find(platform=>!guides.some(item=>item.platform===platform));
  return <div className="grid gap-4">
    <fieldset className="grid gap-3">
      <legend>{copy.features}</legend>
      {features.map((item,index)=><div className="grid min-w-0 gap-2 rounded-md border p-3" key={index}>
        <Field label={copy.title}><Input value={item.title} required maxLength={180} onChange={e=>updateFeature(index,{title:e.target.value})}/></Field>
        <Field label={copy.description}><Textarea rows={3} maxLength={1200} value={item.description} onChange={e=>updateFeature(index,{description:e.target.value})}/></Field>
        <Field label={copy.icon}><select value={item.icon} onChange={e=>{
          const icon=featureIcons.find(icon=>icon===e.target.value);
          if(icon)updateFeature(index,{icon});
        }}>{featureIcons.map(icon=><option key={icon} value={icon}>{copy.icons[icon]}</option>)}</select></Field>
        <Field label={copy.link}><Input type="url" maxLength={2048} value={item.url} onChange={e=>updateFeature(index,{url:e.target.value})}/></Field>
        <label className="inline-check"><input type="checkbox" checked={item.visible} onChange={e=>updateFeature(index,{visible:e.target.checked})}/> {copy.visible}</label>
        <RowControls index={index} length={features.length} name={item.title||String(index+1)}
          move={(from,to)=>onChange("keyFeatures",moveProjectItem(features,from,to))}
          remove={()=>onChange("keyFeatures",features.filter((_,i)=>i!==index))}/>
      </div>)}
      <Button type="button" variant="outline" disabled={features.length>=20} onClick={()=>onChange("keyFeatures",
        [...features,{title:"",description:"",icon:"sparkles",url:"",visible:true}])}>{copy.addFeature}</Button>
    </fieldset>
    <fieldset className="grid gap-3">
      <legend>{t("installation")} · {copy.platform}</legend>
      {guides.map((item,index)=><div className="grid min-w-0 gap-2 rounded-md border p-3" key={index}>
        <Field label={copy.platform}><select value={item.platform} onChange={e=>{
          const platform=guidePlatforms.find(value=>value===e.target.value);
          if(platform)updateGuide(index,{platform});
        }}>{guidePlatforms.map(platform=><option key={platform} value={platform}
          disabled={item.platform!==platform && guides.some(guide=>guide.platform===platform)}>{copy.platforms[platform]}</option>)}</select></Field>
        <Field label={copy.guide}><Textarea rows={4} required maxLength={5000} value={item.body} onChange={e=>updateGuide(index,{body:e.target.value})}/></Field>
        <RowControls index={index} length={guides.length} name={copy.platforms[item.platform]}
          move={(from,to)=>onChange("installationGuides",moveProjectItem(guides,from,to))}
          remove={()=>onChange("installationGuides",guides.filter((_,i)=>i!==index))}/>
      </div>)}
      <Button type="button" variant="outline" disabled={!available} onClick={()=>available&&onChange("installationGuides",
        [...guides,{platform:available,body:""}])}>{copy.addGuide}</Button>
    </fieldset>
    <fieldset className="grid gap-3">
      <legend>{t("roadmap")}</legend>
      {milestones.map((item,index)=><div className="grid min-w-0 gap-2 rounded-md border p-3" key={index}>
        <Field label={copy.title}><Input value={item.title} required maxLength={180} onChange={e=>updateMilestone(index,{title:e.target.value})}/></Field>
        <Field label={copy.description}><Textarea rows={3} maxLength={1200} value={item.description} onChange={e=>updateMilestone(index,{description:e.target.value})}/></Field>
        <Field label={copy.status}><select value={item.status} onChange={e=>{
          const status=roadmapStatuses.find(value=>value===e.target.value);
          if(status)updateMilestone(index,{status});
        }}>{roadmapStatuses.map(status=><option key={status} value={status}>{copy.statuses[status]}</option>)}</select></Field>
        <Field label={copy.target}><Input value={item.targetVersion} maxLength={40} onChange={e=>updateMilestone(index,{targetVersion:e.target.value})}/></Field>
        <RowControls index={index} length={milestones.length} name={item.title||String(index+1)}
          move={(from,to)=>onChange("roadmapEntries",moveProjectItem(milestones,from,to))}
          remove={()=>onChange("roadmapEntries",milestones.filter((_,i)=>i!==index))}/>
      </div>)}
      <Button type="button" variant="outline" disabled={milestones.length>=24} onClick={()=>onChange("roadmapEntries",
        [...milestones,{title:"",description:"",status:"planned",targetVersion:""}])}>{copy.addMilestone}</Button>
    </fieldset>
  </div>;
}

type Order = NonNullable<ProjectStructuredContent["sectionOrder"]>;
type Stores = NonNullable<ProjectStructuredContent["extensionStores"]>;

export function ProjectContentSettings({order,stores,showStores,changeOrder,changeStores}:{
  order?:Order;stores?:Stores;showStores:boolean;changeOrder:(next:Order)=>void;changeStores:(next:Stores)=>void;
}) {
  const t=useTranslations("product");
  const copy=projectContentCopy(useLocale());
  const configuredOrder=[...new Set([...(order??[]),...contentSections])];
  const labels={features:copy.features,gallery:t("gallery"),releases:copy.releases,installation:t("installation"),
    requirements:t("requirements"),roadmap:t("roadmap"),faq:t("faq"),feedback:t("feedback")};
  return <div className="grid gap-4">
    <fieldset className="grid gap-3">
      <legend>{copy.sectionOrder}</legend>
      <p>{copy.orderHelp}</p>
      <ol className="grid gap-2">{configuredOrder.map((section,index)=><li className="flex flex-wrap items-center justify-between gap-2" key={section}>
        <span>{labels[section]}</span>
        <RowControls index={index} length={configuredOrder.length} name={labels[section]}
          move={(from,to)=>changeOrder(moveProjectItem(configuredOrder,from,to))}/>
      </li>)}</ol>
    </fieldset>
    {showStores && <fieldset className="grid gap-3">
      <legend>{copy.extensionStores}</legend>
      <p>{copy.storeHelp}</p>
      {extensionStoreKeys.map(store=><Field label={extensionStores[store].label} key={store}><Input type="url" placeholder={extensionStores[store].origin}
        value={stores?.[store]??""} maxLength={2048} aria-invalid={Boolean(stores?.[store]&&!extensionStoreUrl(store,stores[store]))}
        onChange={e=>changeStores({...stores,[store]:e.target.value})}/></Field>)}
    </fieldset>}
  </div>;
}

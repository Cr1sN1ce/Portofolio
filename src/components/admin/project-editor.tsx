"use client";

import { ProjectGallery, type GalleryAsset } from "./project-gallery";
import Link from "next/link";
import {useEffect,useState} from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { lifecycles, linkKinds, locales, projectInput, types, type ProjectInput } from "@/lib/admin-schema";
import { completeTranslation } from "@/lib/project-localization";
import { saveProject, deleteProject } from "@/app/admin/editor-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Choice = {id:string; name:string};
const optionalYear = (value: string | number | null | undefined) =>
  value == null || value === "" ? null : Number(value);
const textLines = (value: string | string[]) => Array.isArray(value) ? value : value.split("\n").map(s => s.trim()).filter(Boolean);
const specifications = (value: string | Record<string,string>) => typeof value === "string" ? Object.fromEntries(textLines(value).map(line => {
  const [key,...rest] = line.split("=");
  return [key.trim(),rest.join("=").trim()];
})) : value;

export function ProjectEditor({startTab=0,githubDescription,initial, categories, assets, id, expected}: {startTab?:number;githubDescription?:string;initial:ProjectInput; categories:Choice[]; assets:GalleryAsset[]; id?:string; expected?:string}) {
  const {register,reset:restore,subscribe,control,handleSubmit,formState,setValue} = useForm<ProjectInput>({defaultValues:initial,resolver:zodResolver(projectInput)});
  const translations = useFieldArray({control,name:"translations"});
  const links = useFieldArray({control,name:"links"});
  const [tab,choose]=useState(startTab);
  const [dirty,mark]=useState(false);
  const [backup,offer]=useState(false);
  const [stamp,note]=useState("");
  const key="n1ce-draft:"+(id||"new")+":"+(expected||"");
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>;
    try{if(new URLSearchParams(location.search).get("saved")==="1"&&sessionStorage.getItem("studio-commit")===key)sessionStorage.removeItem(key);if(sessionStorage.getItem(key))queueMicrotask(()=>offer(true))}catch{}
    const subscription=subscribe({formState:{values:true},callback:({values:value})=>{
      mark(true);clearTimeout(timer);
      if(value.publication_status!=="draft")return;
      timer=setTimeout(()=>{
        try{if(!backup){sessionStorage.setItem(key,JSON.stringify(value));note("Черновик в этой вкладке · "+new Date().toLocaleTimeString())}}catch{note("Автосохранение недоступно")}
      },1000);
    }});
    return()=>{clearTimeout(timer);subscription()}
  },[key,subscribe,backup]);
  useEffect(()=>{
    if(!dirty)return;
    const warn=(event:BeforeUnloadEvent)=>event.preventDefault();
    const leave=(e:MouseEvent)=>{if(e.target instanceof Element&&e.target.closest("a[href]")&&!confirm("Покинуть редактор без сохранения?"))e.preventDefault()};
    window.addEventListener("beforeunload",warn);document.addEventListener("click",leave,true);
    return()=>{window.removeEventListener("beforeunload",warn);document.removeEventListener("click",leave,true)}
  },[dirty]);
  const media = useWatch({control,name:"media"});
  const [removed,setRemoved] = useState<GalleryAsset[]>([]);
  const [uploading,setUploading] = useState(false);
  const [error,setError] = useState("");
  const [activeLocale,setActiveLocale] = useState<(typeof locales)[number]>(initial.translations[0]?.locale ?? "ro");
  const translationValues = useWatch({control,name:"translations"});
  return <>
    {backup&&<div className="actions"><span>Есть локальный черновик.</span><Button onClick={()=>{
      const parsed=projectInput.safeParse(JSON.parse(sessionStorage.getItem(key)||"null"));
      if(parsed.success&&parsed.data.publication_status==="draft"){restore(parsed.data);offer(false)}else setError("Неполный черновик. Сначала заполните обязательные поля.")
    }}>Восстановить</Button><Button variant="outline" onClick={()=>{sessionStorage.removeItem(key);offer(false)}}>Забыть</Button></div>}
    <nav className="tabs">{["Основное","Описание","Медиа","Релизы","Ссылки","Технологии","Требования","Переводы","SEO","Видимость"].map((name,i)=><button key={name} type="button" aria-pressed={tab===i} onClick={()=>choose(i)}>{name}</button>)}</nav>
    <form noValidate className="admin-form" onSubmit={handleSubmit(async values => {
      if (uploading) return;
      setError("");
      if(removed.length&&!confirm("Удалить отмеченные файлы при сохранении?"))return;
      try{sessionStorage.setItem("studio-commit",key)}catch{}
      const result = await saveProject(values,id,expected,removed.map(a => a.id));
      if (result?.error){setError(result.error);try{sessionStorage.removeItem("studio-commit")}catch{}}
    }, errors => setError("Проверьте поля: " + Object.keys(errors).join(", ")))}>
      <div hidden={tab!==0&&tab!==9} className="admin-grid">
        <label className="field" hidden={tab===9}>Адрес<Input {...register("slug")} required /></label>
        <label className="field" hidden={tab===9}>Тип<select {...register("project_type")}>{types.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="field">Статус разработки<select {...register("lifecycle")}>{lifecycles.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="field" hidden={tab!==9}>Публикация<select {...register("publication_status")}><option value="draft">Черновик</option><option value="published">Опубликован</option></select></label>
        <label className="field" hidden={tab===9}>Год<Input type="number" {...register("year",{setValueAs:optionalYear})} min={1900} max={2200} /></label>
        <label className="field">Порядок<Input type="number" {...register("position",{valueAsNumber:true})} min={0} required /></label>
        <label className="field" hidden={tab===9}>Открытый код<select defaultValue={String(initial.open_source)} onChange={event => setValue("open_source",event.target.value === "null" ? null : event.target.value === "true")}><option value="null">Не указано</option><option value="true">Да</option><option value="false">Нет</option></select></label>
        <label className="inline-check"><input type="checkbox" {...register("featured")} /> Избранный</label>
      </div>
      <fieldset hidden={tab!==0}><legend>Категории</legend><div className="actions">{categories.map(category=><label className="inline-check" key={category.id}><input {...register("categories")} type="checkbox" value={category.id} />{category.name}</label>)}</div></fieldset>
      <label className="field" hidden={tab!==5}>Технологии, по одной на строку<Textarea defaultValue={initial.technologies.join("\n")} onChange={event => setValue("technologies",textLines(event.target.value))} /></label>
      <fieldset hidden={![1,6,7,8].includes(tab)}><legend>Переводы</legend>
        <div className="actions" aria-label="Язык перевода">
          {locales.map(locale => {
            const translation = translationValues.find(item => item.locale === locale);
            return <Button key={locale} type="button" variant="outline" aria-pressed={activeLocale === locale} onClick={() => {
              setActiveLocale(locale);
              if (!translation) translations.append({locale,title:"",summary:"",description:"",features:[],specifications:{}});
            }}>{locale.toUpperCase()} · {translation && completeTranslation(translation) ? "Готов" : "Не заполнен"}</Button>;
          })}
        </div>
        {translations.fields.map((field,index)=><div className="admin-editor-row" key={field.id} hidden={tab!==7&&field.locale !== activeLocale}>
          <strong>{field.locale.toUpperCase()}</strong><div className="grid gap-3" hidden={tab!==1&&tab!==7}>
          <label className="field">Заголовок<Input {...register(`translations.${index}.title`)} /></label>
          <label className="field">Краткое описание<Textarea {...register(`translations.${index}.summary`)} /></label>
          {githubDescription&&<Button variant="outline" type="button" onClick={()=>{if(confirm("Заменить описание в форме текстом из GitHub?"))setValue(`translations.${index}.description`,githubDescription)}}>Импортировать описание GitHub</Button>}
          <label className="field">Подробное описание · для Markdown начните с md: на отдельной строке<Textarea rows={6} {...register(`translations.${index}.description`)} /></label>
          <label className="field">Возможности, по одной на строку<Textarea defaultValue={field.features.join("\n")} onChange={event => setValue(`translations.${index}.features`,textLines(event.target.value))} /></label>
          </div><label hidden={tab!==6} className="field">Характеристики, по одной на строку (название=значение)<Textarea defaultValue={Object.entries(field.specifications).map(([key,value])=>key+"="+value).join("\n")} onChange={event => setValue(`translations.${index}.specifications`,specifications(event.target.value))} /></label>
          <div className="grid gap-3" hidden={tab!==8}><label className="field">SEO-заголовок<Input {...register(`translations.${index}.localized.seoTitle`)} /></label>
          <label className="field">SEO-описание<Textarea {...register(`translations.${index}.localized.seoDescription`)} /></label>
          <label className="field">Теги, по одному на строку<Textarea defaultValue={field.localized?.tags?.join("\n")} onChange={event => setValue(`translations.${index}.localized.tags`,textLines(event.target.value))} /></label>
          {([[ "linkLabels", "Подписи ссылок (тип=подпись)" ], ["mediaAlt", "Alt / заголовки видео (ID медиа=текст)"], ["mediaCaptions", "Подписи изображений / описания видео (ID медиа=текст)"], ["releaseNotes","Примечания к релизам (версия=текст)"]] as const).map(([key,label]) =>
            <label className="field" key={key}>{label}<Textarea defaultValue={Object.entries(field.localized?.[key] ?? {}).map(([k,v]) => k+"="+v).join("\n")} onChange={event => setValue(`translations.${index}.localized.${key}`,specifications(event.target.value))} /></label>
          )}
          </div>{id && <Link className="site-button secondary" href={`/studio/projects/${id}/preview?locale=${field.locale}`}>Предпросмотр сохранённого перевода</Link>}
        </div>)}
      </fieldset>
      <fieldset hidden={tab!==4}><legend>Ссылки</legend>
        {links.fields.map((field,index)=><div className="admin-grid admin-editor-row" key={field.id}>
          <label className="field">Тип<select {...register(`links.${index}.kind`)}>{linkKinds.map(kind=><option key={kind}>{kind}</option>)}</select></label>
          <label className="field">Подпись<Input {...register(`links.${index}.label`)} /></label>
          <label className="field">URL<Input type="url" {...register(`links.${index}.url`)} required /></label>
          <Button type="button" variant="outline" onClick={()=>links.remove(index)}>Убрать ссылку</Button>
        </div>)}
        <Button type="button" variant="outline" onClick={()=>links.append({kind:"website",label:"",url:""})}>Добавить ссылку</Button>
      </fieldset>
      {tab===3&&(id?<Link className="site-button secondary" href={"/studio/releases?project="+id}>Создать релиз проекта</Link>:<p>Сначала сохраните проект.</p>)}
      <div hidden={tab!==2}><ProjectGallery assets={assets} items={media} change={items => setValue("media",items,{shouldDirty:true})}
        removed={removed} setRemoved={setRemoved} uploading={uploading} setUploading={setUploading} saving={formState.isSubmitting} /></div>
      <span role="status">{stamp||(dirty?"Есть несохранённые изменения":"")}</span>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={formState.isSubmitting || uploading}>{formState.isSubmitting ? "Сохранение…" : "Сохранить"}</Button>
    </form>
    {id && expected && <div className="actions"><Link className="site-button secondary" href={`/studio/projects/${id}/preview`}>Предпросмотр</Link>
      <Dialog><DialogTrigger render={<Button variant="destructive" />}>Удалить</DialogTrigger><DialogContent>
        <DialogTitle>Удалить проект?</DialogTitle><DialogDescription>Проект, переводы и связанные релизы будут удалены.</DialogDescription>
        <form action={deleteProject.bind(null,id,expected)}><input type="hidden" name="confirmation" value="delete"/><Button type="submit" disabled={uploading || formState.isSubmitting} variant="destructive">Подтвердить удаление</Button></form>
      </DialogContent></Dialog>
    </div>}
  </>;
}

"use client";

import Link from "next/link";
import { useState } from "react";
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

export function ProjectEditor({initial, categories, assets, id, expected}: {initial:ProjectInput; categories:Choice[]; assets:Choice[]; id?:string; expected?:string}) {
  const {register,control,handleSubmit,formState,setValue} = useForm<ProjectInput>({defaultValues:initial,resolver:zodResolver(projectInput)});
  const translations = useFieldArray({control,name:"translations"});
  const links = useFieldArray({control,name:"links"});
  const media = useFieldArray({control,name:"media"});
  const [error,setError] = useState("");
  const [activeLocale,setActiveLocale] = useState<(typeof locales)[number]>(initial.translations[0]?.locale ?? "ro");
  const translationValues = useWatch({control,name:"translations"});
  return <>
    <form className="admin-form" onSubmit={handleSubmit(async values => {
      setError("");
      const result = await saveProject(values,id,expected);
      if (result?.error) setError(result.error);
    }, errors => setError("Проверьте поля: " + Object.keys(errors).join(", ")))}>
      <div className="admin-grid">
        <label className="field">Адрес<Input {...register("slug")} required /></label>
        <label className="field">Тип<select {...register("project_type")}>{types.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="field">Статус разработки<select {...register("lifecycle")}>{lifecycles.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="field">Публикация<select {...register("publication_status")}><option value="draft">Черновик</option><option value="published">Опубликован</option></select></label>
        <label className="field">Год<Input type="number" {...register("year",{setValueAs:optionalYear})} min={1900} max={2200} /></label>
        <label className="field">Порядок<Input type="number" {...register("position",{valueAsNumber:true})} min={0} required /></label>
        <label className="field">Открытый код<select defaultValue={String(initial.open_source)} onChange={event => setValue("open_source",event.target.value === "null" ? null : event.target.value === "true")}><option value="null">Не указано</option><option value="true">Да</option><option value="false">Нет</option></select></label>
        <label className="inline-check"><input type="checkbox" {...register("featured")} /> Избранный</label>
      </div>
      <fieldset><legend>Категории</legend><div className="actions">{categories.map(category=><label className="inline-check" key={category.id}><input {...register("categories")} type="checkbox" value={category.id} />{category.name}</label>)}</div></fieldset>
      <label className="field">Технологии, по одной на строку<Textarea defaultValue={initial.technologies.join("\n")} onChange={event => setValue("technologies",textLines(event.target.value))} /></label>
      <fieldset><legend>Переводы</legend>
        <div className="actions" aria-label="Язык перевода">
          {locales.map(locale => {
            const translation = translationValues.find(item => item.locale === locale);
            return <Button key={locale} type="button" variant="outline" aria-pressed={activeLocale === locale} onClick={() => {
              setActiveLocale(locale);
              if (!translation) translations.append({locale,title:"",summary:"",description:"",features:[],specifications:{}});
            }}>{locale.toUpperCase()} · {translation && completeTranslation(translation) ? "Готов" : "Не заполнен"}</Button>;
          })}
        </div>
        {translations.fields.map((field,index)=><div className="admin-editor-row" key={field.id} hidden={field.locale !== activeLocale}>
          <label className="field">Заголовок<Input {...register(`translations.${index}.title`)} /></label>
          <label className="field">Краткое описание<Textarea {...register(`translations.${index}.summary`)} /></label>
          <label className="field">Подробное описание<Textarea rows={6} {...register(`translations.${index}.description`)} /></label>
          <label className="field">Возможности, по одной на строку<Textarea defaultValue={field.features.join("\n")} onChange={event => setValue(`translations.${index}.features`,textLines(event.target.value))} /></label>
          <label className="field">Характеристики, по одной на строку (название=значение)<Textarea defaultValue={Object.entries(field.specifications).map(([key,value])=>key+"="+value).join("\n")} onChange={event => setValue(`translations.${index}.specifications`,specifications(event.target.value))} /></label>
          <label className="field">SEO-заголовок<Input {...register(`translations.${index}.localized.seoTitle`)} /></label>
          <label className="field">SEO-описание<Textarea {...register(`translations.${index}.localized.seoDescription`)} /></label>
          <label className="field">Теги, по одному на строку<Textarea defaultValue={field.localized?.tags?.join("\n")} onChange={event => setValue(`translations.${index}.localized.tags`,textLines(event.target.value))} /></label>
          {([[ "linkLabels", "Подписи ссылок (тип=подпись)" ], ["mediaAlt", "Alt / заголовки видео (ID медиа=текст)"], ["mediaCaptions", "Подписи изображений / описания видео (ID медиа=текст)"], ["releaseNotes","Примечания к релизам (версия=текст)"]] as const).map(([key,label]) =>
            <label className="field" key={key}>{label}<Textarea defaultValue={Object.entries(field.localized?.[key] ?? {}).map(([k,v]) => k+"="+v).join("\n")} onChange={event => setValue(`translations.${index}.localized.${key}`,specifications(event.target.value))} /></label>
          )}
          {id && <Link className="site-button secondary" href={`/studio/projects/${id}/preview?locale=${field.locale}`}>Предпросмотр сохранённого перевода</Link>}
        </div>)}
      </fieldset>
      <fieldset><legend>Ссылки</legend>
        {links.fields.map((field,index)=><div className="admin-grid admin-editor-row" key={field.id}>
          <label className="field">Тип<select {...register(`links.${index}.kind`)}>{linkKinds.map(kind=><option key={kind}>{kind}</option>)}</select></label>
          <label className="field">Подпись<Input {...register(`links.${index}.label`)} /></label>
          <label className="field">URL<Input type="url" {...register(`links.${index}.url`)} required /></label>
          <Button type="button" variant="outline" onClick={()=>links.remove(index)}>Убрать ссылку</Button>
        </div>)}
        <Button type="button" variant="outline" onClick={()=>links.append({kind:"website",label:"",url:""})}>Добавить ссылку</Button>
      </fieldset>
      <fieldset><legend>Галерея</legend>
        <p>Для публикации нового проекта нужны 3-10 изображений и 1-3 видео.</p>
        {media.fields.map((field,index)=><div className="admin-grid admin-editor-row" key={field.id}>
          <label className="field">Файл<select {...register(`media.${index}.id`)} required><option value="">Выберите файл</option>{assets.map(asset=><option value={asset.id} key={asset.id}>{asset.name}</option>)}</select></label>
          <label className="inline-check"><input type="checkbox" {...register(`media.${index}.cover`)} />Обложка</label>
          <div className="actions"><Button type="button" variant="outline" disabled={index === 0} onClick={()=>media.move(index,index-1)}>Выше</Button><Button type="button" variant="outline" disabled={index === media.fields.length-1} onClick={()=>media.move(index,index+1)}>Ниже</Button><Button type="button" variant="outline" onClick={()=>media.remove(index)}>Убрать</Button></div>
        </div>)}
        <div className="actions"><Button type="button" variant="outline" disabled={!assets.length || media.fields.length >= 13} onClick={()=>media.append({id:"",cover:false})}>Добавить файл</Button><Link className="site-button secondary" href="/studio/media">Медиатека</Link></div>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={formState.isSubmitting}>{formState.isSubmitting ? "Сохранение…" : "Сохранить"}</Button>
    </form>
    {id && expected && <div className="actions"><Link className="site-button secondary" href={`/studio/projects/${id}/preview`}>Предпросмотр</Link>
      <Dialog><DialogTrigger render={<Button variant="destructive" />}>Удалить</DialogTrigger><DialogContent>
        <DialogTitle>Удалить проект?</DialogTitle><DialogDescription>Проект, переводы и связанные релизы будут удалены.</DialogDescription>
        <form action={deleteProject.bind(null,id,expected)}><input type="hidden" name="confirmation" value="delete"/><Button type="submit" variant="destructive">Подтвердить удаление</Button></form>
      </DialogContent></Dialog>
    </div>}
  </>;
}

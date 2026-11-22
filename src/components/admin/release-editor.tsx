"use client";

import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveRelease, deleteRelease } from "@/app/admin/release-actions";
import type { ReleaseInput } from "@/lib/admin-schema";

type Choice={id:string;name:string};
export function ReleaseEditor({initial,id,projects,installers}: {initial:ReleaseInput;id?:string;projects:Choice[];installers:Choice[]}) {
  const {register,control,handleSubmit,formState}=useForm<ReleaseInput>({defaultValues:initial});
  const assets=useFieldArray({control,name:"assets"});
  const choices=useWatch({control,name:"assets"});
  const [error,setError]=useState("");
  return <>
    <form className="admin-form" onSubmit={handleSubmit(async form=>{
      setError("");
      const normalized={...form,notes_locale:form.notes_locale || null,assets:form.assets.map(asset=>({
        ...asset,asset_id:asset.asset_id || null,url:asset.asset_id ? null : asset.url || null,
        external_verified:asset.asset_id ? false : asset.external_verified, bytes:asset.asset_id ? null : asset.bytes, sha256:asset.asset_id ? null : asset.sha256,
      }))};
      const result=await saveRelease(normalized,id);
      if(result?.error) setError(result.error);
    })}>
      <div className="admin-grid">
        <label className="field">Проект<select required {...register("project_id")}><option value="">Выберите проект</option>{projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
        <label className="field">Версия<Input required {...register("version")} /></label>
        <label className="field">Канал<select {...register("channel")}><option value="stable">Stable</option><option value="beta">Beta</option></select></label>
        <label className="field">Публикация релиза<select {...register("publication_status")}><option value="draft">Черновик</option><option value="published">Опубликован</option></select></label>
        <label className="field">Дата<Input type="date" required {...register("released_on")} /></label>
      </div>
      <label className="field">Язык исходного changelog<select {...register("notes_locale")}><option value="">Не указан</option><option value="ro">RO</option><option value="en">EN</option><option value="ru">RU</option></select></label>
      <label className="field">История изменений<Textarea {...register("notes")} rows={5} /></label>
      <fieldset><legend>Установщики</legend>
        {assets.fields.map((field,index)=><div key={field.id} className="admin-editor-row admin-grid">
          <label className="field">ОС<select {...register(`assets.${index}.os`)}>{["windows","linux","macos","android"].map(os=><option key={os}>{os}</option>)}</select></label>
          <label className="field">Архитектура<Input required {...register(`assets.${index}.architecture`)} /></label>
          <label className="field">Формат<Input required {...register(`assets.${index}.format`)} /></label>
          <label className="field">Источник<select {...register(`assets.${index}.asset_id`)}><option value="">GitHub Releases или ссылка на object storage</option>{installers.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label>
          {!choices[index]?.asset_id && <>
            <label className="field">URL<Input type="url" required {...register(`assets.${index}.url`)} /></label>
            <label className="field">Размер в байтах<Input type="number" min={1} required {...register(`assets.${index}.bytes`,{valueAsNumber:true})} /></label>
            <label className="field">SHA-256<Input required pattern="[0-9a-f]{64}" {...register(`assets.${index}.sha256`)} /></label>
            <label className="inline-check"><input type="checkbox" {...register(`assets.${index}.external_verified`)} /> Ссылка и данные файла проверены владельцем</label>
          </>}
          <label className="field">Сведения о цифровой подписи<Input maxLength={300} {...register(`assets.${index}.signature_info`)} /></label>
          <label className="field">Видимость файла<select {...register(`assets.${index}.publication_status`)}><option value="draft">Черновик</option><option value="published">Опубликован</option></select></label>
          <label className="inline-check"><input type="checkbox" {...register(`assets.${index}.portable`)} /> Portable</label>
          <Button type="button" variant="outline" onClick={()=>assets.remove(index)}>Убрать установщик</Button>
        </div>)}
        <Button type="button" variant="outline" onClick={()=>assets.append({os:"windows",architecture:"",format:"",asset_id:null,url:null,external_verified:false,publication_status:"draft",portable:false,signature_info:null,bytes:null,sha256:null})}>Добавить установщик</Button>
      </fieldset>
      {error && <p role="alert" className="form-error">{error}</p>}
      <Button type="submit" disabled={formState.isSubmitting}>Сохранить релиз</Button>
    </form>
    {id && <details><summary>Удалить релиз</summary><form action={deleteRelease.bind(null,id)}><input type="hidden" name="confirm" value="delete" /><Button type="submit" variant="destructive">Подтвердить удаление</Button></form></details>}
  </>;
}

"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { ArrowDown, ArrowUp, ImagePlus, Undo2 } from "lucide-react";
import { discardMediaUpload } from "@/app/admin/media-actions";
import { uploadLimit, uploadType } from "@/lib/media-upload";
import { transferMedia } from "@/lib/media-transfer";
import type { ProjectInput } from "@/lib/admin-schema";
import { Button } from "@/components/ui/button";

type Items = ProjectInput["media"];
export type GalleryAsset = { id: string; name: string; kind: "image" | "video"; src?: string };

function Preview({asset}: {asset: GalleryAsset}) {
  const [failed, setFailed] = useState(false);
  const [large, setLarge] = useState(false);
  if (!asset.src || failed) return <p>Предпросмотр недоступен</p>;
  return asset.kind === "video"
    ? <video controls playsInline preload="metadata" src={asset.src} aria-label={asset.name}
        className="w-full max-h-[60vh] rounded-lg bg-black" onError={() => setFailed(true)} />
    : <button type="button" className="relative block w-full overflow-hidden rounded-lg bg-black/5"
        style={{height: large ? "60vh" : "13rem", cursor: large ? "zoom-out" : "zoom-in"}}
        aria-label={large ? "Свернуть фото" : "Увеличить фото"} aria-expanded={large} onClick={() => setLarge(!large)}>
        <Image unoptimized fill className="object-contain" src={asset.src} alt={asset.name} onError={() => setFailed(true)} />
      </button>;
}

export function ProjectGallery({assets, items, change, removed, setRemoved, uploading, setUploading, saving}: {
  assets: GalleryAsset[];
  items: Items;
  change: (items: Items) => void;
  removed: GalleryAsset[];
  setRemoved: (assets: GalleryAsset[]) => void;
  uploading: boolean;
  setUploading: (active: boolean) => void;
  saving: boolean;
}) {
  const localUrls = useRef(new Set<string>());
  const active = useRef<AbortController | null>(null);
  const [current, setCurrent] = useState<{file: File; asset: GalleryAsset}>();
  const [bytes, setBytes] = useState(0);
  const [status, setStatus] = useState("");
  const [finalizing, setFinalizing] = useState(false);
  const [picker, setPicker] = useState("");
  const [notice, setNotice] = useState("");
  const [recent, setRecent] = useState<GalleryAsset[]>([]);
  const available = new Map([...recent, ...assets].map(a => [a.id,a]));
  const attached = new Set(items.map(item => item.id));
  const count = (kind: GalleryAsset["kind"]) => items.filter(item => available.get(item.id)?.kind === kind).length;
  const images = count("image"), videos = count("video");
  const full = (a: GalleryAsset) => a.kind === "image" ? images >= 10 : videos >= 3;
  const locked = uploading || saving;
  useEffect(() => {
    const urls = localUrls.current;
    return () => {
      active.current?.abort();
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function attach(asset: GalleryAsset) {
    if (attached.has(asset.id) || full(asset) || items.length >= 13) return;
    change([...items,{id:asset.id,cover:asset.kind === "image" && !items.some(i => i.cover)}]);
    setRemoved(removed.filter(a => a.id !== asset.id));
    setPicker("");
    setNotice("");
  }

  async function upload(files: File[]) {
    if (locked || active.current) return;
    const next = [...items];
    const added: GalleryAsset[] = [];
    const controller = new AbortController();
    active.current = controller;
    setUploading(true);
    setPicker("");
    setNotice("");
    let outcome = "";
    let preview = "";
    try {
      for (const [index,file] of files.entries()) {
        if (controller.signal.aborted) break;
        const kind = uploadType(file.name)?.kind;
        if (kind !== "image" && kind !== "video") continue;
        const transfer = {id:crypto.randomUUID(),completed:new Set<number>()};
        if (preview) URL.revokeObjectURL(preview);
        preview = URL.createObjectURL(file);
        setCurrent({file,asset:{id:transfer.id, name:file.name, src:preview, kind}});
        setFinalizing(false);
        setBytes(0);
        setStatus("Подготовка…");
        let id: string;
        try {
          id = await transferMedia(file, transfer, controller, {
            setStatus: message => setStatus(`${index+1}/${files.length} · ${message}`),
            setTransfer: progress => setBytes(progress.bytes),
            onFinalizing: () => setFinalizing(true),
          });
        } catch {
          const cancel = await discardMediaUpload(transfer.id).catch(() => null);
          outcome = controller.signal.aborted ? "Загрузка остановлена." : "Не удалось загрузить файл «" + file.name + "». Выберите его снова.";
          if (!cancel?.success) outcome += " Отмена не подтверждена.";
          break;
        }
        if (controller.signal.aborted) break;
        if (!next.some(item => item.id === id)) {
          next.push({id,cover:kind === "image" && !next.some(item => item.cover)});
          if (!available.has(id)) {
            localUrls.current.add(preview);
            added.push({id,kind,name:file.name,src:preview});
            preview = "";
          } else {
            added.push(available.get(id)!);
          }
        }
      }
    } finally {
      if (added.length) {
        setRecent(previous => [...previous, ...added.filter(a => !available.has(a.id))]);
        setRemoved(removed.filter(a => !next.some(item => item.id === a.id)));
        change(next);
      }
      setNotice([outcome, added.length ? `Добавлено: ${added.length}. Сохраните проект.` : !outcome ? "Эти файлы уже в галерее." : ""].join(" "));
      if (preview) URL.revokeObjectURL(preview);
      setCurrent(undefined);
      setUploading(false);
      active.current = null;
    }
  }

  const {getRootProps,getInputProps,isDragActive} = useDropzone({
    disabled: locked || items.length >= 13,
    accept: {"image/*":[".jpg",".jpeg",".png",".avif",".webp",".svg"],"video/*":[".mp4",".webm"]},
    minSize:1, maxSize: uploadLimit,
    onDrop(files,rejected) {
      const kinds = files.map(f => uploadType(f.name)?.kind);
      if (rejected.length || kinds.some(kind => kind !== "image" && kind !== "video")) {
        setNotice("Выберите только фото или видео поддерживаемых форматов до 200 МиБ каждое.");
      } else if (images + kinds.filter(k => k === "image").length > 10 || videos + kinds.filter(k => k === "video").length > 3 || items.length + files.length > 13) {
        setNotice("В галерее может быть до 10 фотографий и 3 видео.");
      } else if (files.length) void upload(files);
    },
  });
  const choices = [...available.values()].filter(a => !attached.has(a.id) && !removed.some(r => r.id === a.id));
  return <fieldset className="grid gap-4">
    <legend>Галерея</legend>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong>Фото {images}/10 · Видео {videos}/3</strong>
      <span className="text-sm">Для публикации нового проекта нужны минимум 3 фото и 1 видео.</span>
    </div>
    <div {...getRootProps({className:"dropzone grid place-items-center gap-1 text-center", "aria-label":"Загрузить фото и видео"})}>
      <input {...getInputProps()} />
      <ImagePlus aria-hidden size={24} />
      <strong>{isDragActive ? "Отпустите файлы" : items.length >= 13 ? "Галерея заполнена" : "Выберите или перетащите фото и видео"}</strong>
      <span className="text-sm">JPG, PNG, WebP, AVIF, SVG, MP4 и WebM · до 200 МиБ на файл</span>
    </div>
    {current && <div className="admin-editor-row">
      <Preview key={current.asset.id} asset={current.asset} />
      <span className="break-all" role="status">{current.file.name} · {status}</span>
      <progress aria-label="Загрузка файла" className="w-full" value={bytes} max={current.file.size}/>
      <Button type="button" variant="outline" disabled={finalizing} onClick={() => active.current?.abort()}>Отменить загрузку</Button>
    </div>}
    {notice && <span role="status">{notice}</span>}
    {items.map((item,index) => {
      const asset = available.get(item.id);
      function move(to:number) {
        const reordered = [...items];
        reordered.splice(to,0,...reordered.splice(index,1));
        change(reordered);
      }
      return <div className="admin-editor-row min-w-0" key={item.id}>
        {asset ? <Preview key={asset.src} asset={asset}/> : <span>Файл недоступен</span>}
        <strong className="break-all">{index+1}. {asset?.name || "Файл"}</strong>
        <div className="actions items-center">
          {asset?.kind === "image" && <label className="inline-check"><input type="checkbox" checked={item.cover} disabled={locked}
            onChange={e => change(items.map(i => ({...i,cover:i.id === item.id && e.target.checked})))}/>Обложка</label>}
          <Button type="button" variant="outline" size="sm" disabled={locked || index === 0} onClick={() => move(index-1)}><ArrowUp/>Выше</Button>
          <Button type="button" variant="outline" size="sm" disabled={locked || index === items.length-1} onClick={() => move(index+1)}><ArrowDown/>Ниже</Button>
          <Button type="button" variant="outline" size="sm" disabled={locked} onClick={() => change(items.filter(i => i.id !== item.id))}>Убрать из проекта</Button>
          {asset && <Button type="button" variant="destructive" size="sm" disabled={locked || removed.length >= 13} onClick={() => {
            if (!window.confirm("Удалить «"+asset.name+"» из медиатеки после сохранения проекта? Общие файлы останутся в хранилище.")) return;
            setRemoved([...removed,asset]);
            change(items.filter(i => i.id !== item.id));
          }}>Удалить файл</Button>}
        </div>
      </div>;
    })}
    {removed.length >= 13 && <span>Сохраните проект, чтобы удалить следующую группу файлов.</span>}
    {removed.map(a => <div key={a.id} className="actions items-center">
      <span className="break-all">К удалению при сохранении · {a.name}</span>
      <Button type="button" variant="outline" disabled={locked} onClick={() => {
        if (full(a) || items.length >= 13) setRemoved(removed.filter(i => i.id !== a.id));
        else attach(a);
      }}><Undo2/>Отменить удаление</Button>
    </div>)}
    {choices.length > 0 && <div className="flex flex-wrap items-end gap-2">
      <label className="field min-w-0 flex-1">Из медиатеки
        <select value={picker} disabled={locked} onChange={e => setPicker(e.target.value)}>
          <option value="">Выберите файл</option>
          {choices.map(a => <option value={a.id} key={a.id} disabled={full(a)}>{a.kind === "image" ? "Фото" : "Видео"} · {a.name}</option>)}
        </select>
      </label>
      <Button type="button" variant="outline" disabled={locked || !picker || !choices.some(a => a.id === picker && !full(a))}
        onClick={() => {const a = available.get(picker); if (a) attach(a);}}>Добавить файл</Button>
    </div>}
  </fieldset>;
}

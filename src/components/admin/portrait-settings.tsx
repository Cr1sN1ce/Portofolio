"use client";

import Image from "next/image";
import { useState } from "react";
import { savePortrait } from "@/app/admin/content-actions";
import { unoptimizedAsset } from "@/lib/urls";
import { MediaUpload } from "./media-upload";
import { Button } from "@/components/ui/button";

type PortraitAsset = { id: string; src: string; label: string };

export function PortraitSettings({ currentId, assets }: { currentId: string; assets: PortraitAsset[] }) {
  const [selectedId, setSelectedId] = useState(currentId);
  const selected = assets.find(asset => asset.id === selectedId);
  const src = selected?.src ?? "/brand/portrait.jpg";

  return <>
    <form className="admin-form" action={savePortrait}>
      <Image src={src} alt="Предпросмотр фотографии профиля" width={144} height={180}
        className="h-45 w-36 rounded-lg object-cover" unoptimized={unoptimizedAsset(src)} />
      <label className="field">Фотография из медиатеки
        <select name="portrait_asset_id" value={selected?.id ?? ""} onChange={event => setSelectedId(event.target.value)}>
          <option value="">Оригинальная фотография</option>
          {assets.map(asset => <option key={asset.id} value={asset.id}>{asset.label}</option>)}
        </select>
      </label>
      <Button type="submit" disabled={selectedId === currentId || (!!selectedId && !selected)}>Сохранить портрет</Button>
    </form>
    <details>
      <summary>Загрузить новую фотографию</summary>
      <MediaUpload kind="image" onUploaded={setSelectedId} />
    </details>
  </>;
}

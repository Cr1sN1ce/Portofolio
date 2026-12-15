"use client";
import { useTranslations } from "next-intl";

import Image from "next/image";
import { useState } from "react";
import { savePortrait } from "@/app/admin/content-actions";
import { unoptimizedAsset } from "@/lib/urls";
import { MediaUpload } from "./media-upload";
import { Button } from "@/components/ui/button";

type PortraitAsset = { id: string; src: string; label: string };

export function PortraitSettings({ currentId, assets }: { currentId: string; assets: PortraitAsset[] }) {
  const tr = useTranslations("forms");

  const [selectedId, setSelectedId] = useState(currentId);
  const selected = assets.find((asset) => asset.id === selectedId);
  const src = selected?.src ?? "/brand/portrait.jpg";

  return (
    <>
      <form className="admin-form" action={savePortrait}>
        <Image
          src={src}
          alt={tr("m246")}
          width={144}
          height={180}
          className="h-45 w-36 rounded-lg object-cover"
          unoptimized={unoptimizedAsset(src)}
        />
        <label className="field">
          {tr("m247")}
          <select
            name="portrait_asset_id"
            value={selected?.id ?? ""}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            <option value="">{tr("m248")}</option>
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={selectedId === currentId || (!!selectedId && !selected)}>
          {tr("m249")}
        </Button>
      </form>
      <details>
        <summary>{tr("m250")}</summary>
        <MediaUpload kind="image" onUploaded={setSelectedId} />
      </details>
    </>
  );
}

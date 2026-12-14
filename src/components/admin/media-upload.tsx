"use client";

import { useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import { discardMediaUpload } from "@/app/admin/media-actions";
import { uploadLimit, uploadType } from "@/lib/media-upload";
import { transferMedia, type Transfer } from "@/lib/media-transfer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type MediaKind = NonNullable<ReturnType<typeof uploadType>>["kind"];
const maxSize = uploadLimit / 1024 ** 2;
const mib = (bytes: number) => (bytes / 1024 ** 2).toFixed(2);

export function MediaUpload({kind, replacement, cvOnly, onUploaded}: {kind?: MediaKind; replacement?: string; cvOnly?: boolean; onUploaded?: (id: string) => void}) {
  const [file, setFile] = useState<File>();
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [transfer, setTransfer] = useState({bytes: 0, speed: 0});
  const [locked, setLocked] = useState(false);
  const operation = useRef<Transfer>(null);
  const active = useRef<AbortController>(null);
  const [cancelRequested, setCancelRequested] = useState(false);
  const router = useRouter();

  const reset = () => {
    operation.current = null;
    setCancelRequested(false);
    setLocked(false);
    setFile(undefined);
    setTransfer({bytes: 0, speed: 0});
  };

  const cancel = async () => {
    setCancelRequested(true);
    if (!operation.current) { reset(); return; }
    const result = await discardMediaUpload(operation.current.id).catch(() => ({error: "Отмена не подтверждена."}));
    if (!result.error) reset();
    setStatus(result.error ?? "Загрузка отменена.");
  };

  const {getRootProps, getInputProps, isDragActive} = useDropzone({
    multiple: false, minSize: 1, maxSize: uploadLimit, disabled: pending || locked,
    validator: next => {
      const type = uploadType(next.name);
      return type && (!kind || type.kind === kind) && (!cvOnly || ["pdf", "docx"].includes(type.extension))
        ? null : {code: "file-extension", message: "Расширение не поддерживается."};
    },
    onDropAccepted: ([next]) => { setFile(next); setStatus(""); },
    onDropRejected: () => { setFile(undefined); setStatus(`Выберите один файл поддерживаемого формата до ${maxSize} МБ.`); },
  });

  return <form className="admin-form" onSubmit={async event => {
    event.preventDefault();
    if (!file || active.current || cancelRequested) return;
    const form = new FormData(event.currentTarget);
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setLocked(true);
    const current = operation.current ??= {id: crypto.randomUUID(), completed: new Set()};
    try {
      setStatus("Подготовка загрузки…");
      const assetId = await transferMedia(file, current, controller, {
        alt: String(form.get("alt") ?? ""), poster: String(form.get("poster") ?? ""), replacement,
        setStatus, setTransfer, onFinalizing: () => setFinalizing(true),
      });
      reset();
      onUploaded?.(assetId);
      setStatus(replacement ? "Файл заменён." : kind === "image" && onUploaded
        ? "Фотография загружена. Проверьте превью и сохраните портрет." : "Файл доступен в медиатеке.");
      router.refresh();
    } catch (error) {
      if (controller.signal.aborted) await cancel();
      else setStatus(error instanceof Error && !error.message.startsWith("R2") ? error.message : "Загрузка прервана. Повторите попытку.");
    } finally {
      active.current = null;
      setFinalizing(false);
      setPending(false);
    }
  }}>
    <div {...getRootProps({className: "dropzone", "aria-label": "Выбрать файл"})}>
      <input {...getInputProps()} />
      {file ? `${file.name} · ${mib(file.size)} МБ` : isDragActive ? "Отпустите файл" : `Выберите файл до ${maxSize} МБ`}
    </div>
    {!replacement && <label className="field">Альтернативный текст<Input name="alt" maxLength={200} readOnly={locked} /></label>}
    {!kind && !replacement && <label className="field">URL постера для видео<Input type="url" name="poster" readOnly={locked} /></label>}
    {file && locked && <div>
      <progress aria-label="Передано байтов" value={transfer.bytes} max={file.size} />
      <span> {Math.floor(100 * transfer.bytes / file.size)}% · {mib(transfer.speed)} МБ/с
        {transfer.speed > 0 && ` · осталось ${Math.ceil((file.size - transfer.bytes) / transfer.speed)} с`}
      </span>
    </div>}
    <div className="actions">
      <Button type="submit" disabled={!file || pending || cancelRequested}>{locked ? "Повторить" : replacement ? "Заменить" : "Загрузить в R2"}</Button>
      {locked && !finalizing && <Button type="button" variant="outline" onClick={async () => {
        if (active.current) { active.current.abort(); return; }
        const controller = new AbortController();
        active.current = controller;
        setPending(true);
        try { await cancel(); }
        finally { active.current = null; setPending(false); }
      }}>Отменить загрузку</Button>}
    </div>
    {status && <p role="status">{status}</p>}
  </form>;
}

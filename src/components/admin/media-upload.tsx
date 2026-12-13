"use client";

import { useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import { discardMediaUpload, finalizeMediaUpload, prepareMediaUpload, signMediaPart } from "@/app/admin/media-actions";
import { uploadLimit, uploadType } from "@/lib/media-upload";
import { fingerprint, uploadParts } from "@/lib/r2-upload-browser";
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
  const operation = useRef<{id: string; fingerprint?: Awaited<ReturnType<typeof fingerprint>>; completed: Set<number>}>(null);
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
      current.fingerprint ??= await fingerprint(file, controller.signal);
      const result = await prepareMediaUpload({
        id: current.id, name: file.name, bytes: file.size, digest: current.fingerprint.digest, replacement,
        alt: form.get("alt") ?? "", poster: form.get("poster") ?? "",
      });
      controller.signal.throwIfAborted();
      if ("error" in result) throw new Error(result.error);
      let assetId = result.assetId;
      if (!assetId) {
        if (!result.uploadId) throw new Error("Не удалось подготовить загрузку.");
        setStatus("Передача в Cloudflare R2…");
        const started = performance.now();
        let initial: number | undefined;
        await uploadParts(file, current.fingerprint.checksums, current.completed, controller.signal, async (part, checksum) => {
          const signed = await signMediaPart(current.id, part, checksum);
          if (!signed.url) throw new Error(signed.error);
          return signed.url;
        }, bytes => {
          initial ??= bytes;
          const seconds = Math.max(0.1, (performance.now() - started) / 1000);
          setTransfer({bytes, speed: Math.max(0, bytes - initial) / seconds});
        });
        controller.signal.throwIfAborted();
        setFinalizing(true);
        setStatus("Проверка файла…");
        const completed = await finalizeMediaUpload(current.id);
        if (!completed.assetId) throw new Error(completed.error);
        assetId = completed.assetId;
      }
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

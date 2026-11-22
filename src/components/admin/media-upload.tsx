"use client";

import { useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import { discardMediaUpload, finalizeMediaUpload, prepareMediaUpload } from "@/app/admin/media-actions";
import { uploadLimit, documentLimit, uploadType } from "@/lib/media-upload";
import { terminateTusUpload, tusUpload, type UploadTicket } from "@/lib/tus-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function MediaUpload({kind, onUploaded}: {kind?: "image" | "document" | "installer"; onUploaded?: (id: string) => void}) {
  const imagesOnly = kind === "image";
  const documentsOnly = kind === "document";
  const [file, setFile] = useState<File>();
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [locked, setLocked] = useState(false);
  const ticket = useRef<UploadTicket>(undefined);
  const location = useRef<string>(undefined);
  const transmitted = useRef(false);
  const active = useRef<AbortController>(null);
  const router = useRouter();
  const reset = () => {
    ticket.current = undefined;
    location.current = undefined;
    transmitted.current = false;
    setFile(undefined);
    setProgress(0);
    setLocked(false);
  };
  const {getRootProps, getInputProps, isDragActive} = useDropzone({
    multiple: false, minSize: 1, maxSize: documentsOnly ? documentLimit : uploadLimit, disabled: pending || locked,
    accept: documentsOnly ? {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    } : imagesOnly ? {
      "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"],
      "image/webp": [".webp"], "image/avif": [".avif"],
    } : undefined,
    validator: next => {
      const type = uploadType(next.name);
      return type && (!kind || type.kind === kind)
        ? null : { code: "file-extension", message: "Расширение не поддерживается." };
    },
    onDropAccepted: ([next]) => { setFile(next); setStatus(""); },
    onDropRejected: () => { setFile(undefined); setStatus(documentsOnly ? "Выберите PDF или DOCX размером до 15 МБ." : imagesOnly ? "Выберите одно изображение JPEG, PNG, WebP или AVIF до 50 МБ." : "Нужен один файл поддерживаемого формата размером до 50 МБ."); },
  });

  return <form className="admin-form" onSubmit={async event => {
    event.preventDefault();
    if (!file || pending || active.current) return;
    const form = new FormData(event.currentTarget);
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setStatus("Подготовка загрузки…");
    try {
      if (!ticket.current) {
        const result = await prepareMediaUpload({ name: file.name, bytes: file.size, alt: form.get("alt"), poster: kind ? "" : form.get("poster") });
        if (!result.ticket) { setStatus(result.error ?? "Операция не выполнена."); return; }
        ticket.current = result.ticket;
        setLocked(true);
      }
      if (!transmitted.current && !controller.signal.aborted) {
        setStatus("Передача в Storage…");
        await tusUpload(ticket.current, file, location.current, controller.signal,
          address => { location.current = address; }, setProgress);
        transmitted.current = true;
      }
      if (controller.signal.aborted) { setStatus("Загрузка на паузе."); return; }
      setStatus("Проверка файла…");
      const uploadedId = ticket.current.id;
      const result = await finalizeMediaUpload(uploadedId);
      if (!result.success) { setStatus(result.error ?? "Операция не выполнена."); return; }
      reset();
      onUploaded?.(uploadedId);
      setStatus(imagesOnly ? "Фотография загружена. Проверьте превью и сохраните портрет." : "Файл проверен и добавлен в медиатеку.");
      router.refresh();
    } catch (error) {
      setStatus(controller.signal.aborted ? "Загрузка на паузе." :
        error instanceof Error && error.message.startsWith("Передача") ? error.message : "Загрузка прервана. Повторите попытку.");
    } finally {
      active.current = null;
      setPending(false);
    }
  }}>
    <div {...getRootProps({ className: "dropzone", "aria-label": "Выбрать файл" })}><input {...getInputProps()} />{file?.name ?? (isDragActive ? "Отпустите файл" : documentsOnly ? "Выберите PDF или DOCX до 15 МБ" : imagesOnly ? "Выберите фотографию до 50 МБ" : "Выберите файл до 50 МБ")}</div>
    <label className="field">Альтернативный текст<Input name="alt" maxLength={200} disabled={pending || locked} /></label>
    {!kind && <label className="field">URL постера для видео<Input type="url" name="poster" disabled={pending || locked} /></label>}
    {file && locked && <progress aria-label="Передано байтов" value={progress} max={file.size} />}
    <div className="actions">
      <Button type="submit" disabled={!file || pending}>{locked ? "Продолжить или повторить" : "Загрузить в Storage"}</Button>
      {pending && progress < (file?.size ?? 0) && <Button type="button" variant="outline" onClick={() => active.current?.abort()}>Пауза</Button>}
      {locked && !pending && <Button type="button" variant="outline" onClick={async () => {
        if (!ticket.current) return;
        setPending(true);
        try {
          const result = await discardMediaUpload(ticket.current.id);
          if (result.success) {
            if (!transmitted.current && location.current) await terminateTusUpload(ticket.current, location.current);
            reset();
          }
          setStatus(result.error ?? "Загрузка отменена.");
        } catch {
          setStatus("Отмена не подтверждена. Повторите попытку.");
        } finally {
          setPending(false);
        }
      }}>Отменить загрузку</Button>}
    </div>
    {status && <p role="status">{status}</p>}
  </form>;
}

"use client";
import { useTranslations } from "next-intl";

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

export function MediaUpload({
  kind,
  replacement,
  cvOnly,
  onUploaded,
}: {
  kind?: MediaKind;
  replacement?: string;
  cvOnly?: boolean;
  onUploaded?: (id: string) => void;
}) {
  const tr = useTranslations("forms");

  const [file, setFile] = useState<File>();
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [transfer, setTransfer] = useState({ bytes: 0, speed: 0 });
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
    setTransfer({ bytes: 0, speed: 0 });
  };

  const cancel = async () => {
    setCancelRequested(true);
    if (!operation.current) {
      reset();
      return;
    }
    const result = await discardMediaUpload(operation.current.id).catch(() => ({ error: tr("m225") }));
    if (!result.error) reset();
    setStatus(result.error ?? tr("m226"));
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    minSize: 1,
    maxSize: uploadLimit,
    disabled: pending || locked,
    validator: (next) => {
      const type = uploadType(next.name);
      return type && (!kind || type.kind === kind) && (!cvOnly || ["pdf", "docx"].includes(type.extension))
        ? null
        : { code: "file-extension", message: tr("m227") };
    },
    onDropAccepted: ([next]) => {
      setFile(next);
      setStatus("");
    },
    onDropRejected: () => {
      setFile(undefined);
      setStatus(tr("selectValid", { size: maxSize }));
    },
  });

  return (
    <form
      className="admin-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!file || active.current || cancelRequested) return;
        const form = new FormData(event.currentTarget);
        const controller = new AbortController();
        active.current = controller;
        setPending(true);
        setLocked(true);
        const current = (operation.current ??= { id: crypto.randomUUID(), completed: new Set() });
        try {
          setStatus(tr("m228"));
          const assetId = await transferMedia(file, current, controller, {
            alt: String(form.get("alt") ?? ""),
            poster: String(form.get("poster") ?? ""),
            replacement,
            setStatus: (key) => setStatus(tr(key)),
            setTransfer,
            onFinalizing: () => setFinalizing(true),
          });
          reset();
          onUploaded?.(assetId);
          setStatus(replacement ? tr("m229") : kind === "image" && onUploaded ? tr("m230") : tr("m231"));
          router.refresh();
        } catch (error) {
          if (controller.signal.aborted) await cancel();
          else setStatus(error instanceof Error && !error.message.startsWith("R2") ? error.message : tr("m232"));
        } finally {
          active.current = null;
          setFinalizing(false);
          setPending(false);
        }
      }}
    >
      <div {...getRootProps({ className: "dropzone", "aria-label": tr("m233") })}>
        <input {...getInputProps()} />
        {file
          ? `${file.name} · ${mib(file.size)} MiB`
          : isDragActive
            ? tr("m234")
            : tr("selectFile", { size: maxSize })}
      </div>
      {!replacement && (
        <label className="field">
          {tr("m109")}
          <Input name="alt" maxLength={200} readOnly={locked} />
        </label>
      )}
      {!kind && !replacement && (
        <label className="field">
          {tr("m235")}
          <Input type="url" name="poster" readOnly={locked} />
        </label>
      )}
      {file && locked && (
        <div>
          <progress aria-label={tr("m236")} value={transfer.bytes} max={file.size} />
          <span>
            {" "}
            {Math.floor((100 * transfer.bytes) / file.size)}% · {mib(transfer.speed)} {tr("m237")}
            {transfer.speed > 0 &&
              " · " + tr("remaining", { seconds: Math.ceil((file.size - transfer.bytes) / transfer.speed) })}
          </span>
        </div>
      )}
      <div className="actions">
        <Button type="submit" disabled={!file || pending || cancelRequested}>
          {locked ? tr("m238") : replacement ? tr("m122") : tr("m239")}
        </Button>
        {locked && !finalizing && (
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              if (active.current) {
                active.current.abort();
                return;
              }
              const controller = new AbortController();
              active.current = controller;
              setPending(true);
              try {
                await cancel();
              } finally {
                active.current = null;
                setPending(false);
              }
            }}
          >
            {tr("m240")}
          </Button>
        )}
      </div>
      {status && <p role="status">{status}</p>}
    </form>
  );
}

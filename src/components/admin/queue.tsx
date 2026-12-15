"use client";
import { useTranslations } from "next-intl";
import { useState, useRef, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import { discardMediaUpload } from "@/app/admin/media-actions";
import { transferMedia, type Transfer } from "@/lib/media-transfer";
import { uploadLimit, uploadType } from "@/lib/media-upload";
import { Button } from "@/components/ui/button";
type Job = {
  file: File;
  transfer: Transfer;
  state: "queued" | "active" | "error" | "done" | "cancel" | "paused";
  status: string;
  bytes: number;
  speed: number;
  locked?: boolean;
};
export function UploadQueue({ installers = false }: { installers?: boolean }) {
  const tr = useTranslations("forms");

  const jobs = useRef<Job[]>([]),
    active = useRef<AbortController | null>(null),
    [rows, set] = useState<Job[]>([]),
    [notice, message] = useState(""),
    router = useRouter();
  const render = () => set(jobs.current.map((x) => ({ ...x })));
  useEffect(
    () => () => {
      active.current?.abort();
      jobs.current = [];
    },
    [],
  );
  async function run() {
    if (active.current) return;
    const job = jobs.current.find((x) => x.state === "queued");
    if (!job) {
      router.refresh();
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    job.state = "active";
    job.status = tr("m347");
    render();
    try {
      await transferMedia(job.file, job.transfer, controller, {
        setStatus: (s) => {
          job.status = tr(s);
          render();
        },
        setTransfer: (v) => {
          Object.assign(job, v);
          render();
        },
        onFinalizing: () => {
          job.locked = true;
          render();
        },
      });
      job.state = "done";
      job.bytes = job.file.size;
      job.status = tr("m348");
    } catch {
      job.state = "error";
      job.status = tr("m349");
      if (controller.signal.reason === "pause") {
        job.state = "paused";
        job.status = tr("m350");
      } else if (controller.signal.aborted) {
        const r = await discardMediaUpload(job.transfer.id).catch(() => null);
        if (r?.success) {
          job.state = "cancel";
          job.status = tr("m351");
        } else job.status = tr("m352");
      }
    } finally {
      job.locked = false;
      active.current = null;
      render();
      if (jobs.current.length) void run();
    }
  }
  const drop = useDropzone({
    maxSize: uploadLimit,
    minSize: 1,
    onDrop(files, bad) {
      const valid = files.filter((f) => {
        const type = uploadType(f.name);
        return type && (!installers || type.kind === "installer");
      });
      message(bad.length || valid.length !== files.length ? tr("m353") : "");
      for (const file of valid)
        jobs.current.push({
          file,
          transfer: { id: crypto.randomUUID(), completed: new Set() },
          state: "queued",
          status: tr("m354"),
          bytes: 0,
          speed: 0,
        });
      render();
      void run();
    },
  });
  const mib = (n: number) => (n / 1048576).toFixed(2);
  return (
    <div className="grid gap-3">
      <div {...drop.getRootProps({ className: "dropzone" })}>
        <input {...drop.getInputProps()} />
        <strong>
          {tr("m355")} {installers ? tr("m356") : tr("m357")}
        </strong>
        <p className="sub">{tr("m358")}</p>
      </div>
      {notice && <p role="alert">{notice}</p>}
      {!!rows.length && (
        <progress
          className="w-full"
          aria-label={tr("m359")}
          value={rows.reduce((n, j) => n + j.bytes, 0)}
          max={rows.reduce((n, j) => n + j.file.size, 0)}
        />
      )}
      {rows.map((job, i) => (
        <div className="sheet" key={job.transfer.id}>
          <b>{job.file.name}</b> · {mib(job.file.size)} {tr("m179")} {job.status}
          <progress className="block" aria-label={job.file.name} max={job.file.size} value={job.bytes} />
          {job.state === "active" && job.speed > 0 && !job.locked && (
            <span>
              {mib(job.speed)} {tr("m360")} {Math.ceil((job.file.size - job.bytes) / job.speed)} {tr("m361")}
            </span>
          )}
          {(job.state === "error" || job.state === "paused") && (
            <Button
              onClick={() => {
                jobs.current[i].state = "queued";
                render();
                void run();
              }}
            >
              {job.state === "paused" ? tr("m362") : tr("m238")}
            </Button>
          )}
          {job.state === "active" && !job.locked && (
            <Button variant="outline" onClick={() => active.current?.abort("pause")}>
              {tr("m363")}
            </Button>
          )}
          {job.state === "active" && !job.locked && (
            <Button onClick={() => active.current?.abort()}>{tr("m364")}</Button>
          )}
          {job.state === "queued" && (
            <Button
              onClick={() => {
                jobs.current[i].state = "cancel";
                jobs.current[i].status = tr("m351");
                render();
              }}
            >
              {tr("m222")}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

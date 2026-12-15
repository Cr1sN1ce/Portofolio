import { finalizeMediaUpload, prepareMediaUpload, signMediaPart } from "@/app/admin/media-actions";
import { fingerprint, uploadParts } from "./r2-upload-browser";

export type Transfer = {
  id: string;
  fingerprint?: Awaited<ReturnType<typeof fingerprint>>;
  completed: Set<number>;
};

export async function transferMedia(
  file: File,
  current: Transfer,
  controller: AbortController,
  {
    alt = "",
    poster = "",
    replacement,
    setStatus,
    setTransfer,
    onFinalizing,
  }: {
    alt?: string;
    poster?: string;
    replacement?: string;
    setStatus: (message: "transferring" | "verifying") => void;
    setTransfer: (value: { bytes: number; speed: number }) => void;
    onFinalizing: () => void;
  },
) {
  current.fingerprint ??= await fingerprint(file, controller.signal);
  const result = await prepareMediaUpload({
    id: current.id,
    name: file.name,
    bytes: file.size,
    digest: current.fingerprint.digest,
    replacement,
    alt,
    poster,
  });
  controller.signal.throwIfAborted();
  if ("error" in result) throw new Error(result.error);
  let assetId = result.assetId;
  if (!assetId) {
    if (!result.uploadId) throw new Error("Не удалось подготовить загрузку.");
    setStatus("transferring");
    const started = performance.now();
    let initial: number | undefined;
    await uploadParts(
      file,
      current.fingerprint.checksums,
      current.completed,
      controller.signal,
      async (part, checksum) => {
        const signed = await signMediaPart(current.id, part, checksum);
        if (!signed.url) throw new Error(signed.error);
        return signed.url;
      },
      (bytes) => {
        initial ??= bytes;
        const seconds = Math.max(0.1, (performance.now() - started) / 1000);
        setTransfer({ bytes, speed: Math.max(0, bytes - initial) / seconds });
      },
    );
    controller.signal.throwIfAborted();
    onFinalizing();
    setStatus("verifying");
    const completed = await finalizeMediaUpload(current.id);
    if (!completed.assetId) throw new Error(completed.error);
    assetId = completed.assetId;
  }
  return assetId;
}

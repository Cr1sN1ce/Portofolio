import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { prepareMediaUpload, signMediaPart, finalizeMediaUpload, discardMediaUpload } from "@/app/admin/media-actions";
import { partLength, partSize, uploadLimit } from "@/lib/media-upload";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), storageAdmin: vi.fn(), queryResult: vi.fn(), rpc: vi.fn(), send: vi.fn(),
  objectSize: vi.fn(), verifyDigest: vi.fn(), verifyFormat: vi.fn(), abort: vi.fn(), remove: vi.fn(), flush: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({revalidatePath: vi.fn(), updateTag: vi.fn()}));
vi.mock("@/lib/supabase/owner", () => ({checkMutation: mocks.auth, requireOwner: mocks.auth}));
vi.mock("@/lib/supabase/storage-admin", () => ({storageAdmin: mocks.storageAdmin}));
vi.mock("@/lib/r2-upload-server", () => ({
  objectSize: mocks.objectSize, verifyR2Digest: mocks.verifyDigest, verifyR2Format: mocks.verifyFormat, flushR2Deletions: mocks.flush,
  abortUpload: mocks.abort, deleteObject: mocks.remove, missing: () => false,
}));

const id = "c4ca4238-a0b9-4382-8dcc-509a6f75849b";
const key = `assets/${id}/asset.zip`;
const owner = "fd621ab1-7b17-442a-9ceb-6553943c235f";
const upload = {id, name:"test.zip", bytes:1, alt:"", poster:"", digest:"a".repeat(64)};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("R2_ENDPOINT", "https://example.r2.cloudflarestorage.com");
  vi.stubEnv("R2_BUCKET_NAME", "portfolio");
  vi.stubEnv("R2_ACCESS_KEY_ID", "test-key");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "test-secret");
  const query = {
    select: () => query, update: () => query, eq: () => query, is: () => query,
    maybeSingle: mocks.queryResult,
  };
  mocks.auth.mockResolvedValue({auth:{getClaims:async () => ({data:{claims:{sub:owner}}})}});
  mocks.storageAdmin.mockReturnValue({from: () => query, rpc: mocks.rpc});
  mocks.abort.mockResolvedValue(undefined);
  mocks.remove.mockResolvedValue(undefined);
  mocks.flush.mockResolvedValue(undefined);
});

afterEach(() => vi.unstubAllEnvs());

function ticket(bytes: number) {
  return {data: {
    id, object_key: key, owner_id: owner, upload_id: "multipart-id", bytes,
    mime: "application/zip", expires_at: "2099-01-01T00:00:00Z",
  }};
}

it("rejects requests for uploads larger than the 200 MiB limit", async () => {
  expect(await prepareMediaUpload({...upload, bytes:uploadLimit + 1})).toHaveProperty("error");
  expect(mocks.storageAdmin).not.toHaveBeenCalled();
});

it("requires owner authorization before accessing upload metadata or issuing a URL", async () => {
  mocks.auth.mockRejectedValue(new Error("Unauthorized"));
  expect(await prepareMediaUpload(upload)).toHaveProperty("error");
  expect(await signMediaPart(id, 1, "A".repeat(22) + "==")).toHaveProperty("error");
  expect(await finalizeMediaUpload(id)).toHaveProperty("error");
  expect(await discardMediaUpload(id)).toHaveProperty("error");
  expect(mocks.storageAdmin).not.toHaveBeenCalled();
});

it("aborts the owned multipart, then cleans a possibly completed object", async () => {
  mocks.queryResult.mockResolvedValue(ticket(1));
  expect(await discardMediaUpload(id)).toEqual({success:true});
  expect(mocks.abort).toHaveBeenCalledWith(key, "multipart-id");
  expect(mocks.remove).toHaveBeenCalledWith(key);
});

it("signs an R2 part for its exact length and checksum", async () => {
  mocks.queryResult.mockResolvedValue(ticket(partSize + 1));
  expect(await signMediaPart(id, 3, "A".repeat(22) + "==")).toHaveProperty("error");
  const signed = await signMediaPart(id, 2, "A".repeat(22) + "==");
  const url = new URL(signed.url!);
  expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;content-md5;host");
  expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
  expect(url.searchParams.get("partNumber")).toBe("2");
  expect(url.searchParams.get("uploadId")).toBe("multipart-id");
});

it.each([1, 50, 100, 199, 200])("finishes %i MiB only after checking R2 lengths and writes metadata once", async size => {
  const {r2} = await import("@/lib/r2");
  const send = vi.spyOn(r2().client, "send").mockImplementation(mocks.send);
  try {
    const bytes = size * 1024 ** 2;
    const count = Math.ceil(bytes / partSize);
    const Parts = Array.from({length:count}, (_, index) => ({
      PartNumber: index + 1, Size: partLength(bytes, index + 1), ETag: `"etag-${index}"`,
    }));
    mocks.queryResult.mockResolvedValue(ticket(bytes));
    mocks.objectSize.mockResolvedValueOnce(null).mockResolvedValueOnce(bytes);
    mocks.verifyDigest.mockResolvedValue(true);
    mocks.verifyFormat.mockResolvedValue(true);
    mocks.send.mockResolvedValueOnce({Parts}).mockResolvedValueOnce({});
    mocks.rpc.mockResolvedValue({data:id});

    expect(await finalizeMediaUpload(id)).toEqual({assetId:id});
    expect(mocks.send.mock.calls[0][0].constructor.name).toBe("ListPartsCommand");
    expect(mocks.send.mock.calls[1][0].input.MultipartUpload.Parts).toHaveLength(count);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("finish_portfolio_r2_upload", {ticket_id:id,ticket_owner:owner});

    mocks.queryResult.mockResolvedValue({data:{...ticket(bytes).data, asset_id:id}});
    expect(await finalizeMediaUpload(id)).toEqual({assetId:id});
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  } finally {
    send.mockRestore();
  }
});

it("rejects a completed object whose digest differs before publishing metadata", async () => {
  mocks.queryResult.mockResolvedValue(ticket(1));
  mocks.objectSize.mockResolvedValue(1);
  mocks.verifyFormat.mockResolvedValue(true);
  mocks.verifyDigest.mockResolvedValue(false);
  expect(await finalizeMediaUpload(id)).toHaveProperty("error");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
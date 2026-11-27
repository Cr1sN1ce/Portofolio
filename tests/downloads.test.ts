import { beforeEach, expect, it, vi } from "vitest";
import { GET as releaseDownload } from "@/app/downloads/[id]/route";
import { GET as cvDownload } from "@/app/downloads/cv/[id]/route";
import { externalDownload } from "@/lib/downloads";
import { cvInput } from "@/lib/cv";

const mocks = vi.hoisted(() => ({publicClient:vi.fn(), requireOwner:vi.fn(), result:vi.fn(), sign:vi.fn(), filters:vi.fn()}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", () => ({publicClient:mocks.publicClient}));
vi.mock("@/lib/supabase/owner", () => ({requireOwner:mocks.requireOwner}));
const id = "c4ca4238-a0b9-4382-8dcc-509a6f75849b";
const params = {params:Promise.resolve({id})};
const request = new Request("https://portfolio.example/downloads/example");
const asset = "https://github.com/example/project/releases/download/v1.0/setup.exe";

beforeEach(() => {
  vi.resetAllMocks();
  const query = {
    select: () => query,
    eq: (field:string, value:string) => { mocks.filters(field,value); return query; },
    maybeSingle: () => query,
    overrideTypes: mocks.result,
  };
  mocks.publicClient.mockReturnValue({from: () => query,storage:{from: () => ({createSignedUrl:mocks.sign})}});
});

it("validates CV metadata and only allows a published default", () => {
  const value = {title:"Developer CV",locale:"en",document_type:"Software Developer",media_asset_id:id,sort_order:"0",is_default:true};
  expect(cvInput.safeParse({...value,publication_status:"draft"}).success).toBe(false);
  expect(cvInput.safeParse({...value,publication_status:"published"}).success).toBe(true);
});

it("allows an exact GitHub release asset and verified HTTPS storage links", () => {
  expect(externalDownload(asset)).toBe(asset);
  expect(externalDownload("https://github.com/example/project/releases/tag/v1.0")).toBeUndefined();
  expect(externalDownload("http://files.example/setup.exe")).toBeUndefined();
});

it("requires a published project, release and asset before redirecting", async () => {
  mocks.result.mockResolvedValueOnce({data:null,error:null}).mockResolvedValueOnce({data:{url:asset,external_verified:true},error:null});
  expect((await releaseDownload(request,params)).status).toBe(404);
  const response = await releaseDownload(request,params);
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe(asset);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(mocks.publicClient).toHaveBeenCalledWith(false);
  expect(mocks.filters.mock.calls).toContainEqual(["project_releases.projects.publication_status","published"]);
  expect(mocks.filters.mock.calls).toContainEqual(["project_releases.publication_status","published"]);
  expect(mocks.filters.mock.calls).toContainEqual(["publication_status","published"]);
});

it("returns an unavailable status on DB error and ignores visitor redirect parameters", async () => {
  const requestWithQuery = new Request("https://portfolio.example/downloads/example?url=https://files.example/other");
  mocks.result.mockResolvedValueOnce({data:null,error:{message:"unavailable"}})
    .mockResolvedValueOnce({data:{url:asset,external_verified:false},error:null});
  expect((await releaseDownload(requestWithQuery,params)).status).toBe(503);
  expect((await releaseDownload(requestWithQuery,params)).status).toBe(404);
});

it("signs a published CV for attachment with its original name", async () => {
  mocks.result.mockResolvedValue({data:{media_assets:{provider:"supabase",object_path:"incoming/file/asset.pdf",file_name:"Developer CV.pdf",kind:"document",mime:"application/pdf"}},error:null});
  mocks.sign.mockResolvedValue({data:{signedUrl:"https://storage.example/signed"},error:null});
  expect((await cvDownload(request,params)).status).toBe(302);
  expect(mocks.filters.mock.calls).toContainEqual(["publication_status","published"]);
  expect(mocks.sign).toHaveBeenCalledWith("incoming/file/asset.pdf",60,{download:"Developer CV.pdf"});
});

it("checks owner authorization before previewing a private CV", async () => {
  const preview = new Request(request.url+"?preview=1");
  mocks.requireOwner.mockRejectedValue(new Error("Access denied"));
  await expect(cvDownload(preview,params)).rejects.toThrow("Access denied");
  expect(mocks.sign).not.toHaveBeenCalled();
});

it("redirects a published R2 installer to a short-lived attachment on the R2 origin", async () => {
  vi.stubEnv("R2_ENDPOINT", "https://example.r2.cloudflarestorage.com");
  vi.stubEnv("R2_BUCKET_NAME", "portfolio");
  vi.stubEnv("R2_ACCESS_KEY_ID", "test-key");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "test-secret");
  try {
    mocks.result.mockResolvedValue({data:{url:null, media_assets:{
      provider:"cloudflare_r2", object_path:"assets/test/asset.exe", kind:"installer", file_name:"Setup.exe",
    }},error:null});
    const response = await releaseDownload(request, params);
    expect(response.status).toBe(302);
    const redirect = new URL(response.headers.get("location")!);
    expect(redirect.origin).toBe("https://example.r2.cloudflarestorage.com");
    expect(redirect.searchParams.get("X-Amz-Expires")).toBe("60");
    expect(redirect.searchParams.get("response-content-disposition")).toContain('attachment; filename="Setup.exe"');
    expect(mocks.sign).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});

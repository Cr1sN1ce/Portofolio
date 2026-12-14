import { beforeEach, expect, it, vi } from "vitest";
import { saveProject } from "@/app/admin/editor-actions";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(), remove: vi.fn(), filter: vi.fn(), row: vi.fn(), flush: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({redirect: (url: string) => { throw new Error(url); }}));
vi.mock("next/cache", () => ({updateTag:vi.fn(), revalidatePath:vi.fn()}));
vi.mock("@/lib/r2-upload-server", () => ({flushR2Deletions:mocks.flush}));
vi.mock("@/lib/supabase/owner", () => ({checkMutation: async () => ({
  rpc:mocks.rpc, from:() => ({delete:mocks.remove}),
})}));

const id = "cadce574-a4f5-45ed-aeca-ea05647e9b63";
const draft = {
  slug:"test", project_type:"desktop", lifecycle:"unknown", publication_status:"draft",
  featured:false, open_source:null, position:0, year:null, categories:[id], technologies:[],
  translations:[{locale:"ro",title:"Draft",summary:"",description:"",features:[],specifications:{}}],
  links:[], media:[],
};
const save = () => saveProject(draft,undefined,undefined,[id]);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.rpc.mockResolvedValue({data:"project"});
  mocks.remove.mockReturnValue({eq:() => ({in:mocks.filter,select:() => ({maybeSingle:mocks.row})})});
  mocks.row.mockResolvedValue({data:{provider:"cloudflare_r2",object_path:"gallery/photo.jpg"}});
});

it("rejects invalid, duplicate and still attached removal IDs before writing", async () => {
  for (const ids of [["invalid"],[id,id]]) {
    expect(await saveProject(draft,undefined,undefined,ids)).toHaveProperty("error");
  }
  expect(await saveProject({...draft,media:[{id,cover:true}]},undefined,undefined,[id])).toHaveProperty("error");
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("does not delete media when saving conflicts", async () => {
  mocks.rpc.mockResolvedValue({error:{code:"P0001"}});
  expect(await save()).toHaveProperty("error");
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("keeps shared files when a foreign key blocks deletion", async () => {
  mocks.row.mockResolvedValue({error:{code:"23503"}});
  await expect(save()).rejects.toThrow("saved=1&gallery=used");
  expect(mocks.flush).not.toHaveBeenCalled();
});

it("deletes only gallery kinds and cleans up the path returned by the database", async () => {
  await expect(save()).rejects.toThrow(/saved=1$/);
  expect(mocks.filter).toHaveBeenCalledWith("kind",["image","video"]);
  expect(mocks.flush).toHaveBeenCalledWith("gallery/photo.jpg");
});

it("reports incomplete storage cleanup separately from project save", async () => {
  mocks.flush.mockRejectedValue(new Error("offline"));
  await expect(save()).rejects.toThrow("saved=1&gallery=cleanup");
});

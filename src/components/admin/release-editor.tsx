"use client";
import { useTranslations } from "next-intl";

import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveRelease, deleteRelease } from "@/app/admin/release-actions";
import type { ReleaseInput } from "@/lib/admin-schema";

type Choice = { id: string; name: string };
export function ReleaseEditor({
  initial,
  id,
  projects,
  installers,
  canSend,
}: {
  initial: ReleaseInput;
  id?: string;
  projects: (Choice & { telegram?: string; notes?: string })[];
  canSend: boolean;
  installers: Choice[];
}) {
  const tr = useTranslations("forms");

  const { register, setValue, control, handleSubmit, formState } = useForm<ReleaseInput>({
    defaultValues: initial,
  });
  const assets = useFieldArray({ control, name: "assets" });
  const choices = useWatch({ control, name: "assets" });
  const projectId = useWatch({ control, name: "project_id" });
  const current = projects.find((x) => x.id === projectId);
  const published = useWatch({ control, name: "publication_status" }) === "published";
  const archived = useWatch({ control, name: "archived" });
  const [opt, setOpt] = useState("");
  const [error, setError] = useState("");
  return (
    <>
      <form
        className="admin-form"
        onSubmit={handleSubmit(async (form) => {
          setError("");
          const normalized = {
            ...form,
            notes_locale: form.notes_locale || null,
            assets: form.assets.map((asset) => ({
              ...asset,
              asset_id: asset.asset_id || null,
              url: asset.asset_id ? null : asset.url || null,
              external_verified: asset.asset_id ? false : asset.external_verified,
              bytes: asset.asset_id ? null : asset.bytes,
              sha256: asset.asset_id ? null : asset.sha256,
            })),
          };
          const destination = canSend && published && !archived && opt === current?.telegram ? opt : undefined;
          if (destination && !confirm("" + tr("m365") + " " + destination + "?")) return;
          const result = await saveRelease(normalized, id, destination);
          if (result?.error) setError(result.error);
        })}
      >
        <label className="field">
          {tr("m366")}
          <Input {...register("title")} maxLength={200} />
        </label>
        <div className="admin-grid">
          <label className="field">
            GitHub Releases
            <Input {...register("github_url")} type="url" />
          </label>
          <label className="inline-check">
            <input type="checkbox" {...register("recommended")} />
            {tr("m367")}
          </label>
          <label className="inline-check">
            <input type="checkbox" {...register("archived")} />
            {tr("m368")}
          </label>
        </div>
        <label className="field">
          {tr("m369")}
          <Textarea {...register("requirements")} maxLength={4000} />
        </label>
        <div className="admin-grid">
          <label className="field">
            {tr("m49")}
            <select required {...register("project_id")}>
              <option value="">{tr("m370")}</option>
              {projects.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {tr("m340")}
            <Input required {...register("version")} />
          </label>
          <label className="field">
            {tr("m371")}
            <select {...register("channel")}>
              <option value="stable">Stable</option>
              <option value="beta">Beta</option>
              <option value="alpha">Alpha</option>
              <option value="rc">Release Candidate</option>
            </select>
          </label>
          <label className="field">
            {tr("m372")}
            <select {...register("publication_status")}>
              <option value="draft">{tr("m62")}</option>
              <option value="published">{tr("m265")}</option>
            </select>
          </label>
          <label className="field">
            {tr("m184")}
            <Input type="date" required {...register("released_on")} />
          </label>
        </div>
        <label className="field">
          {tr("m373")}
          <select {...register("notes_locale")}>
            <option value="">{tr("m374")}</option>
            <option value="ro">RO</option>
            <option value="en">EN</option>
            <option value="ru">RU</option>
          </select>
        </label>
        {current?.notes && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (confirm(tr("m375"))) setValue("notes", current.notes || "");
            }}
          >
            {tr("m376")}
          </Button>
        )}
        <label className="field">
          {tr("m377")}
          <Textarea {...register("notes")} rows={5} />
        </label>
        <fieldset>
          <legend>{tr("m114")}</legend>
          {assets.fields.map((field, index) => (
            <div key={field.id} className="admin-editor-row admin-grid">
              <label className="field">
                {tr("m378")}
                <select {...register(`assets.${index}.os`)}>
                  {["windows", "linux", "macos", "android", "cross", "other"].map((os) => (
                    <option key={os}>{os}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                {tr("m379")}
                <Input
                  placeholder="x64, x86, ARM64, Universal"
                  required
                  {...register(`assets.${index}.architecture`)}
                />
              </label>
              <label className="field">
                {tr("m380")}
                <Input required {...register(`assets.${index}.format`)} />
              </label>
              <label className="field">
                {tr("m381")}
                <select {...register(`assets.${index}.asset_id`)}>
                  <option value="">{tr("m382")}</option>
                  {installers.map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              {!choices[index]?.asset_id && (
                <>
                  <label className="field">
                    URL
                    <Input type="url" required {...register(`assets.${index}.url`)} />
                  </label>
                  <label className="field">
                    {tr("m383")}
                    <Input
                      type="number"
                      min={1}
                      required
                      {...register(`assets.${index}.bytes`, { valueAsNumber: true })}
                    />
                  </label>
                  <label className="field">
                    SHA-256
                    <Input required pattern="[0-9a-f]{64}" {...register(`assets.${index}.sha256`)} />
                  </label>
                  <label className="inline-check">
                    <input type="checkbox" {...register(`assets.${index}.external_verified`)} /> {tr("m384")}
                  </label>
                </>
              )}
              <label className="field">
                {tr("m385")}
                <Input maxLength={300} {...register(`assets.${index}.signature_info`)} />
              </label>
              <label className="field">
                {tr("m386")}
                <select {...register(`assets.${index}.publication_status`)}>
                  <option value="draft">{tr("m62")}</option>
                  <option value="published">{tr("m265")}</option>
                </select>
              </label>
              <label className="field">
                {tr("m387")}
                <select
                  defaultValue={
                    initial.assets[index]?.distribution ||
                    (initial.assets[index]?.portable ? "portable" : "installer")
                  }
                  {...register(`assets.${index}.distribution`)}
                >
                  {["installer", "portable", "archive", "package", "source", "other"].map((k, i) => (
                    <option key={k} value={k}>
                      {[tr("m388"), "Portable", tr("m2"), tr("m389"), tr("m390"), tr("m214")][i]}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="button" variant="outline" onClick={() => assets.remove(index)}>
                {tr("m391")}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              assets.append({
                os: "windows",
                architecture: "",
                format: "",
                asset_id: null,
                url: null,
                external_verified: false,
                publication_status: "draft",
                portable: false,
                signature_info: null,
                bytes: null,
                sha256: null,
              })
            }
          >
            {tr("m392")}
          </Button>
        </fieldset>
        {current?.telegram && published && !archived && (
          <label>
            <input
              type="checkbox"
              disabled={!canSend}
              checked={opt === current.telegram}
              onChange={(e) => setOpt(e.target.checked ? current.telegram || "" : "")}
            />{" "}
            {tr("m393")} {current.telegram}
            {!canSend && " " + tr("m394") + ""}
          </label>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <Button type="submit" disabled={formState.isSubmitting}>
          {tr("m395")}
        </Button>
      </form>
      {id && (
        <details>
          <summary>{tr("m396")}</summary>
          <form action={deleteRelease.bind(null, id)}>
            <input type="hidden" name="confirm" value="delete" />
            <Button type="submit" variant="destructive">
              {tr("m27")}
            </Button>
          </form>
        </details>
      )}
    </>
  );
}

"use client";
import { useLocale, useTranslations } from "next-intl";

import { MarkdownButtons, SpecEditor } from "./content-tools";
import { ProjectGallery, type GalleryAsset } from "./project-gallery";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  lifecycles,
  linkKinds,
  locales,
  localDraft,
  projectInput,
  types,
  type ProjectInput,
} from "@/lib/admin-schema";
import {ProjectContentSettings, StructuredProjectEditor} from "./project-structured-content";
import {hideableSections} from "@/lib/project-content";
import {projectContentCopy} from "@/lib/project-content-copy";
import { defaultLayout, projectLayouts } from "@/lib/project-experience";
import { completeTranslation } from "@/lib/project-localization";
import { saveProject, deleteProject } from "@/app/admin/editor-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Choice = { id: string; name: string };
const optionalYear = (value: string | number | null | undefined) =>
  value == null || value === "" ? null : Number(value);
const textLines = (value: string | string[]) =>
  Array.isArray(value)
    ? value
    : value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
const specifications = (value: string | Record<string, string>) =>
  typeof value === "string"
    ? Object.fromEntries(
        textLines(value).map((line) => {
          const [key, ...rest] = line.split("=");
          return [key.trim(), rest.join("=").trim()];
        }),
      )
    : value;

export function ProjectEditor({
  startTab = 0,
  githubDescription,
  initial,
  categories,
  assets,
  id,
  expected,
}: {
  startTab?: number;
  githubDescription?: string;
  initial: ProjectInput;
  categories: Choice[];
  assets: GalleryAsset[];
  id?: string;
  expected?: string;
}) {
  const tr = useTranslations("forms");
  const product = useTranslations("product");

  const {
    register,
    reset: restore,
    subscribe,
    control,
    handleSubmit,
    formState,
    setValue,
  } = useForm<ProjectInput>({ defaultValues: initial, resolver: zodResolver(projectInput) });
  const translations = useFieldArray({ control, name: "translations" });
  const links = useFieldArray({ control, name: "links" });
  const [tab, choose] = useState(startTab);
  const [dirty, mark] = useState(false);
  const [backup, offer] = useState(false);
  const [stamp, note] = useState("");
  const key = "n1ce-draft:" + (id || "new") + ":" + (expected || "");
  useEffect(() => {
    try {
      if (
        new URLSearchParams(location.search).get("saved") === "1" &&
        sessionStorage.getItem("studio-commit") === key
      )
        sessionStorage.removeItem(key);
      if (sessionStorage.getItem(key)) queueMicrotask(() => offer(true));
    } catch {}
  }, [key]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const subscription = subscribe({
      formState: { values: true },
      callback: ({ values: value }) => {
        mark(true);
        clearTimeout(timer);
        if (value.publication_status !== "draft") return;
        timer = setTimeout(() => {
          try {
            if (!backup) {
              sessionStorage.setItem(key, JSON.stringify(value));
              note("" + tr("m251") + " " + new Date().toLocaleTimeString());
            }
          } catch {
            note(tr("m252"));
          }
        }, 1000);
      },
    });
    return () => {
      clearTimeout(timer);
      subscription();
    };
  }, [key, subscribe, backup, tr]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    const leave = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest("a[href]") && !confirm(tr("m253"))) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", leave, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", leave, true);
    };
  }, [dirty, tr]);
  const media = useWatch({ control, name: "media" });
  const [removed, setRemoved] = useState<GalleryAsset[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [activeLocale, setActiveLocale] = useState<(typeof locales)[number]>(
    initial.translations[0]?.locale ?? "ro",
  );
  const translationValues = useWatch({ control, name: "translations" });
  const type = useWatch({control,name:"project_type"});
  const layout=translationValues.find(item=>item.localized?.layout)?.localized?.layout || "";
  const feedbackEnabled=translationValues.some(item=>item.localized?.feedbackEnabled);
  const contentCopy=projectContentCopy(useLocale());
  const sectionOrder=translationValues.find(item=>item.localized?.sectionOrder)?.localized?.sectionOrder;
  const extensionStores=translationValues.find(item=>item.localized?.extensionStores)?.localized?.extensionStores;
  const layoutKeys={software:"software",web:"web",extension:"extension","case-study":"caseStudy"} as const;
  return (
    <>
      {backup && (
        <div className="actions">
          <span>{tr("m254")}</span>
          <Button
            onClick={() => {
              let stored: unknown;
              try {
                stored = JSON.parse(sessionStorage.getItem(key) || "null");
              } catch {
                setError(tr("m255"));
                return;
              }
              const parsed = localDraft.safeParse(stored);
              if (parsed.success && parsed.data.publication_status === "draft") {
                restore(parsed.data);
                offer(false);
              } else setError(tr("m255"));
            }}
          >
            {tr("m256")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              sessionStorage.removeItem(key);
              offer(false);
            }}
          >
            {tr("m257")}
          </Button>
        </div>
      )}
      <nav className="tabs">
        {[
          tr("m258"),
          tr("m259"),
          tr("m15"),
          tr("m14"),
          tr("m10"),
          tr("m260"),
          tr("m261"),
          tr("m91"),
          "SEO",
          tr("m201"),
        ].map((name, i) => (
          <button key={name} type="button" aria-pressed={tab === i} onClick={() => choose(i)}>
            {name}
          </button>
        ))}
      </nav>
      <form
        noValidate
        className="admin-form"
        onSubmit={handleSubmit(
          async (values) => {
            if (uploading) return;
            setError("");
            if (removed.length && !confirm(tr("m262"))) return;
            try {
              sessionStorage.setItem("studio-commit", key);
            } catch {}
            const result = await saveProject(
              values,
              id,
              expected,
              removed.map((a) => a.id),
            );
            if (result?.error) {
              setError(result.error);
              try {
                sessionStorage.removeItem("studio-commit");
              } catch {}
            }
          },
          (errors) => setError("" + tr("m263") + " " + Object.keys(errors).join(", ")),
        )}
      >
        <div hidden={tab !== 0 && tab !== 9} className="admin-grid">
          <label className="field" hidden={tab===9}>{product("layout")}
            <select value={layout} onChange={event=>{
              const choice=projectLayouts.find(value=>value===event.target.value) ?? "";
              translationValues.forEach((_,index)=>setValue(`translations.${index}.localized.layout`,choice,{shouldDirty:true}));
            }}>
              <option value="">{product("automatic")} · {product(layoutKeys[defaultLayout(type)])}</option>
              {projectLayouts.map(value=><option key={value} value={value}>{product(layoutKeys[value])}</option>)}
            </select>
          </label>
          <label className="inline-check" hidden={tab===9}>
            <input type="checkbox" checked={feedbackEnabled} onChange={event=>translationValues.forEach((_,index)=>setValue(`translations.${index}.localized.feedbackEnabled`,event.target.checked,{shouldDirty:true}))}/> {product("enableFeedback")}
          </label>
          <label className="field" hidden={tab === 9}>
            {tr("m143")}
            <Input {...register("slug")} required />
          </label>
          <label className="field" hidden={tab === 9}>
            {tr("m106")}
            <select {...register("project_type")}>
              {types.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="field">
            {tr("m264")}
            <select {...register("lifecycle")}>
              {lifecycles.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="field" hidden={tab !== 9}>
            {tr("m144")}
            <select {...register("publication_status")}>
              <option value="draft">{tr("m62")}</option>
              <option value="published">{tr("m265")}</option>
            </select>
          </label>
          <label className="field" hidden={tab === 9}>
            {tr("m266")}
            <Input type="number" {...register("year", { setValueAs: optionalYear })} min={1900} max={2200} />
          </label>
          <label className="field">
            {tr("m72")}
            <Input type="number" {...register("position", { valueAsNumber: true })} min={0} required />
          </label>
          <label className="field" hidden={tab === 9}>
            {tr("m267")}
            <select
              defaultValue={String(initial.open_source)}
              onChange={(event) =>
                setValue("open_source", event.target.value === "null" ? null : event.target.value === "true")
              }
            >
              <option value="null">{tr("m268")}</option>
              <option value="true">{tr("m269")}</option>
              <option value="false">{tr("m270")}</option>
            </select>
          </label>
          <label className="inline-check">
            <input type="checkbox" {...register("featured")} /> {tr("m271")}
          </label>
        </div>
        <div hidden={tab !== 0}>
          <ProjectContentSettings order={sectionOrder} stores={extensionStores} showStores={layout==="extension"}
            changeOrder={next=>translationValues.forEach((_,index)=>setValue(`translations.${index}.localized.sectionOrder`,next,{shouldDirty:true}))}
            changeStores={next=>translationValues.forEach((_,index)=>setValue(`translations.${index}.localized.extensionStores`,next,{shouldDirty:true}))}/>
        </div>
        <fieldset hidden={tab !== 0}>
          <legend>{tr("m272")}</legend>
          <div className="actions">
            {categories.map((category) => (
              <label className="inline-check" key={category.id}>
                <input {...register("categories")} type="checkbox" value={category.id} />
                {category.name}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field" hidden={tab !== 5}>
          {tr("m273")}
          <Textarea
            defaultValue={initial.technologies.join("\n")}
            onChange={(event) => setValue("technologies", textLines(event.target.value))}
          />
        </label>
        <fieldset hidden={![1, 6, 7, 8].includes(tab)}>
          <legend>{tr("m91")}</legend>
          <div className="actions" aria-label={tr("m274")}>
            {locales.map((locale) => {
              const translation = translationValues.find((item) => item.locale === locale);
              return (
                <Button
                  key={locale}
                  type="button"
                  variant="outline"
                  aria-pressed={activeLocale === locale}
                  onClick={() => {
                    setActiveLocale(locale);
                    if (!translation)
                      translations.append({
                        locale,
                        title: "",
                        summary: "",
                        description: "",
                        features: [],
                        specifications: {},
                      });
                  }}
                >
                  {locale.toUpperCase()} ·{" "}
                  {translation && completeTranslation(translation) ? tr("m92") : tr("m93")}
                </Button>
              );
            })}
          </div>
          {translations.fields.map((field, index) => (
            <div className="admin-editor-row" key={field.id} hidden={tab !== 7 && field.locale !== activeLocale}>
              <strong>{field.locale.toUpperCase()}</strong>
              <div className="grid gap-3" hidden={tab !== 1 && tab !== 7}>
                <label className="field">
                  {tr("m198")}
                  <Input {...register(`translations.${index}.title`)} />
                </label>
                <label className="field">
                  {tr("m275")}
                  <Textarea {...register(`translations.${index}.summary`)} />
                </label>
                {githubDescription && (
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => {
                      if (confirm(tr("m276"))) setValue(`translations.${index}.description`, githubDescription);
                    }}
                  >
                    {tr("m277")}
                  </Button>
                )}
                <MarkdownButtons
                  id={"description-" + index}
                  change={(text) => setValue(`translations.${index}.description`, text, { shouldDirty: true })}
                />
                <label className="field">
                  {tr("m278")}
                  <Textarea
                    id={"description-" + index}
                    rows={6}
                    {...register(`translations.${index}.description`)}
                  />
                </label>
                <label className="field">
                  {tr("m279")}
                  <Textarea
                    defaultValue={field.features.join("\n")}
                    onChange={(event) => setValue(`translations.${index}.features`, textLines(event.target.value))}
                  />
                </label>
              </div>
              <div className="grid gap-3" hidden={tab !== 6}>
                <label className="field">{product("logo")}
                  <select {...register(`translations.${index}.localized.logoMediaId`)}>
                    <option value="">{product("automatic")}</option>
                    {assets.filter(asset => asset.kind === "image" && (media.some(item=>item.id===asset.id) || asset.id===field.localized?.logoMediaId)).map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
                  </select>
                </label>
                <label className="field">{product("installation")}
                  <Textarea rows={4} {...register(`translations.${index}.localized.installation`)} />
                </label>
                <label className="field">{product("roadmap")}
                  <Textarea rows={4} {...register(`translations.${index}.localized.roadmap`)} />
                </label>
                <label className="field">{product("faq")} · {product("faqSyntax")}
                  <Textarea rows={4} defaultValue={Object.entries(field.localized?.faq ?? {}).map(([question, answer]) => question + "=" + answer).join("\n")}
                    onChange={event => setValue(`translations.${index}.localized.faq`, Object.fromEntries(Object.entries(specifications(event.target.value)).filter(([k,v]) => k && v)), {shouldDirty:true})} />
                </label>
                <label className="field">{product("issue")}
                  <Input type="url" placeholder="https://" {...register(`translations.${index}.localized.issueUrl`)} />
                </label>
                <StructuredProjectEditor content={translationValues[index]?.localized??{}}
                  onChange={(key,value)=>setValue(`translations.${index}.localized`,{...translationValues[index]?.localized,[key]:value},{shouldDirty:true})}/>
                <fieldset>
                  <legend>{product("hiddenSections")}</legend>
                  <div className="actions">{hideableSections.map(section=><label key={section} className="inline-check">
                    <input type="checkbox" value={section}
                      checked={translationValues[index]?.localized?.hiddenSections?.includes(section) ?? false}
                      onChange={event=>{
                        const current=translationValues[index]?.localized?.hiddenSections ?? [];
                        const next=event.target.checked ? [...current,section] : current.filter(item=>item!==section);
                        setValue(`translations.${index}.localized.hiddenSections`,next,{shouldDirty:true});
                      }}/> {section==="features"?contentCopy.features:product(section)}
                  </label>)}</div>
                </fieldset>
                <SpecEditor
                  locale={field.locale}
                  initial={field.specifications}
                  change={(v) => setValue(`translations.${index}.specifications`, v, { shouldDirty: true })}
                />
              </div>
              <div className="grid gap-3" hidden={tab !== 8}>
                <label className="field">
                  {tr("m281")}
                  <Input {...register(`translations.${index}.localized.seoTitle`)} />
                </label>
                <label className="field">
                  {tr("m282")}
                  <Textarea {...register(`translations.${index}.localized.seoDescription`)} />
                </label>
                <label className="field">
                  {tr("m283")}
                  <Textarea
                    defaultValue={field.localized?.tags?.join("\n")}
                    onChange={(event) =>
                      setValue(`translations.${index}.localized.tags`, textLines(event.target.value))
                    }
                  />
                </label>
                {(
                  [
                    ["linkLabels", tr("m284")],
                    ["mediaAlt", tr("m285")],
                    ["mediaCaptions", tr("m286")],
                    ["releaseNotes", tr("m287")],
                  ] as const
                ).map(([key, label]) => (
                  <label className="field" key={key}>
                    {label}
                    <Textarea
                      defaultValue={Object.entries(field.localized?.[key] ?? {})
                        .map(([k, v]) => k + "=" + v)
                        .join("\n")}
                      onChange={(event) =>
                        setValue(`translations.${index}.localized.${key}`, specifications(event.target.value))
                      }
                    />
                  </label>
                ))}
              </div>
              {id && (
                <Link
                  className="site-button secondary"
                  href={`/studio/projects/${id}/preview?locale=${field.locale}`}
                >
                  {tr("m288")}
                </Link>
              )}
            </div>
          ))}
        </fieldset>
        <fieldset hidden={tab !== 4}>
          <legend>{tr("m10")}</legend>
          {links.fields.map((field, index) => (
            <div className="admin-grid admin-editor-row" key={field.id}>
              <label className="field">
                {tr("m106")}
                <select {...register(`links.${index}.kind`)}>
                  {linkKinds.map((kind) => (
                    <option key={kind}>{kind}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                {tr("m215")}
                <Input {...register(`links.${index}.label`)} />
              </label>
              <label className="field">
                URL
                <Input type="url" {...register(`links.${index}.url`)} required />
              </label>
              <Button type="button" variant="outline" onClick={() => links.remove(index)}>
                {tr("m289")}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => links.append({ kind: "website", label: "", url: "" })}
          >
            {tr("m111")}
          </Button>
        </fieldset>
        {tab === 3 &&
          (id ? (
            <Link className="site-button secondary" href={"/studio/releases?project=" + id}>
              {tr("m290")}
            </Link>
          ) : (
            <p>{tr("m291")}</p>
          ))}
        <div hidden={tab !== 2}>
          <ProjectGallery
            assets={assets}
            items={media}
            change={(items) => setValue("media", items, { shouldDirty: true })}
            removed={removed}
            setRemoved={setRemoved}
            uploading={uploading}
            setUploading={setUploading}
            saving={formState.isSubmitting}
          />
        </div>
        <span role="status">{stamp || (dirty ? tr("m292") : "")}</span>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={formState.isSubmitting || uploading}>
          {formState.isSubmitting ? tr("m293") : tr("m74")}
        </Button>
      </form>
      {id && expected && (
        <div className="actions">
          <Link className="site-button secondary" href={`/studio/projects/${id}/preview`}>
            {tr("m294")}
          </Link>
          <Dialog>
            <DialogTrigger render={<Button variant="destructive" />}>{tr("m123")}</DialogTrigger>
            <DialogContent>
              <DialogTitle>{tr("m295")}</DialogTitle>
              <DialogDescription>{tr("m296")}</DialogDescription>
              <form action={deleteProject.bind(null, id, expected)}>
                <input type="hidden" name="confirmation" value="delete" />
                <Button type="submit" disabled={uploading || formState.isSubmitting} variant="destructive">
                  {tr("m27")}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </>
  );
}

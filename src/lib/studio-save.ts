import "server-only";
import type { checkMutation } from "@/lib/supabase/owner";
import { z } from "zod";
import { completeTranslation } from "@/lib/project-localization";
import { projectInput } from "@/lib/admin-schema";

export async function writeProject(
  client: Awaited<ReturnType<typeof checkMutation>>,
  input: unknown,
  id?: string,
  expected?: string,
  removeIds: unknown = [],
) {
  const parsed = projectInput.safeParse(input);
  if (!parsed.success)
    return {
      error: parsed.error.issues
        .map((issue) => issue.path.join(".") + " · " + issue.message)
        .slice(0, 5)
        .join("\n"),
    };
  if (
    id &&
    (!z.uuid().safeParse(id).success || !expected || !z.iso.datetime({ offset: true }).safeParse(expected).success)
  )
    return { error: "Версия проекта не распознана" };
  const payload = parsed.data;
  const layout = payload.translations.find(translation=>translation.localized?.layout)?.localized?.layout;
  const feedbackEnabled = payload.translations.some(translation=>translation.localized?.feedbackEnabled === true);
  const sectionOrder = payload.translations.find(translation=>translation.localized?.sectionOrder)?.localized?.sectionOrder;
  const extensionStores = payload.translations.find(translation=>translation.localized?.extensionStores)?.localized?.extensionStores;
  payload.translations = payload.translations.map(translation => ({
    ...translation,
    localized: {...translation.localized, layout, feedbackEnabled, sectionOrder, extensionStores},
  }));
  if (payload.lifecycle === "archived" && payload.publication_status === "published")
    return { error: "Перед архивированием выберите черновик во вкладке «Видимость»." };
  const removals = z.array(z.uuid()).max(13).safeParse(removeIds);
  if (
    !removals.success ||
    new Set(removals.data).size !== removals.data.length ||
    payload.media.some((item) => removals.data.includes(item.id))
  ) {
    return { error: "Проверьте список удаляемых файлов галереи." };
  }
  const [assets, existing] = await Promise.all([
    payload.media.length
      ? client
          .from("media_assets")
          .select("id,kind")
          .in(
            "id",
            payload.media.map((item) => item.id),
          )
      : { data: [], error: null },
    id ? client.from("projects").select("legacy_id").eq("id", id).maybeSingle() : { data: null, error: null },
  ]);
  if (assets.error || existing.error || (id && !existing.data)) {
    return { error: "Не удалось загрузить данные проекта или галереи." };
  }
  if (payload.publication_status === "published") {
    const complete = payload.translations.filter(completeTranslation);
    if (!complete.length || (!existing.data?.legacy_id && complete.length !== 3)) {
      return {
        error:
          "Для публикации добавьте заголовок и оба описания во всех трёх локалях. Для импортированных проектов достаточно одного полного перевода.",
      };
    }
  }
  const imageCount = assets.data.filter((asset) => asset.kind === "image").length;
  const videoCount = assets.data.filter((asset) => asset.kind === "video").length;
  const coverId = payload.media.find((item) => item.cover)?.id;
  if (
    imageCount + videoCount !== payload.media.length ||
    imageCount > 10 ||
    videoCount > 3 ||
    (coverId && !assets.data.some((asset) => asset.id === coverId && asset.kind === "image"))
  ) {
    return { error: "Допустимо до 10 изображений и 3 видео. Для обложки выберите изображение." };
  }
  if (
    payload.publication_status === "published" &&
    !existing.data?.legacy_id &&
    (imageCount < 3 || videoCount < 1)
  ) {
    return { error: "Для публикации нового проекта добавьте от 3 до 10 изображений и от 1 до 3 видео." };
  }
  const result = await client.rpc("save_portfolio_project", {
    payload,
    target: id ?? null,
    expected: expected ?? null,
  });
  if (result.error)
    return {
      error:
        result.error.code === "P0001"
          ? "Проект изменился в другой вкладке. Обновите страницу."
          : "Не удалось сохранить. Проверьте уникальность адреса и заполненность полей.",
    };

  return { data: result.data, removals: removals.data };
}

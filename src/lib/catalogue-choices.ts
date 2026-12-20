import "server-only";
import { visibleCategory } from "./category-visibility";
import { prisma } from "./prisma";
import { requireAdminPermission } from "./admin-authorization";
import { identifier } from "./media-validation";

export type ChoiceKind = "parent" | "draft" | "filter" | "variant" | "products" | "categories";
export type Choice = { id: string; label: string };

export async function catalogueChoices(headers: Headers, kind: ChoiceKind, search: string, cursor: string, productId?: string) {
  if (!["parent","draft","filter","variant","products","categories"].includes(kind) ||
      typeof search !== "string" || search.length > 100 || typeof cursor !== "string") throw new Error("Invalid selection.");
  const cms = kind === "products" || kind === "categories";
  await requireAdminPermission(cms ? "content:manage" : kind === "filter" ? "catalog:read" : "catalog:write", headers);
  const query = search.trim().replace(/[\\%_]/g, "\\$&");
  const match = { contains: query, mode: "insensitive" as const };
  const after = cursor ? identifier(cursor) : undefined;
  const id = after ? { gt: after } : undefined;
  const take = 26;
  let choices: Choice[];
  if (kind === "variant") {
    const variants = await prisma.productVariant.findMany({
      where: { productId: identifier(productId), product: { lifecycle: { in: ["draft","active","discontinued"] } },
        archivedAt: null, id, ...(query && { OR: [{ sku: match }, { sizeLabel: match }, { colorLabel: match }] }) },
      orderBy: { id: "asc" }, take, select: { id: true, sku: true },
    });
    choices = variants.map(v => ({ id: v.id, label: v.sku }));
  } else if (kind === "products") {
    const products = await prisma.product.findMany({
      where: { id, lifecycle: "active", archivedAt: null, category: visibleCategory,
        variants: { some: { active: true, archivedAt: null, currency: "BDT", priceMinor: { gt: BigInt(0) } } },
        gallery: { some: { asset: { state: "ready" } } },
        ...(query && { OR: [{ name: match }, { slug: match }] }) },
      orderBy: { id: "asc" }, take, select: { id: true, name: true, slug: true },
    });
    choices = products.map(p => ({ id: p.id, label: p.name + " / " + p.slug }));
  } else {
    const categories = await prisma.category.findMany({
      where: { ...(kind === "parent" && { parentId: null, ...(productId && { id: { not: identifier(productId) } }) }),
        ...(cms && { AND: [visibleCategory] }), ...(query && { OR: [{ name: match }, { slug: match }] }) },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take,
      ...(after && { cursor: { id: after }, skip: 1 }),
      select: { id: true, name: true, slug: true, active: true },
    });
    choices = categories.map(c => ({ id: c.id, label: c.name + " / " + c.slug + (c.active ? "" : " (inactive)") }));
  }
  return { choices: choices.slice(0, 25), next: choices.length > 25 ? choices[24].id : "" };
}

import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export const catalogueActions = [
  "category.create", "category.update", "product.create", "product.update",
  "variant.create", "variant.update", "product.lifecycle", "gallery.upload",
  "gallery.metadata", "gallery.cover", "gallery.reorder", "gallery.remove",
] as const;

export const catalogueFields = [
  "name", "slug", "parentId", "categoryId", "description", "seoTitle", "seoDescription",
  "active", "sortOrder", "sku", "sizeCode", "sizeLabel", "colorCode", "colorLabel",
  "priceMinor", "altText", "variantId", "isCover", "lifecycle",
] as const;
type Field = typeof catalogueFields[number];
type Snapshot = Partial<Record<Field, string | boolean | number | bigint | null>>;

// Only compare fields explicitly supplied by the writer. Never serialize form
// values, descriptive text, filenames, storage credentials or object metadata.
export function changedFields(before: Snapshot, after: Snapshot) {
  return catalogueFields.filter(field => Object.hasOwn(after, field) && before[field] !== after[field]);
}

type Summary = {
  changed?: Field[];
  productId?: string;
  fromPriceMinor?: string;
  toPriceMinor?: string;
  fromState?: string;
  toState?: string;
  fromOrder?: number;
  toOrder?: number;
  fromParent?: string | null;
  toParent?: string | null;
  fromVariant?: string | null;
  toVariant?: string | null;
  previousCover?: string;
  nextCover?: string;
  active?: boolean;
  isCover?: boolean;
};

export async function auditCatalogue(tx: Prisma.TransactionClient, actorId: string,
  action: typeof catalogueActions[number], entityId: string, summary: Summary = {}) {
  if (summary.changed?.length === 0) return;
  await tx.auditLog.create({ data: { actorId, action, entityId: entityId.toLowerCase(), summary } });
}

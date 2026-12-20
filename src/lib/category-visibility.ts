import "server-only";
import { Prisma } from "@/generated/prisma/client";

export const visibleCategory = {
  active: true,
  OR: [{ parentId: null }, { parent: { active: true } }],
} satisfies Prisma.CategoryWhereInput;

// Callers alias categories as c. A hidden root hides its entire branch.
export const visibleCategorySql = Prisma.sql`(c.active AND (c.parent_id IS NULL OR EXISTS (
  SELECT 1 FROM categories root WHERE root.id = c.parent_id AND root.active
)))`;

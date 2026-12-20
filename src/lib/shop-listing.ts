import { visibleCategorySql } from "@/lib/category-visibility";
import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";
import type { PublicStockStatus } from "./catalog";

export type Card = {
  name: string;
  slug: string;
  category: string;
  image: string;
  alt: string;
  price: bigint;
  multiple: boolean;
  status: PublicStockStatus;
};

export type Filters = {
  category?: string;
  exclude?: string;
  q?: string;
  sort?: string;
  available?: boolean;
  page?: number;
};

// Rank only public variants. A product is low only if every available option
// is low. Keep exact balances, thresholds and object keys on the database side.
export async function browse(filters: Filters, limit = 12) {
  const order = filters.sort === "low" ? Prisma.sql`price ASC`
    : filters.sort === "high" ? Prisma.sql`price DESC`
    : filters.sort === "name" ? Prisma.sql`p.name ASC` : Prisma.sql`p.created_at DESC`;
  const match = "%" + (filters.q || "").replace(/[\\%_]/g, "\\$&") + "%";
  const page = filters.page || 1;
  const rows = await prisma.$queryRaw<Card[]>`
    WITH eligible AS (
      SELECT p.id, v.price_minor,
        CASE WHEN COALESCE(b.on_hand - b.reserved, 0) <= 0 THEN 0
             WHEN b.on_hand - b.reserved <= COALESCE(b.low_stock_threshold, settings.low_stock_threshold) THEN 1
             ELSE 2 END AS availability
      FROM products p
      JOIN categories c ON c.id = p.category_id AND ${visibleCategorySql}
      JOIN product_variants v ON v.product_id = p.id AND v.active AND v.archived_at IS NULL
        AND v.currency = 'BDT' AND v.price_minor > 0
      LEFT JOIN inventory_balances b ON b.variant_id = v.id
      LEFT JOIN business_settings settings ON settings.id = true
      WHERE p.lifecycle = 'active' AND p.archived_at IS NULL
        ${filters.category ? Prisma.sql`AND (c.slug = ${filters.category} OR c.parent_id = (SELECT id FROM categories WHERE slug = ${filters.category}))` : Prisma.empty}
        ${filters.exclude ? Prisma.sql`AND p.slug <> ${filters.exclude}` : Prisma.empty}
        ${filters.q ? Prisma.sql`AND (p.name ILIKE ${match} OR c.name ILIKE ${match})` : Prisma.empty}
    ), summary AS (
      SELECT id,
        COALESCE(MIN(price_minor) FILTER (WHERE availability > 0), MIN(price_minor)) AS price,
        COALESCE(MIN(price_minor) FILTER (WHERE availability > 0) <> MAX(price_minor) FILTER (WHERE availability > 0),
                 MIN(price_minor) <> MAX(price_minor)) AS multiple,
        MAX(availability) AS best
      FROM eligible GROUP BY id
      ${filters.available ? Prisma.sql`HAVING MAX(availability) > 0` : Prisma.empty}
    )
    SELECT p.name, p.slug, c.name AS category, cover.image, cover.alt, summary.price, summary.multiple,
      CASE summary.best WHEN 2 THEN 'In Stock' WHEN 1 THEN 'Low Stock' ELSE 'Out of Stock' END AS status
    FROM summary JOIN products p ON p.id = summary.id JOIN categories c ON c.id = p.category_id
    JOIN LATERAL (
      SELECT '/api/media/' || m.asset_id AS image, m.alt_text AS alt
      FROM product_media m JOIN media_assets a ON a.id = m.asset_id AND a.state = 'ready'
      WHERE m.product_id = p.id ORDER BY m.is_cover DESC, m.sort_order LIMIT 1
    ) cover ON true
    ORDER BY ${order}, p.id DESC LIMIT ${limit + 1} OFFSET ${(page - 1) * limit}
  `;
  return { items: rows.slice(0, limit), next: rows.length > limit };
}

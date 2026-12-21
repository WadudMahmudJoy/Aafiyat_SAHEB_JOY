import type { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { offerPreview } from "./business-rules";

export const couponInput = z.string().trim().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/).toUpperCase();
type Line = { id:string; productId:string; categoryId:string; parentId:string|null; gross:bigint };
type Offer = { id:string; version:bigint; name:string; kind:string; value:bigint; minimum:bigint;
  product_id:string|null; category_id:string|null; starts_at:Date; ends_at:Date; coded:boolean;
  usage_limit:number|null; account_limit:number|null; eligible:bigint };

// Cumulative allocation distributes rounding residue deterministically, even on one-poisha lines.
export function allocate(lines: Pick<Line,"id"|"gross">[], discount:bigint, base:bigint) {
  if (discount<=BigInt(0) || discount>base) throw new Error("Invalid discount");
  let gross=BigInt(0), assigned=BigInt(0);
  const shares=new Map<string,bigint>();
  for (const line of [...lines].sort((a,b)=>a.id.localeCompare(b.id))) {
    gross+=line.gross;
    const target=gross*discount/base;
    shares.set(line.id,target-assigned);
    assigned=target;
  }
  if (gross!==base || assigned!==discount) throw new Error("Allocation mismatch");
  return shares;
}

export async function bestOffer(db: Prisma.TransactionClient, lines:Line[], coupon?:string, account?:string) {
  // The query receives only already-validated stock and authoritative prices.
  const cart=JSON.stringify(lines.map(l=>({product:l.productId,category:l.categoryId,parent:l.parentId,gross:String(l.gross)})));
  const [winner]=await db.$queryRaw<Offer[]>`
    WITH cart AS (SELECT * FROM jsonb_to_recordset(${cart}::jsonb) AS l(product uuid,category uuid,parent uuid,gross bigint)),
    eligible AS (
      SELECT f.*,f.coupon_code IS NOT NULL AS coded,scope.eligible
      FROM offers f CROSS JOIN LATERAL (
        SELECT sum(gross)::bigint AS eligible FROM cart
         WHERE (f.product_id IS NULL OR f.product_id=product)
           AND (f.category_id IS NULL OR f.category_id IN (category,parent))
      ) scope
      WHERE active AND redeemable AND starts_at<=statement_timestamp() AND ends_at>statement_timestamp()
        AND scope.eligible>=minimum AND (coupon_code IS NULL OR coupon_code=${coupon??null})
        AND (usage_limit IS NULL OR used<usage_limit)
        AND (account_limit IS NULL OR (${account??null}::uuid IS NOT NULL AND
           (SELECT count(*) FROM offer_uses u JOIN orders o ON o.id=u.order_id
            WHERE u.offer_id=f.id AND u.state<>'released' AND o.owner_account_id=${account??null}::uuid)<account_limit))
    )
    SELECT * FROM eligible ORDER BY
      CASE WHEN kind='percentage' THEN floor(eligible::numeric*value/10000) ELSE least(value,eligible) END DESC,
      coded DESC,id LIMIT 1`;
  if (!winner || (!!coupon && !winner.coded)) return null;
  const {id,kind,value,name,eligible,coded}=winner;
  const discount=offerPreview(eligible,kind,value);
  if (!discount) return null;
  const matching=lines.filter(l=>(!winner.product_id || winner.product_id===l.productId) &&
    (!winner.category_id || winner.category_id===l.categoryId || winner.category_id===l.parentId));
  return { discount, shares:allocate(matching,discount,eligible), snapshot:{
    id, name, version:String(winner.version), kind, value:String(value), eligible:String(eligible),
    discount:String(discount), minimum:String(winner.minimum), coded,
    productId:winner.product_id, categoryId:winner.category_id, startsAt:winner.starts_at.toISOString(),
    endsAt:winner.ends_at.toISOString(), usageLimit:winner.usage_limit, accountLimit:winner.account_limit,
  }};
}

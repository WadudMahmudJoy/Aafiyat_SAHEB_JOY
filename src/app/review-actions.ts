"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { clientAddress } from "@/lib/auth-rate-limit";
import { requireAdminPermission } from "@/lib/admin-authorization";
import { customerSession, sessionKey } from "@/lib/customer-session";
import { guestReference } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { limit } from "@/lib/storefront-limit";

async function sameOrigin() {
  const h = await headers();
  if (h.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin ||
      h.get("sec-fetch-site")==="cross-site") throw new Error("Access denied");
  return h;
}

const review = z.object({
  reference:z.string().max(64), item:z.uuid(), rating:z.string().regex(/^[1-5]$/),
  body:z.string().trim().min(1).max(1000).regex(/^[^\p{Cc}\p{Cf}]*$/u),
});

export async function submitReview(_:string, form:FormData) {
  const fields = review.safeParse(Object.fromEntries(form));
  if (!fields.success) return "Choose a rating and enter a single paragraph of up to 1,000 characters.";
  try {
    const h = await sameOrigin();
    if (await limit("review:"+(clientAddress(h) ?? "unverified"),300,20)) return "Please try again later.";
    const {reference,item,rating,body} = fields.data;
    const [key,guest] = await Promise.all([sessionKey(),guestReference()]);
    await prisma.$transaction(async tx=>{
      const account = await customerSession(key,tx);
      if (!account && guest!==reference) throw new Error("Private order");
      // Serialize with fulfillment. The insert guard also enforces settlement and excludes returns.
      const [order] = await tx.$queryRaw<{id:string}[]>`
        SELECT id FROM orders WHERE order_number=${reference}
          AND owner_account_id IS NOT DISTINCT FROM ${account?.id??null}::uuid
          AND (${!account} OR customer_id=${account?.customerId??null}::uuid) FOR UPDATE`;
      if (!order || !await tx.orderItem.findFirst({where:{id:item,orderId:order.id},select:{id:true}}))
        throw new Error("Private line");
      await tx.productReview.create({data:{itemId:item,rating:Number(rating),body}});
    });
    revalidatePath("/account/orders/details");
    return "Review received for moderation.";
  } catch {
    return "Review unavailable. Check delivery, payment and whether this item already has a review.";
  }
}

export async function moderateReview(_:string, form:FormData) {
  try {
    const h = await sameOrigin();
    const {id,version,state} = z.object({id:z.uuid(),version:z.coerce.number().int().positive(),
      state:z.enum(["approved","rejected","hidden"])}).parse(Object.fromEntries(form));
    await prisma.$transaction(async tx=>{
      const actor = await requireAdminPermission("marketing:manage",h,tx);
      const old = await tx.productReview.findUniqueOrThrow({where:{id},select:{state:true}});
      if (old.state===state) throw new Error("Unchanged");
      await tx.productReview.update({where:{id,version},data:{state,version:{increment:1}}});
      await tx.auditLog.create({data:{actorId:actor.adminUserId,action:"review.moderate",entityId:id,
        summary:{before:old.state,after:state,version:version+1}}});
    });
    revalidatePath("/admin/marketing/reviews");
    revalidatePath("/products/[slug]","page");
    return "Decision saved.";
  } catch {
    return "Decision unavailable. Check your access and reload the latest review.";
  }
}

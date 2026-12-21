import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { customerSession, sessionKey } from "./customer-session";
import { requireAdminPermission } from "./admin-authorization";
import { prisma } from "./prisma";

const name = "__Host-aafiyat-guest-order";
const lifetime = 7 * 86400;
function sign(data: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Order access unavailable");
  return createHmac("sha256", secret).update("guest-order:v1:"+data).digest("hex");
}

// Issued only by checkout after commit or proof of the original random checkout key.
export function authorizeGuest(response: Response, ref: string) {
  const data = ref+"."+(Date.now()+lifetime*1000);
  response.headers.append("Set-Cookie", name+"="+data+"."+sign(data)+"; Max-Age="+lifetime+"; Path=/; Secure; HttpOnly; SameSite=Lax");
}

export async function guestReference() {
  const token = (await cookies()).get(name)?.value ?? "";
  if (!/^AS-[A-F0-9]{32}\.\d{13}\.[a-f0-9]{64}$/.test(token)) return;
  const [ref,expiry,mac] = token.split(".");
  if (Number(expiry)>Date.now() && timingSafeEqual(Buffer.from(mac), Buffer.from(sign(ref+"."+expiry)))) return ref;
}

export async function privateOrder(ref: unknown, staffDocument = false) {
  if (typeof ref !== "string" || !ref || ref.length>64) notFound();
  const account = await customerSession(await sessionKey());
  const guest = !account && ref === await guestReference();
  const staff = staffDocument && await requireAdminPermission("orders:read", await headers()).catch(()=>null);
  if (!staff && !guest && !account) notFound();
  const order = await prisma.$transaction(tx => tx.order.findFirst({
    where: {orderNumber:ref,...(staff ? {} : account ? { ownerAccountId:account.id, customerId:account.customerId } : {ownerAccountId:null})},
    select: {
      deliveredAt:true,cancelledAt:true,orderNumber:true,createdAt:true,acceptedAt:true,contactName:true,contactPhone:true,shippingAddress:true,
      policySnapshot:true,paymentStatus:true,paymentMode:true,fulfillmentStatus:true,subtotalMinor:true,
      shippingMinor:true,discountMinor:true,taxMinor:true,totalMinor:true,
      payment:{select:{verifiedAt:true,state:true}},
      items:{orderBy:{id:"asc"},select:{variantId:true,review:{select:{state:true}},productName:true,sku:true,sizeLabel:true,colorLabel:true,quantity:true,
        totalMinor:true,id:true,unitPriceMinor:true,discountMinor:true}},
      operations:{where:{action:{not:"note"}},orderBy:{revision:"asc"},select:{variantId:true,action:true,after:true,id:true,createdAt:true,details:true}},
    },
  }), { isolationLevel:"RepeatableRead" });
  if (!order) notFound();
  return {order, guest};
}

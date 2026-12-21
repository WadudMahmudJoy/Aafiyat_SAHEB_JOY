import "server-only";
import { cache } from "react";
import { prisma } from "./prisma";
import { parseCopy, type StoreCopy } from "./storefront-settings";

export const storefrontCopy = cache(async (): Promise<StoreCopy> => {
  try {
    const settings = await prisma.businessSettings.findUniqueOrThrow({
      where:{id:true},select:{storefront:true,serviceContact:true},
    });
    const copy = parseCopy(settings.storefront as StoreCopy);
    return {...copy,footerContact:copy.footerContact || settings.serviceContact};
  } catch { return {}; }
});

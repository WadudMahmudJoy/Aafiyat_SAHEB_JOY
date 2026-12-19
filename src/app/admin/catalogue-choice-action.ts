"use server";

import { headers } from "next/headers";
import { catalogueChoices, type ChoiceKind } from "@/lib/catalogue-choices";

export async function searchChoices(kind: ChoiceKind, query: string, cursor: string, productId?: string) {
  try {
    return await catalogueChoices(await headers(), kind, query, cursor, productId);
  } catch {
    return null;
  }
}

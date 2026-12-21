import { BusinessInputError, plainText } from "./business-rules";

export const copyFields = {
  announcement: ["Announcement", 120],
  tagline: ["Footer tagline", 100],
  storyTitle: ["Story title when no CMS story is published", 100],
  story: ["Story when no CMS story is published", 800],
  sizing: ["Size and fit advice", 500],
  ordering: ["Ordering and delivery advice", 500],
  footerContact: ["Footer contact information", 200],
  facebook: ["Facebook profile URL", 180],
  instagram: ["Instagram profile URL", 180],
} as const;
export type StoreCopy = Partial<Record<keyof typeof copyFields,string>>;
export const copyKeys = Object.keys(copyFields) as (keyof typeof copyFields)[];

export function parseCopy(values: StoreCopy) {
  const result: StoreCopy = {};
  for (const key of copyKeys) {
    const value = plainText(values[key] ?? "",copyFields[key][1]);
    if (!value) continue;
    if ((key==="facebook" || key==="instagram") &&
        !new RegExp("^https://(?:www\\.)?"+key+"\\.com/[a-zA-Z0-9_.-]+/?$").test(value)) throw new BusinessInputError();
    result[key]=value;
  }
  return result;
}

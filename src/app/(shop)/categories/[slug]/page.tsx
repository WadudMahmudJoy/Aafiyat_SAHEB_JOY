import { Listing, type Query } from "../../listing";

export const metadata = { title: "Shop by Category | Aafiyat SAHEB" };
export default async function Category({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<Query>;
}) {
  return <Listing slug={(await params).slug} query={await searchParams}/>;
}

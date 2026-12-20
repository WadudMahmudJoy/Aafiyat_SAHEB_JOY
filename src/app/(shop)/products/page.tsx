import { Listing, type Query } from "../listing";

export const metadata = { title: "Shop Menswear | Aafiyat SAHEB" };
export default async function Products({ searchParams }: { searchParams: Promise<Query> }) {
  return <Listing query={await searchParams}/>;
}

import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAdminDashboard } from "@/lib/admin-dashboard";
import { AdminAuthorizationError } from "@/lib/admin-authorization";
import AdminSession from "../../admin-session";
import s from "../../inventory/inventory.module.css";
import Decision from "./decision";

const states = ["pending","approved","hidden","rejected"];
export default async function Reviews({searchParams}:{searchParams:Promise<{state?:string;page?:string}>}) {
  const h = await headers();
  const dashboard = await getAdminDashboard(h,"marketing:manage").catch(e=>{
    if (e instanceof AdminAuthorizationError) redirect(e.reason==="PERMISSION_DENIED"?"/admin":"/admin/login?reason=expired");
    throw e;
  });
  const params = await searchParams;
  const state = params.state && states.includes(params.state) ? params.state : "pending";
  const page = /^[1-9]\d{0,4}$/.test(params.page??"") ? Number(params.page) : 1;
  const rows = await prisma.productReview.findMany({where:{state},orderBy:[{createdAt:"desc"},{id:"asc"}],
    take:21,skip:(page-1)*20,select:{id:true,version:true,body:true,rating:true,createdAt:true,item:{select:{productName:true}}}});
  return <AdminSession dashboard={dashboard} currentPage="marketing">
    <section className={s.panel}>
      <h1>Product reviews</h1>
      <p>Check for personal details before approval. Publication also requires visibility in Business settings and a qualifying purchase.</p>
      <nav style={{display:"flex",gap:16,flexWrap:"wrap"}}>{states.map(value=>
        <Link key={value} href={"?state="+value} aria-current={value===state?"page":undefined}>
          {value===state?<strong>{value}</strong>:value}</Link>)}</nav>
      {!rows.length && <p>No {state} reviews on this page.</p>}
      {rows.slice(0,20).map(row=><article key={row.id} style={{paddingBlock:18,overflowWrap:"anywhere"}}>
        <h2>{row.item.productName} · {row.rating} / 5</h2>
        <time>{row.createdAt.toISOString().slice(0,10)}</time>
        <p style={{marginBlock:12}}>{row.body}</p>
        <Decision id={row.id} version={row.version} current={state}/>
      </article>)}
      {page>1 && <Link href={"?state="+state+"&page="+(page-1)}>Previous page </Link>}
      {rows.length>20 && <Link href={"?state="+state+"&page="+(page+1)}>Next reviews</Link>}
      <p role="status"><Link href="/admin/marketing/offers">Back to marketing</Link></p>
    </section>
  </AdminSession>;
}

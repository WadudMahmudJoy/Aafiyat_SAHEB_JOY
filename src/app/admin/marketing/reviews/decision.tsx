"use client";
import { useActionState } from "react";
import { moderateReview } from "@/app/review-actions";
import s from "../../inventory/inventory.module.css";

export default function Decision({id,version,current}:{id:string;version:number;current:string}) {
  const [message,action,busy] = useActionState(moderateReview,"");
  return <form action={action} style={{display:"flex",gap:10,flexWrap:"wrap"}}>
    <input type="hidden" name="id" value={id}/>
    <input type="hidden" name="version" value={version}/>
    {Object.entries({approved:"Approve",hidden:"Hide",rejected:"Reject"}).map(([state,label])=>
      <button key={state} className={s.button} name="state" value={state} disabled={busy||current===state}>{label}</button>)}
    <span role="status">{message}</span>
  </form>;
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { labels, type Action } from "@/lib/fulfillment-rules";
import styles from "../inventory/inventory.module.css";

export function OperationForm({orderId,revision,courier,actions,lines}: {
  orderId:string; revision:number; courier:string; actions:Action[];
  lines:{id:string;text:string;actions:Action[]}[];
}) {
  const router = useRouter();
  const [selected, select] = useState("");
  const [message, report] = useState("");
  const [busy, setBusy] = useState(false);
  const [action,variantId] = selected.split(":");
  return <form className="operations" onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    report("Recording action...");
    try {
      const res = await fetch("/api/fulfillment", {method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({...data,id:crypto.randomUUID(),orderId,revision,action,variantId})});
      if (res.ok) {
        report("Recorded. Updating timeline...");
        router.refresh();
        return;
      }
      report(res.status===409 ? "Check order revision, eligibility, amount and available stock. Refresh before retrying." :
        res.status===403 ? "Order management permission required." : "Check the fields and refresh to verify the timeline.");
    } catch { report("Result unknown. Refresh to check the timeline before retrying."); }
    setBusy(false);
  }}>
    <label>Next action<select required value={selected} onChange={e=>select(e.target.value)}>
      <option value="">Choose an action</option>
      {actions.map(a=><option key={a} value={a}>{labels[a]}</option>)}
      {lines.map(l=>l.actions.length>0 && <optgroup key={l.id} label={l.text}>
        {l.actions.map(a=><option key={a} value={a+":"+l.id}>{labels[a]} · {l.text}</option>)}
      </optgroup>)}
    </select></label>
    {action==="ship" && <>
      <label>Courier<input name="courier" required defaultValue={courier} maxLength={80}/></label>
      <label>Consignment reference<input name="consignment" required pattern={"[a-zA-Z0-9_\\x2d]+"} maxLength={80}/></label>
    </>}
    {action==="collect" && <label>Actual full amount collected (BDT)<input name="amount" inputMode="decimal" required/></label>}
    {(action==="restock" || action==="quarantine") && <p>Confirm physical receipt and condition. An approved exchange will issue replacement stock now.</p>}
    {action && <>
      <label>{action==="note"?"Internal note":"Reason or operational evidence"}<textarea name="reason" maxLength={500} required/></label>
      <button className={styles.button} disabled={busy}>{labels[action as Action]}</button>
    </>}
    <span role="status">{message}</span>
  </form>;
}

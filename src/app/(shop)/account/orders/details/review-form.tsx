"use client";
import { useActionState } from "react";
import { submitReview } from "@/app/review-actions";
import s from "../../account.module.css";

export function ReviewForm({item,reference}:{item:string;reference:string}) {
  const [message,action,pending] = useActionState(submitReview,"");
  return <form className={s.fields} action={action}>
    <input type="hidden" name="item" value={item}/>
    <input type="hidden" name="reference" value={reference}/>
    <p>Approved reviews may appear publicly without your name. Leave out personal details.</p>
    <label>Rating <select name="rating" required defaultValue="" style={{padding:10}}>
      <option value="">Choose</option>
      {[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}
    </select></label>
    <label className={s.input}>Your review<input required name="body" maxLength={1000} autoComplete="off"/></label>
    <button disabled={pending}>Submit review</button><span role="status">{message}</span>
  </form>;
}

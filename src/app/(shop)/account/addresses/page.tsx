import { addresses, requireCustomer } from "@/lib/customer-session";
import { Fields } from "../fields";
import { Workspace } from "../workspace";
import s from "../account.module.css";

export default async function Addresses() {
  const list = await addresses((await requireCustomer()).id);
  return <Workspace title="Delivery addresses">
    {!list.length && <p className={s.notice}>Add your first address to use it at checkout.</p>}
    {list.map(item => <details key={item.id} className={s.guide}>
      <summary>{item.primary && "Default · "}{item.address}</summary>
      <Fields fields={["address"]} mode="save" id={item.id} action="Update address" defaults={{ address: item.address }}/>
      <div className={s.links}>
        {!item.primary && <Fields mode="default" id={item.id} action="Make default"/>}
        <Fields mode="remove" id={item.id} action="Remove address"/>
      </div>
    </details>)}
    {list.length < 20 && <Fields fields={["address"]} mode="save" action="Add address"/>}
  </Workspace>;
}

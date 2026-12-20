import { Fields } from "../fields";
import { Workspace } from "../workspace";
import s from "../account.module.css";

export const metadata = { title: "Delivery addresses" };

export default function Addresses() {
  return <Workspace title="Delivery addresses">
    <div className={s.empty}>
      <h3>Saved addresses are unavailable</h3>
      <p>You can still enter a delivery address at guest checkout.</p>
    </div>
    <details className={s.guide}>
      <summary>Preview a new delivery address</summary>
      <Fields fields={["name", "phone", "area", "address"]} action="Save address"/>
    </details>
  </Workspace>;
}

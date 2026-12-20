import { requireCustomer } from "@/lib/customer-session";
import { Fields } from "../fields";
import { Workspace } from "../workspace";

export default async function Profile() {
  const { customer } = await requireCustomer();
  return <Workspace title="Personal information">
    <p>Verified email · {customer.email}</p>
    <Fields fields={["name","phone"]} mode="profile" action="Save changes"
      defaults={{ name: customer.displayName, phone: customer.phone }}/>
  </Workspace>;
}

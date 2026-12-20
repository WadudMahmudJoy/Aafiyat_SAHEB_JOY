import { Fields } from "../fields";
import { Workspace } from "../workspace";

export const metadata = { title: "Personal information" };

export default function Profile() {
  return <Workspace title="Personal information">
    <Fields fields={["name", "email", "phone"]} action="Save changes"/>
  </Workspace>;
}

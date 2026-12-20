import Image from "next/image";
import Link from "next/link";
import { Workspace } from "./workspace";
import { Icon } from "../../shop-controls";
import s from "./account.module.css";

export default function Dashboard() {
  return <Workspace title="Overview">
    <div className={s.banner}>
      <Image src="/lookbook/heritage.webp" fill sizes="(max-width: 850px) 90vw, 50vw" alt=""/>
      <h3>Explore the collection</h3>
      <Link href="/products">Shop menswear <Icon name="arrow"/></Link>
    </div>
    <div className={s.shortcuts}>
      <Link href="/account/orders"><Icon name="bag"/><h3>Your orders</h3>Review the order history screen</Link>
      <Link href="/account/personal-information"><Icon name="account"/><h3>Your profile</h3>Explore personal information</Link>
    </div>
  </Workspace>;
}

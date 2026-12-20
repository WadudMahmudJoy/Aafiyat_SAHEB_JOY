# UI-05A · Checkout and storefront spacing

**Local interface acceptance PASS. Production readiness HOLD.**

## Checkpoint and scope

Verified UI-05 at `b9f754d0c0b5cd932e825887ef0a3cb35b0a6a2e` against its report, isolated source snapshot, 109 gallery files, five-width logs, 28 restricted-role checks, audits, scans and preservation evidence. Checked staged names, normalized contents and whitespace. Local commit `5890e142a3e6cb735cfe34c40c70bb2fdcc19bde` contains exactly the 22 approved UI-05 paths. Nothing was pushed. The eight UI-05A changes below remain unstaged.

## Owner review

[Populated homepage](http://127.0.0.1:3015/) · [Shop](http://127.0.0.1:3015/products) · [Demo Panjabi](http://127.0.0.1:3015/products/panjabi-embroidered) · [Demo Sherwani](http://127.0.0.1:3015/products/sherwani-wedding) · [Bag](http://127.0.0.1:3015/bag) · [Checkout](http://127.0.0.1:3015/checkout) · [Account](http://127.0.0.1:3015/account)

Choose Buy Now on a product to open a populated checkout directly. The Panjabi shows pending delivery rates. The Sherwani qualifies for free shipping. The site uses illustrative data only. The previous preview was stopped through its verified launcher and removed its own isolated database. The replacement uses the same port with fresh disposable IDs. Previously saved demo items may show as unavailable and can be removed. No browser storage was cleared.

[Open the comparison gallery](file:///D:/ui05a-check/review.html). The gallery pairs 107 captures using the retained UI-05 and UI-05A directories. It includes checkout, navigation, catalogue, cart and customer screens. Sample full-page heights in pixels include the footer.

| Page | Before 375 | After 375 | Before 1440 | After 1440 |
|---|---|---|---|---|
| Checkout | [2490](file:///D:/ui05-check/demo-checkout-375.png) | [1973](file:///D:/ui05a-check/demo-checkout-375.png) | [1673](file:///D:/ui05-check/demo-checkout-1440.png) | [1214](file:///D:/ui05a-check/demo-checkout-1440.png) |
| Homepage | [4215](file:///D:/ui05-check/home-375.png) | [3985](file:///D:/ui05a-check/home-375.png) | [3448](file:///D:/ui05-check/home-1440.png) | [3086](file:///D:/ui05a-check/home-1440.png) |
| Catalogue | [2961](file:///D:/ui05-check/shop-375.png) | [2736](file:///D:/ui05a-check/shop-375.png) | [2716](file:///D:/ui05-check/shop-1440.png) | [2416](file:///D:/ui05a-check/shop-1440.png) |
| Product | [2215](file:///D:/ui05-check/product-375.png) | [1990](file:///D:/ui05a-check/product-375.png) | [1533](file:///D:/ui05-check/product-1440.png) | [1257](file:///D:/ui05a-check/product-1440.png) |

## Implementation

- One Customer Details section with required full name, phone and street address plus optional email. Native text, tel, email and multiline inputs use the requested autofill tokens. Blank or whitespace-only required fields fail. The phone preview accepts 7–15 English or Bengali digits with common separators. This checks format only. Email uses browser email validation when provided.
- Browser-managed fields keep input values outside React state and the bag. Feedback stores only error messages. There is no submission target. Payment offers exactly two radios with COD initially selected and SSLCOMMERZ available for selection. Both are preview choices. Place order stays disabled.
- The existing server quote still uses the configured strict post-discount threshold and exchange window. The future address classification contract is type-only. A server must validate a full address against configured service areas. A unique match may return a zone identifier. Only when one more detail can disambiguate a match should checkout ask inline for that field. Missing configuration, unresolved ambiguity and unsupported locations cannot yield a guessed fee. No address is currently sent. No routine delivery area or order notes field remains.
- Storefront-scoped spacing variables provide responsive section, panel, card, field and detail spacing. Adjusted navigation, cards, product details, bag, summary, account and footer spacing. Preserved image proportions, sticky positioning, category hierarchy, typography, admin styles and upload behavior.

## Fresh acceptance evidence

Local logs, browser controllers and screenshots are in `D:/ui05a-check`. Each of `checkout.log`, `fixture.log`, `nav.log` and `accounts.log` passed at 375, 768, 1024, 1440 and 1920 pixels.

- Validated exactly four customer fields and their autocomplete, name, type and required attributes. Required-only details succeeded. Blank email and a valid address passed. Bad phone and email and whitespace-only name and address produced inline errors that cleared on correction. Chromium DevTools Autofill filled all four fields with synthetic values at all five widths. Values survived payment selection and bag drawer interaction. Checked guest inputs, payment targets of at least 44px height, keyboard radio changes, mutual exclusion and disabled submission. Observed no customer values in checked requests, URLs or browser storage. No payment or order requests occurred.
- The first free-shipping UI assertion assumed the price of size M while the catalogue defaulted to L. The corrected test explicitly selected M and verified BDT 12,950 on product, line, subtotal and final payable. No pricing logic changed. Separate fixtures covered equality at BDT 5,000, free shipping at BDT 5,000.01, missing paid tariff, three-day exchange, repricing, stock tampering, duplicate consolidation, guest checkout navigation and independent Buy Now. The isolated order table remained empty.
- Sticky header stayed at the viewport top on downward and upward scroll. Checked focus return, search, bag, keyboard tabs, independent mobile scrolling, expanded categories and parent and child routes. Ten customer screens passed all five widths. No page-level horizontal overflow in tested journeys. Verified the comparison gallery loads matching screenshots at sampled widths.
- Frozen installation, Prisma validation and generation, TypeScript, zero-warning ESLint, production build, Git whitespace and new-file whitespace checks passed. Both pnpm registry audits returned no advisories. Redacted Gitleaks covered all eight UI-05A files. These checks do not establish universal security.
- The 31-table read-only development fingerprint aggregate remained `399b4206f5451fb0e628974e4901588773e61f9fd8d6fd14e00fa3481ea8fcbf`. All 16 repository migrations matched HEAD byte for byte. Development retained its 13 applied checksums. All eight unrelated hashes matched, including next-env.d.ts, five G1 reports and the F/F1 documents. No development or production migrations were deployed. Write tests used isolated PostgreSQL 18.6 and local TLS fixtures. The regression database was removed.

## Limitations

The populated preview remains active for local review with temporary storage and a one-day media certificate. The launcher watches `D:/ui05a-check/stop-demo.flag` for shutdown. The protected development database remains behind the application schema. Do not run the new build against that database. Device-specific autofill, physical phones, assistive technology and other browser engines remain unverified. No live sign-in, zone classification, paid delivery rates, order creation or payment processing. No Commerce-01 work.

## Exact UI-05A manifest

- `docs/task-011-ui-05a-checkout-spacing-refinement.md`
- `src/app/(shop)/account/account.module.css`
- `src/app/(shop)/bag-client.tsx`
- `src/app/(shop)/bag.module.css`
- `src/app/(shop)/catalogue.module.css`
- `src/app/navigation.module.css`
- `src/app/shop.module.css`
- `src/lib/delivery-classification.ts`

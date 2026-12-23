# NodeBN

WhatsApp storefronts for sellers in Brunei. Each seller gets a store at
`nodebn.vercel.app/<store-slug>`. Shoppers browse, add to cart and place an
order, which is sent to the seller on WhatsApp. Shoppers pay by bank transfer
or cash on delivery, directly to the seller; NodeBN never handles the money.

Live site: <https://nodebn.vercel.app>

## Features

**For shoppers**
- Store, category and product pages with variants and stock levels
- Cart and checkout, with services, promo codes and payment methods set by the seller
- Order confirmation ("Order #A1B2C3D4 placed") with a **Continue to WhatsApp** button
- Installable as an app: each store can be added to the home screen with its own name and logo
- Optional notifications when the seller updates the order (paid, in progress, complete, cancelled), with the order number
- Fast pages: cached and served from Tokyo next to the database; product pages load before they're tapped
- No surprise reloads: switching to WhatsApp and back keeps the cart and typed details; after 5+ minutes away, prices and stock update quietly in place
- The cart empties once an order is placed, so returning from WhatsApp can't order twice
- **Order dates:** for scheduled products, customers pick from the seller's open dates and times ("Sat 2 Jan · 2:00 PM")
- **Rich link previews:** store and product links shared on WhatsApp, Instagram or Facebook show a picture card (logo, photos, price)
- **Discover** (`/discover`): every NodeBN store that can take orders, with search and category filters; verified stores first
- **Store page:** cover photo with the logo on top, status pills (taking orders, delivery options, banks), pinned category chips, quick **+** on products, a cart bar, and the store's own colour on buttons
- **Option sheet:** tapping a product opens its options over the store, with no page load; Back closes it
- **Trust:** a ✓ **Verified** tick for stores NodeBN has checked (Pro and Business), and "✓ 50+ customers · On NodeBN since Apr 2026" from 20 customers
- **Checkout on one screen** with remembered name and number, and an **Order placed** screen with Copy buttons for the account and reference
- Stock is never oversold: the +, the option sheet, checkout and the server follow the same rules

**For sellers** (`/dashboard`)
- **App-style dashboard:** a floating bar (Orders · Products · Sales · Store) and a **More** sheet for Categories, Delivery options, Promo codes, Payments, Order dates, Story posters and the plan. Sections switch instantly with no page reload (see "Seller dashboard")
- **Setup guide** (`/dashboard/setup`): opens by itself for stores missing a WhatsApp number, payment method, delivery option or product, one step at a time; plus a **"Get your first order"** checklist until the first order arrives
- Store settings, logo, products, variants, categories, delivery options (shown to shoppers as "Delivery option"; stored as `services`), promo codes and payment methods
- Orders tab with statuses Pending → Paid → In progress → Fulfilled / Cancelled, and tabs All · Unpaid · To Deliver · Completed · Archived
  - **Cancel** returns the items to stock (un-cancelling takes them again)
  - **Archive** hides orders without changing them; **Delete permanently** only works on archived orders and returns any stock still held
- **New order alerts** on their phone, with the amount, customer, items, payment and service
- Plans Free / Pro / Business (BND 0 / 15 / 45 a month, or 150 / 450 a year), with a 14-day Pro trial for new sellers (see "Plans")
- **Sales tab** (Pro and Business): sales, average order, awaiting payment, best sellers, CSV export
- Orders show **🔔 Updates on** when the customer turned on order notifications
- **Order dates:** sellers choose the dates and times customers can pick, with a cut-off (see "Order dates")
- **Story posters** (`/dashboard/poster`): WhatsApp Status / Instagram Story posters of any product, in four styles (see "Story posters")
- **Store colour and cover photo** (Store settings): 8 colours, a custom one, or Auto from the logo; a dashboard card asks sellers who haven't chosen yet
- **Verified tick** alerts: a phone alert and dashboard card when NodeBN verifies the store (with Share the news), a "tick hidden" card on Free, and plan reminders that mention keeping it
- **Upgrade suggestions at the right moment** for Free sellers: an order that waited hours, the 10th order, or 80% of a limit (once each, then quiet for 2 weeks)

**For the NodeBN admin** (`/admin`, installable as the **NodeBN Admin** app)
- Every seller with plan, trial, end date, products and recent orders; activate or change plans
- Set each store's **Discover category** and show or hide it on Discover
- **Verify store**: the ✓ tick for stores you have checked (shown on Pro and Business)
- **New store alerts** on the admin's phone

**Payment methods:** bank transfer (BIBD, BIBD VCard, Baiduri, TAIB, Standard
Chartered) and cash on delivery. Online card and e-wallet payments (Pocket,
Visa/Mastercard) have been removed.

## Tech stack

- **Next.js 14** (App Router, TypeScript), Tailwind CSS, shadcn/ui
- **Supabase**: Postgres, Auth, Storage (product images and logos), Row Level Security
- **Vercel** hosting; the production branch is `master`
- **Resend** for emails (seller verification, subscription updates)
- **Web Push** (`web-push`, VAPID) for seller and shopper notifications
- **sharp** to turn store logos into square app icons, and to compress preview cards and posters
- **next/og** (Satori) to draw link-preview cards and story posters, with the Inter font embedded (`lib/og/fonts.ts`, OFL licence)
- **qrcode** for the QR code on story posters

## Project structure

```
app/
  [slug]/                      Storefront: store, category and product pages
  dashboard/                   Seller dashboard
    setup/                     Setup guide for stores that can't take orders yet
    poster/                    Story poster maker
  admin/                       Admin: sellers, plans, Discover categories (ADMIN_EMAILS only)
  discover/                    Public list of NodeBN stores
  upgrade/                     Public plans page
  api/
    checkout/                  Places orders; prices are calculated here, on the server
    orders/manage/             Seller order actions: status, archive, restore, delete
    orders/[id]/notify/        Sends the shopper a notification about an order's status
    cron/plans/                Daily plan check: reminders and expiry (Vercel Cron)
    admin/plans/               Admin: activate or remove a seller's plan
    admin/store/               Admin: a store's Discover category, visibility and Verified tick
    img/                       Our own image resizer (WebP, cached for a year), used by next/image
    admin/push/                Admin: new store alerts on/off for this device
    og/                        Link-preview images (1200×630 JPEG) for stores and products
    poster/                    Story posters (1080×1920) of the seller's own products
    fulfilment-settings/       The seller's order dates, times and cut-off
    orders/updates/            Which of the seller's orders have customer updates on
    revalidate/                Refreshes a store's cached pages (store owner only)
    push/                      Turn alerts on/off, test alert, public key, shopper subscribe
    manifest/[slug]/           Web app manifest for each store
    store-icon/[slug]/         Store logo as a square PNG icon (180, 192, 512)
    seller-register/, verify-seller-token/, complete-seller-setup*/   Seller sign-up
    webhooks/subscription-update/   Emails sellers when their plan changes
  legal/                       Terms of service, refund policy, privacy policy
components/
  storefront/                  Store UI: header, product grid, option sheet (product-sheet, product-options),
                               cart bar, checkout, order placed, toasts, delivery icons, quiet refresh
  dashboard/                   Seller UI: orders, products, payments, order dates, setup guide, checklist,
                               colour card, verified card
  dashboard/nav/               Floating bar, More sheet and section list
  admin/                       Admin seller list and admin bar (install, alerts, sign out)
  discover/                    Discover list with search and category chips
  poster/                      Story poster maker page
  install-prompt.tsx           "Add to home screen" banner on phones
lib/
  pricing.ts                   Server-side order pricing (products, variants, services, promos)
  plans.ts                     Plan prices, limits, features and expiry rule (one source for everything)
  fulfilment.ts                Order date rules (open dates, cut-off, times), shared by settings, checkout and server
  store-fulfilment.ts          A store's order dates, loaded on the server
  link-preview.ts              Open Graph / Twitter tags for shared links
  poster/                      Story poster drawing and options
  store-categories.ts          Discover categories
  setup.ts                     Which stores need the setup guide
  banks.ts                     Payment methods and their logos
  safe-next.ts                 Only follow "next=" redirects to pages on this site
  admin.ts, admin-emails.ts    Who is an admin (ADMIN_EMAILS)
  admin-alerts.ts              New store alerts to admins
  store-plan.ts                A store's current plan for storefront pages (cached per request)
  stock.ts                     Stock rules shared by the +, option sheet and checkout
  store-highlights.ts          Store header pills: delivery options and banks
  accent.ts                    Store colour: presets, readable shades, logo colour
  store-accent.ts              A store's colour (seller's choice, else from the logo; cached)
  store-cover.ts               A store's cover (own photo, else first product photo)
  store-trust.ts               Customers count and "On NodeBN since"
  image-loader.ts              Sends next/image to our own /api/img
  refresh-store.ts             Refreshes a store's cached pages after edits, orders and order changes
  order-notify.ts              Wording and sending of shopper order-status notifications
  last-order.ts                Remembers a shopper's latest order on their device
  push.ts                      Sends push notifications to sellers and shoppers
  order-alert.ts               Wording of the seller's new order alert
  store-icons.ts               Tab and home-screen icon metadata for stores
  supabase/                    Supabase clients (see "Supabase clients" below)
public/
  sw.js                        Service worker: offline page and push notifications
  manifest.json                NodeBN's own app manifest (opens /dashboard)
  admin.webmanifest            The NodeBN Admin app (opens /admin)
  icons/                       NodeBN app and tab icons, and admin-* icons
supabase/
  setup.sql                    Original schema
  migrations/                  Database changes, in order (see below)
  checks/security_check.sql    Read-only check of RLS, policies and function access
edge-functions/functions/check-expiry/   Older Supabase Edge Function for expiry (replaced by /api/cron/plans)
```

The root folder also contains older one-off SQL, debug scripts and planning
notes (`*.md`, `*.sql`, `*.js`). They are not used by the app.

## Running locally

Requires Node.js 18 or newer.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local` (see below), then:

```bash
npm run dev
```

Open <http://localhost:3000>. Other scripts: `npm run build`, `npm run start`, `npm run lint`.

### Environment variables

| Variable | Required | What it's for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase public (anon) key, used in the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase admin key. **Server only, never expose it.** Checkout, seller sign-up and notifications depend on it |
| `NEXT_PUBLIC_APP_URL` | Yes | Site address, e.g. `https://nodebn.vercel.app`, used in links and emails |
| `RESEND_API_KEY` | For emails | Resend API key |
| `EMAIL_FROM` | For emails | Sender address |
| `EMAIL_SERVICE` | No | `resend` (default) or `sendgrid` |
| `SENDGRID_API_KEY` | If SendGrid | SendGrid API key |
| `ADMIN_EMAIL` | No | Receives new seller sign-up notices (defaults to `EMAIL_FROM`) |
| `NEXT_PUBLIC_SITE_URL` | No | Site address used in some email links |
| `CRON_SECRET` | No | If set, only Vercel's scheduler can run the daily plan check |
| `ADMIN_EMAILS` | For `/admin` | Comma-separated emails that can open the admin page |

In Vercel, set these under **Settings → Environment Variables**, for both
Production and Preview. Mark the service-role key as **Secret**.

Push notification keys are **not** environment variables: they live in the
database (see "Push notifications").

## Database

The schema started from `supabase/setup.sql`. Later changes are in
`supabase/migrations/`, and must be run in filename order:

| Migration | What it does |
|---|---|
| `20261221000000_lock_down_orders_and_subscriptions.sql` | Removes open insert policies on orders and order items, stops sellers editing their own subscription, turns RLS on for seller verification tokens, and limits order and stock functions to the server |
| `20261221020000_push_notifications.sql` | Adds `push_subscriptions` (seller devices) and `push_config` (VAPID keys) |
| `20261221030000_order_push_subscriptions.sql` | Adds `order_push_subscriptions` (shopper devices, one per order) |
| `20261222000000_order_archive_and_stock.sql` | Adds `orders.archived_at` and `orders.stock_state` (taken / returned / untracked), and the server-only functions `change_order_status` and `delete_archived_order` that return or re-take stock |
| `20261222010000_fix_order_stock_variant_id.sql` | Fixes the stock functions for `order_items.variant_id` being text on production |
| `20261222020000_plan_expiry.sql` | Adds reminder tracking to `subscriptions` and `activate_plan(email, plan, months)` |
| `20261223000000_free_pro_business.sql` | Plans become free / pro / business, allows status `expired`, adds `is_trial` and `free_alerts`, a 14-day Pro trial for new sign-ups, and `admin_seller_list()` |
| `20261223010000_discover.sql` | Adds `stores.category` (a checked list) and `stores.show_in_discover` |
| `20261223020000_admin_push.sql` | Adds `admin_push_subscriptions` (admin devices for new store alerts), server only |
| `20261223030000_poster_usage.sql` | Adds `poster_usage` (counts Free plans' weekly poster), server only |
| `20261223040000_order_dates.sql` | Adds `available_dates` and `time_slots` to `store_fulfillment_settings`, server only |
| `20261223050000_store_cover.sql` | Adds `stores.cover_url`; `theme_color` must be a hex colour and `cover_url` https |
| `20261223060000_store_verified.sql` | Adds `stores.is_verified` and a guard so only the server (admin) can change it |

All thirteen are applied to the production database. To run one, paste it into
Supabase **SQL Editor** and click **Run**. Each is safe to run twice.

To see what's live, run `supabase/checks/security_check.sql` in the SQL Editor.
It's read-only and lists RLS status, policies, and who can run the order and
stock functions.

## Security rules

These were put in place after a security review. Keep them when changing the code:

- **Never trust prices from the browser.** `/api/checkout` recalculates every
  price, service fee and promo discount from the database (`lib/pricing.ts`),
  and rejects the order if the total the shopper saw doesn't match.
- **The service-role key stays on the server.** The public (anon) key can read
  storefront data but cannot create orders, change plans, read verification
  tokens or call the order and stock functions.
- **Use the right Supabase client** (`lib/supabase/`):
  - `getServerSupabase()`: admin access, no login cookie. Use it in API routes that must work regardless of who is logged in (checkout, seller sign-up, notifications).
  - `createServerSupabaseClient()`: carries the visitor's login cookie. Use it to find out **who** is logged in (`auth.getUser()`), not for admin work, because a logged-in visitor's requests run with their own permissions.
  - `getPublicSupabase()` and `createBrowserSupabaseClient()`: public and browser access, limited by RLS.
- **Shopper notifications** can only be turned on for open orders from the last
  48 hours, at most 5 devices per order. Only the store owner can trigger them,
  and the status is read from the database.
- **Order changes go through `/api/orders/manage`**, which checks that the
  logged-in seller owns each order and acts only on the requested ids. Stock
  is returned and re-taken inside the database (`change_order_status`), with the
  order row locked, so a double tap can't return stock twice.
- **Server-only database functions:** `change_order_status`,
  `delete_archived_order`, `return_order_stock`, `take_order_stock`,
  `activate_plan` and `admin_seller_list`.
- **Admin access** is checked on the server for every admin request
  (`lib/admin.ts`, `ADMIN_EMAILS`), never only in the browser. The public (anon) and logged-in roles can't run them.
- **Shoppers are never blocked** by a seller's plan. Limits only stop sellers
  adding more in the dashboard.
- **Server-only tables** (RLS on, browser access revoked; reached only through
  checked API routes): `order_push_subscriptions`, `admin_push_subscriptions`,
  `poster_usage`, `store_fulfillment_settings`, `push_config`.
- **The server decides at order time:** "Powered by NodeBN" in the WhatsApp
  message follows the store's plan *now*, and scheduled orders are re-checked
  against the seller's open dates and times (`lib/fulfilment.ts`), so an old
  open page can't get around either.
- **Admin pages** (`/admin`, `/api/admin/*`) send `no-store`, `X-Frame-Options:
  DENY`, `frame-ancestors 'none'`, `no-referrer` and `noindex` (`next.config.mjs`).
  The installable admin app holds no data: every visit re-checks the login and
  `ADMIN_EMAILS`. Admin alerts re-check `ADMIN_EMAILS` on every send.
- **Logins only redirect within the site:** `safeNext()` is used by the login
  form and `/auth/callback`; `https://x.com`, `//x.com` and `@x.com` go to the
  dashboard instead.
- **Images are only fetched from this project's storage** for preview cards,
  posters and resizing (`/api/og`, `/api/poster`, `/api/img`), with a timeout
  and a size cap; `/api/img` also only makes Next.js's standard widths.
- **Store colour and cover reach the page's styling,** so the database only
  accepts a 6-digit hex `theme_color` and an https `cover_url`, and the code
  checks them again.
- **Only the admin can verify a store:** a database guard ignores changes to
  `stores.is_verified` from the public and logged-in roles (sellers save their
  own store row), so only `/api/admin/store` (service role) can set it.
- **Checkout takes stock in one database step** (`take_order_stock`): nothing
  is oversold or partly taken, and a short order is removed (409).

## Push notifications

- **Seller alerts** (Pro and Business): a seller taps **Turn on order alerts** in
  the dashboard. Each new order sends "💰 New order #… · BND …" with the details
  to that seller's devices only. On Free the card offers the upgrade instead.
- **Admin alerts:** in the admin app, **Get new store alerts** sends
  "🆕 New store: <name>" whenever a store is created (all three sign-up paths).
  Separate from seller alerts on the same device.
- **Shopper alerts:** after ordering, the confirmation offers **Notify me about
  this order**. When the seller changes the status, the shopper gets a
  notification with the order number. Devices are unlinked once the order is
  fulfilled or cancelled, and old links are removed after 30 days.
- **iPhone:** Apple only allows web notifications in apps added to the home
  screen (iOS 16.4+). Android works in Chrome.
- **Keys:** the VAPID key pair is stored in the server-only `push_config` table.
  **Don't change it**, because that silently disconnects every registered device.
  For a new Supabase project, create one row:

  ```bash
  node -e "const k=require('web-push').generateVAPIDKeys();console.log(\"insert into push_config (id, public_key, private_key, subject) values (1, '\"+k.publicKey+\"', '\"+k.privateKey+\"', 'mailto:support@nodebn.com');\")"
  ```

  Run the printed SQL in the Supabase SQL Editor. Don't commit or share the private key.

## Plans

Plan prices, limits and features live in `lib/plans.ts`. The upgrade pages,
dashboard checks, storefront and admin page all read from it.

| | Free | Pro | Business |
|---|---|---|---|
| Price | BND 0 | BND 15/month or 150/year | BND 45/month or 450/year |
| Products / categories / delivery options / promo codes | 25 / 5 / 2 / 1 | 200 / 30 / 10 / 10 | Unlimited |
| Payment methods | 1 | All | All |
| New-order phone alerts | – | ✅ | ✅ |
| Sales tab | – | ✅ | ✅ |
| Story posters | 1 a week, "Made with NodeBN" | Unlimited | Unlimited |
| "Powered by NodeBN" | Shown | Hidden | Hidden |
| Support | WhatsApp | WhatsApp | Priority |

- **Trial:** new sign-ups get Pro for 14 days (`is_trial`, set by the
  `handle_new_user` trigger). It ends by itself through the daily check.
- **Alerts kept:** sellers who turned on order alerts before they became a paid
  feature keep them on Free (`subscriptions.free_alerts`).
- **Old plan names** (`starter`, `professional`, `enterprise`) map to Pro and
  Business in code and in `activate_plan`.
- **Payment reference:** each seller pays with `NODEBN-<STORE-SLUG>` in the
  transfer remark (shown in their Upgrade tab, and searchable in the admin page).

A paid plan counts while its subscription is `active` and its `end_date` is
empty (no expiry) or in the future. Otherwise the store is treated as
**Free**: NodeBN branding comes back and Free limits apply, but the store
keeps taking orders.

### Activating plans: the admin page

`/admin` lists every seller with their plan, end date, trial, products and
recent orders. Search by store, email or payment reference, then tap
**Change plan** to activate Pro or Business for 1, 3, 6 or 12 months, or move a
seller to Free. The seller gets a notification, and the store's pages refresh.

Only emails listed in the **`ADMIN_EMAILS`** environment variable
(comma-separated, set in Vercel) can open it. Everyone else gets a 404.

The same can be done in the Supabase **SQL Editor**:

```sql
select * from activate_plan('seller@example.com', 'pro', 1);        -- 1 month
select * from activate_plan('seller@example.com', 'business', 12);  -- 1 year
select * from activate_plan('seller@example.com', 'free', 0);       -- back to Free
```

Renewing the same running plan adds the months to its current end date, and it
resets the reminders. Activating a paid plan ends a trial and starts today.

**Daily check:** `/api/cron/plans` runs every day at 00:15 UTC (08:15 in
Brunei), set up in `vercel.json`. It sends each seller a dashboard
notification, a phone alert and an email:
- 7 days before the end date
- 1 day before
- when the plan or trial ends (the subscription becomes `expired`, and the store's pages are refreshed)

Each message is sent once. Running the job again sends nothing new. If
`CRON_SECRET` is set in Vercel, only Vercel's scheduler can run the job.

## Seller dashboard

`components/dashboard/dashboard-client.tsx`, with the floating bar and More sheet
in `components/dashboard/nav/`. Rules that keep it instant; keep them:

- **Switching sections never asks the server.** It uses
  `window.history.pushState` (`/dashboard?tab=<section>`), not `router.push`,
  and there's no loading pause. Back/forward are handled with `popstate`.
- **Sections stay mounted** once opened (`hidden`, not unmounted), so lists,
  filters, typed text and scroll are kept. Each section loads its data the
  first time it's opened.
- **Links to `/dashboard?tab=…` inside the dashboard** are caught and switch
  sections instead of reloading. Use plain links; no special code needed.
- `?tab=` values: `orders` (default), `products`, `sales`, `settings` (Store),
  `categories`, `services`, `promos`, `payments`, `upgrade`. Old links keep working.
- **Don't add `contain: layout`** to the dashboard layout or its wrappers: it
  pins `position: fixed` elements (the floating bar, the + button) to the page
  instead of the screen.
- **Touch targets:** `globals.css` makes buttons and fields at least 44×44 px on
  touch screens, except tick boxes and radio buttons (their rows give the tap area).
- The floating bar fits a 320 px iPhone SE; pages have bottom padding so
  nothing ends up under it.

## Discover and link previews

- **Discover** (`/discover`, rebuilt every 5 minutes and right after an admin
  change) lists active stores with `show_in_discover`, a WhatsApp number, an
  active delivery option and at least one product. Sellers choose their category and can hide their store in
  Store settings; the admin can do both in `/admin`. Order: verified stores
  (tick shown) with an order in the last 30 days first, then everyone by
  activity (photos, orders in the last 30 days, newest products).
- **Link previews:** store, category, product, home and Discover pages have
  Open Graph and Twitter tags. Images come from `/api/og` as small JPEGs
  (~20–50 KB). The image address includes the last edit time (`v=`), so a new
  photo or price gives a new preview instead of WhatsApp's cached one.

## Delivery options

Checkout needs at least one active delivery option (table `services`), so a
store without one can't take orders. Sellers are guided to add one: a step in
the setup guide (Pickup, Delivery with a fee, Online delivery), a step in the
"Get your first order" checklist, a red banner on every dashboard section, and
a one-time dashboard and phone notification from the daily check
(`missing_service`). Shoppers see a clear message instead of an empty choice,
and such stores aren't listed on Discover.

## Shopper experience

- **Store page:** compact header with status pills (taking orders, delivery
  options, banks from `lib/store-highlights.ts`), search, category chips that
  stay pinned, 4 products per category with "Show all" in place, and products
  without a category under "More products".
- **Option sheet** (`components/storefront/product-sheet.tsx`): tapping a
  product opens it over the store (`?product=<slug>`, so Back closes it); no
  page load. Shared links to `/<store>/<product>` show the same picker.
- **Quick +** adds a product without options straight to the cart; products
  with options open the sheet.
- **Stock rules** (`lib/stock.ts`) are shared by the +, the sheet and
  checkout, and count what's already in the cart. Checkout also reloads live
  stock and trims the cart if something sold out meanwhile.
- **Placing an order** takes stock with `take_order_stock` in one database
  step: each row only goes down if enough is left, so two shoppers can't both
  get the last one, and if any item is short nothing is taken and the order is
  removed (the shopper sees which item sold out). Cancel/un-cancel then return
  and re-take it as before (`change_order_status`).
- **Checkout** remembers the shopper's name and number on their phone, picks
  the only delivery option or bank automatically, and scrolls to the first
  missing box. Every text box is at least 16px so iPhones don't zoom in.
- **Order placed** screen: next steps, account number and order reference with
  Copy buttons, order updates, and the WhatsApp button.
- **Store colour and cover** (`lib/accent.ts`, `lib/store-accent.ts`,
  `lib/store-cover.ts`): buttons, chips, the cart bar and Place order use the
  store's colour: the seller's choice in Store settings (`stores.theme_color`;
  the old default `#3b82f6` means "Auto"), else the main colour of the logo
  (cached per logo), else neutral black. Always darkened until white text on
  it is readable (4.5:1). The cover is `stores.cover_url` or else the first
  product photo. `theme_color` must be a hex colour and `cover_url` https
  (database checks), because both reach the page's styling.
- **Verified tick and customers line** (`lib/store-trust.ts`): a tick in the
  store colour next to the name for stores the admin verified in `/admin`
  (`stores.is_verified`), shown only on Pro and Business (`showsVerifiedTick`).
  A database guard stops sellers changing `is_verified` themselves. Under the
  pills: "✓ 50+ customers · On NodeBN since Apr 2026", counting different
  WhatsApp numbers with a non-cancelled order, rounded down, shown from 20.
  Verified stores (tick shown) with an order in the last 30 days are listed
  first on Discover, with the tick on their card. Sellers are told when
  verified (bell + phone, dashboard card with "Share the news"), see a "tick
  hidden" card on Free, and plan reminders mention keeping the tick.
- `globals.css` uses `overflow-x: clip` (not only `hidden`) on `html, body`, so
  `position: sticky` works.

## Order dates

For products with **"Customers choose a date & time"**, sellers set dates in
**Store → Order dates**: a calendar (up to a year ahead), "Every <weekday> for
N weeks", time slots (7 AM–10 PM, every 30 minutes) and a cut-off ("1 day
before at 6 PM"). With **"Customers can only choose these dates"** on, checkout
shows only open dates as buttons; off, any date from today. Rules are in
`lib/fulfilment.ts` (Brunei time) and used by the settings card, the checkout
and `/api/checkout`.

## Story posters

`/dashboard/poster` (dashboard **More → Story posters**): Bold, Clean,
Festive (Hari Raya or Chinese New Year) and Menu (up to 4 products), with a
label and optional price. Colours come from the product photo; every poster has
the store logo, link and a QR code. **Create poster** then **Share to Status /
Story**: two taps, because iPhone Safari only opens the share menu straight
from a tap. Free plans get one poster a week (`poster_usage`).

## App install (PWA)

- `public/manifest.json` is NodeBN's own app, which opens the dashboard.
- `public/admin.webmanifest` is the separate **NodeBN Admin** app (dark icon with
  an orange ADMIN label), linked only from `/admin`.
- Each store has its own manifest at `/api/manifest/<slug>`. Its icons come from
  the store's uploaded logo via `/api/store-icon/<slug>`, falling back to the
  NodeBN icon.
- `public/sw.js` only shows an offline page and handles notifications. It does
  **not** cache pages, so shoppers always see live prices and stock.
- After a deploy, installed apps pick up changes automatically. iPhones never
  update a home-screen icon or name after it's added; users must remove the app
  and add it again to see a new icon.

## Speed and caching

- **Images** are resized by our own route, `app/api/img` (sharp → WebP), via
  `lib/image-loader.ts`, not Vercel's image optimiser: on the free plan its
  monthly quota runs out and every new photo then fails with 402. Only photos
  from this project's Supabase storage (and i.ibb.co) and Next.js's standard
  widths are accepted; results are cached for a year on Vercel's network.

- **Region:** functions run in Tokyo (`"regions": ["hnd1"]` in `vercel.json`),
  next to the Supabase database. Check `x-vercel-id` in responses: it should
  contain `hnd1`.
- **Cached store pages:** store, category and product pages use
  `revalidate = 60` with an empty `generateStaticParams()`. Each page is built
  on its first visit, then served from cache and rebuilt in the background.
- **Refreshing after changes:** seller edits, new orders and order changes call
  `refreshStorePages(slug)` in `lib/refresh-store.ts`. Don't use
  `revalidatePath('/<slug>', 'layout')`: store pages have no layout, so it
  refreshes nothing (tested).
- **Middleware** runs only on seller and account pages, so storefront pages
  don't wait for a login check.
- **No forced reloads:** never call `window.location.reload()` on focus. Use the
  `QuietRefresh` component (`router.refresh()` after 5+ minutes away).
- **Don't export client components wrapped in `memo()`** across the
  server/client boundary (e.g. `export const Checkout = memo(...)`).
  `router.refresh()` rebuilds them and wipes typed input. Export a plain
  component that renders the memo'd one, as `Checkout` and `DashboardClient` do.

## Deploying

Vercel deploys automatically:
- **Pull requests** get a preview link (`nodebn-git-<branch>-nodebns-projects.vercel.app`).
  Previews use the same Supabase database as production, so test orders show up
  in real dashboards. Delete them afterwards.
- **Merging into `master`** deploys to production.

If a merge deploys but `nodebn.vercel.app` still shows the old version, open
Vercel → **Deployments** and check the newest one has the **Current** badge. If
it doesn't, click **⋯ → Promote**. This happens after a manual rollback, which
turns off automatic domain assignment.

Before merging changes that need a database migration, run the migration first
if the new code depends on it, and check `security_check.sql` afterwards.

## Known follow-ups

- `/api/webhooks/subscription-update` accepts requests from anyone; it should
  check a shared secret from the Supabase database webhook.
- Active promo codes are readable from the browser, so a shopper could list a
  store's codes. Validation already happens on the server.
- The Orders tab loads every order with its items at once. That's fine at
  today's volume; it should page through orders on the server as stores grow.
- **Plan emails** (reminders, "plan activated") send from `noreply@nodebn.com`,
  which isn't a verified Resend domain; switch them to `hello@nodebn.store`.
- **`/debug`** is a public debug page; remove it.
- Order **date and time** aren't shown in the seller's phone alert or the
  Orders tab yet (they are in the WhatsApp message and saved on the order).
- Checkout's open dates don't refresh while the page stays open (the server
  still refuses closed dates).
- Previews share the production database; a separate Supabase project for
  previews would keep test data out of real dashboards.
- The shopper's **order updates switch** only turns on; turning it off would
  need a "stop updates" step on the server.
- Every new order is saved with status `completed`, which the dashboard shows
  as **Pending**; renaming it to `pending` would make the data clearer (the
  customers line counts non-cancelled orders, so it isn't affected).
- Possible next steps for the Verified tick: sellers asking for verification
  from the dashboard, and a "✓ Verified" filter on Discover.

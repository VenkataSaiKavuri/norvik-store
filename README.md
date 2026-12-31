# norvik — menswear store

A complete menswear e-commerce project: storefront, shopping bag, checkout with a **sample UPI payment gateway** and **Cash on Delivery**, customer accounts, and an admin dashboard — backed by a real Node.js + SQLite server.

Layout and look follow the "Beauty Store" template idea (floating pill navbar, rounded hero card, lowercase Poppins headings with serif accents, best-sellers row, free-shipping strip, split banners, category tiles, story block, Instagram-style grid), rebuilt for menswear. No Wix code or photos are used.

## Live demo

**https://venkatasaikavuri.github.io/norvik-store/** (admin panel: [/admin.html](https://venkatasaikavuri.github.io/norvik-store/admin.html))

GitHub Pages serves static files only, so in the live demo the server code runs inside your browser, on SQLite compiled to WebAssembly ([sql.js](https://sql.js.org), loaded from cdnjs):

- Every visitor gets a private copy of the shop. Orders, accounts, messages and admin changes stay in that browser; the site owner never receives them.
- It is a showcase, not a shop. To take real orders, host the Node server (below) and follow the *Going live checklist*.
- **Reset demo data** at the bottom of any store page starts over. A release with a changed catalogue or database schema also starts visitors afresh.

To publish your changes:

```powershell
npm run deploy:pages
```

`npm run build:pages` writes the static site to `dist/`, and `npm run preview:pages` serves it at http://localhost:4173/norvik-store/.

## Run it

Requires **Node.js 22.5 or newer** (it uses Node's built-in SQLite — there is nothing to `npm install`).

```powershell
git clone https://github.com/VenkataSaiKavuri/norvik-store.git
cd norvik-store
node server.js
```

…or just double-click **`start.bat`**. Then open:

| | |
|---|---|
| Store | http://localhost:3000 |
| Admin | http://localhost:3000/admin |

The first start creates `data/norvik.db` with 25 products, coupons, demo accounts, reviews and a month of sample orders. `npm run reset` wipes it and re-creates the sample data. Use another port with `set PORT=3001 && node server.js`.

### Demo logins

| Role | Email | Password |
|---|---|---|
| Customer | `demo@norvik.com` | `demo123` |
| Admin | `admin@norvik.com` | `admin123` |

Coupons: `WELCOME10` (10% off, up to ₹500) · `FLAT300` (₹300 off over ₹1,999) · `NORVIK20` (20% off over ₹5,000) · `FREESHIP`.

## Payments

### UPI — the sample gateway ("NorPay Sandbox")
Choose **pay with UPI** at checkout and a gateway window opens:

1. Enter a UPI ID. It is verified live (format + a list of known handles such as `@okaxis`, `@ybl`, `@paytm`, `@oksbi`).
2. A *collect request* is "sent" (valid for 5 minutes, with a countdown).
3. Approve or decline it in the simulated UPI-app panel.
4. **Only after approval does the server create the order** and mark it paid. A declined, failed or expired payment creates no order and takes no stock.

Test UPI IDs: `test@okaxis` or `9876543210@ybl` → approved · `fail@norpay` → declined by the "bank" · unknown handle → rejected. If prices or stock change while someone is paying, the payment fails safely instead of overselling.
No money moves — it is a demonstration. See *Going live* below.

### Cash on Delivery
Pick **cash on delivery**: the order is confirmed immediately and the delivery partner collects the money.
- ₹49 COD handling fee, orders up to ₹25,000.
- Not offered for some remote PIN codes (try `744101`) — the checkout and product page say so and switch to UPI.
- Admin → Orders → *mark cash collected* (or setting the order to *delivered*) marks it paid.
- Customers can cancel until the order is packed; stock is returned.

Other rules: free standard shipping over ₹1,999 (else ₹99), express ₹199, 7-day returns.

## What's inside

**Storefront** — home, shop (category/price/colour/size/sale/stock filters, sorting, search, load more, shareable URLs), product pages with an **8-image gallery** (hover zoom, lightbox, swipe), size guide, PIN-code delivery + COD check, offers, reviews, related and recently viewed; wishlist; lookbook with "add the whole look"; journal; about; contact + FAQ; order tracking; policies; printable invoice.

**Bag & checkout** — slide-out bag with free-shipping progress and coupons, guest or account checkout, saved addresses, PIN → state auto-fill, delivery options, UPI / COD, order confirmation with a live status timeline.

**Accounts** — register/sign in, order history, cancel, buy again, addresses, profile, password.

**Admin** (`/admin`) — revenue KPIs and a 14-day chart, payment mix, top sellers, low stock; orders (search, filters, status updates with notes, COD cash collection, CSV export); products (add/edit/delete, inline stock, active switch, photo upload and ordering); coupons; customers (block/unblock); contact inbox; newsletter list.

## Product pictures — please read

There are **8 images per product** (like Flipkart's gallery): front, back/alternate, two close-ups, a styled shot, and three information frames (size guide with measurements, details, care & delivery).

These are **illustrations rendered by the project's own art tool**, not photographs — stock-photo sites block automated downloads and no photo library was available. To use real photos:

- Replace the files in `public/img/p/<product-slug>/1.jpg … 8.jpg` with your own (4:5 portrait, about 900×1125). Nothing else needs changing.
- Or open **Admin → Products → edit** and upload/re-order photos for a product.

To regenerate the illustrations after editing the catalogue, run `npm run images` (needs Edge or Chrome installed). The generator lives in `tools/`.

## Project layout

```
server.js            HTTP server (no dependencies)
src/                 api.js · admin.js · orders.js · gateway.js (UPI sandbox) · pricing.js · catalog.js · seed.js · db.js · http.js · util.js
public/              index.html (store) · admin.html · css/ · js/ (pages/, admin.js, gateway.js …) · img/ · fonts/
pages/               browser replacements used only by the GitHub Pages build
tests/api.test.js    API tests (npm test)
tools/               image generator + browser QA scripts
data/                SQLite database (created on first run)
```

## Tests

```powershell
npm test                      # 13 API tests with a throw-away database
node server.js                # in another window, then:
node tools/qa-flow.mjs        # browser test: bag → COD → UPI gateway → account (needs Edge or Chrome)
node tools/qa-admin.mjs       # browser test of the admin panel
node tools/qa-responsive.mjs  # layout audit of every page at 1440 / 1024 / 768 / 390 px
```

The browser tests create sample orders in your running database — run `npm run reset` afterwards for a clean slate.

## Going live checklist

This is a complete, working demo — before taking real orders you would still need to:

1. **Swap the sample gateway for a real one** (Razorpay, Cashfree, PhonePe, …): create the payment server-side, confirm it from the provider's signed webhook, and only then create the order (the structure in `src/gateway.js` is already shaped that way). Never trust the browser's "paid" signal.
2. Serve over **HTTPS** and add the `Secure` flag to the session cookie in `src/http.js`.
3. Send order e-mails/SMS (none are sent today), and use real shipping-partner tracking.
4. Move to a managed database if you expect heavy traffic, and set up backups of `data/`.
5. Replace sample data, copy, policies and the contact details in `src/pricing.js` (`CONFIG`) with your own, and use real product photography.

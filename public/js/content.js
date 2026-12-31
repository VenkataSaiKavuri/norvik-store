// Static copy for the journal, FAQ and policy pages.
export const ARTICLES = [
  { slug: 'wear-linen-without-the-wrinkles', img: '/img/site/journal-1.jpg', date: '2026-12-04', read: 4, tag: 'style',
    title: 'how to wear linen <em>without looking rumpled</em>',
    excerpt: 'Linen creases — that is the point. Here is how to make the creases look intentional.',
    products: ['linen-camp-collar-shirt', 'linen-summer-blazer', 'linen-drawstring-shorts'],
    body: [['p', 'Linen is the one fabric that gets better the more it is lived in. It breathes, it dries fast and it softens with every wash. The only catch is the wrinkles — and the trick is to stop fighting them.'],
      ['h', 'start with the right fit'], ['p', 'A linen shirt that is slightly relaxed hangs away from the body, so it creases in long, soft folds instead of tight, messy ones. If you are between sizes, size up.'],
      ['h', 'steam, don’t iron'], ['p', 'Hang the piece in the bathroom while you shower, or run a handheld steamer over it for a minute. A hot iron flattens the texture that makes linen look expensive.'],
      ['h', 'mix textures, keep colours quiet'], ['p', 'Sand, sage and olive look best together. Pair a linen shirt with cotton chinos or a wool-blend trouser and let the texture do the talking. Wearing head-to-toe linen? Vary the shade by two steps so it reads as an outfit, not a uniform.'],
      ['h', 'care'], ['p', 'Wash cold, skip the dryer, and shake the piece out before hanging it to dry. That alone removes most of the creasing.']] },
  { slug: 'the-fit-guide', img: '/img/site/journal-2.jpg', date: '2026-11-20', read: 3, tag: 'guide',
    title: 'the fit guide: <em>measure once</em>, order right',
    excerpt: 'Three measurements, two minutes, and no more guessing between M and L.',
    products: ['oxford-button-down-shirt', 'slim-poplin-shirt', 'stretch-chinos'],
    body: [['p', 'Sizes are a suggestion; measurements are facts. Grab a soft tape (or a piece of string and a ruler) and spend two minutes with this guide.'],
      ['h', 'chest'], ['p', 'Wrap the tape around the fullest part of your chest, under your arms and across your shoulder blades. Keep it level and snug — not tight. Compare it with the chest measurement on the size chart: for a regular fit, pick the size whose chest is 2–4 inches larger than yours.'],
      ['h', 'waist and hip'], ['p', 'Measure your waist where you actually wear your trousers, not where you wish they sat. For the hip, go around the fullest part. If you are between sizes, choose the larger one for a relaxed leg and the smaller for a sharper one.'],
      ['h', 'when in doubt'], ['p', 'Every size chart on our product pages shows garment measurements. Lay a favourite shirt flat, measure it, and compare. And remember: you have 7 days to exchange for free.']] },
  { slug: 'make-knits-and-denim-last', img: '/img/site/journal-3.jpg', date: '2026-10-28', read: 5, tag: 'care',
    title: 'caring for knits and denim <em>so they last</em>',
    excerpt: 'The best sweater and jeans you own are the ones you have looked after.',
    products: ['merino-crewneck-sweater', 'cable-knit-sweater', 'straight-fit-denim'],
    body: [['p', 'Good knitwear and dark denim can last a decade — or three washes, depending on how you treat them. A few small habits make all the difference.'],
      ['h', 'knitwear'], ['p', 'Wool is naturally odour-resistant, so airing a sweater overnight is often enough. When it does need washing, use a wool cycle or a basin of cool water, press out the water (never wring) and dry flat on a towel. Never hang a wet knit — it will stretch.'],
      ['h', 'denim'], ['p', 'Wash dark jeans rarely, inside out, in cold water. Line dry in the shade to keep the colour. Spot-clean small marks instead of washing the whole pair.'],
      ['h', 'store it right'], ['p', 'Fold knits instead of hanging them, and keep a cedar block in the drawer. Hang denim by the belt loops. Your future self will thank you.']] },
];

export const FAQ = [
  ['How does UPI payment work here?', 'Choose “pay with UPI” at checkout, enter your UPI ID and we send a collect request to your UPI app. Approve it and your order is placed. This demo store uses a sample gateway, so no real money moves — try test@okaxis (approved) or fail@norpay (declined).'],
  ['How does Cash on Delivery work?', 'Pick “cash on delivery” at checkout. Your order is confirmed immediately and you pay the delivery partner — in cash or UPI — when the parcel arrives. A ₹49 handling fee applies and COD is available on orders up to ₹25,000 for most PIN codes.'],
  ['How long does delivery take?', 'Standard delivery takes 3–6 working days (2–4 in metros). Express takes 1–3 days where available. Enter your PIN code on any product page to see exact dates.'],
  ['What is your return policy?', 'You can return or exchange any unworn item with tags within 7 days of delivery. Start a return from your order page or write to us — we will arrange a pickup.'],
  ['Can I cancel my order?', 'Yes — until it is packed. Open the order from “my orders” (or the tracking link) and choose cancel. UPI payments are refunded to the same UPI ID in 3–5 working days.'],
  ['How do I find my size?', 'Every product page has a size guide with garment measurements. Our fit notes (regular, slim, relaxed) tell you how it is cut. Still unsure? Message us with your height and weight and we will help.'],
  ['Do you have discount codes?', 'Yes: WELCOME10 (10% off), FLAT300 (₹300 off over ₹1,999), NORVIK20 (20% off over ₹5,000) and FREESHIP. Apply them in your bag or at checkout.'],
];

const demo = 'This is a demonstration store: no real orders are shipped and no real payments are taken. The policy below describes how a live store would operate.';
export const POLICIES = {
  shipping: { title: 'shipping &amp; <em>delivery</em>', body: [['p', demo], ['h', 'delivery times'], ['p', 'Standard delivery takes 3–6 working days (2–4 in metros). Express delivery takes 1–3 working days and is not available in remote areas such as the Andaman & Nicobar Islands.'], ['h', 'shipping charges'], ['p', 'Standard shipping is free on orders over ₹1,999 (after discounts) and ₹99 otherwise. Express shipping is ₹199. The FREESHIP coupon makes standard shipping free on any order.'], ['h', 'tracking'], ['p', 'Track any order from “my orders”, or with your order number and the phone number or email used at checkout on the track-order page.']] },
  returns: { title: 'returns &amp; <em>exchanges</em>', body: [['p', demo], ['h', '7-day returns'], ['p', 'Not the right size or colour? Return or exchange any unworn item with its tags within 7 days of delivery.'], ['h', 'how to return'], ['p', 'Write to us with your order number and the item you would like to return. We will arrange a pickup and process your exchange or refund once the item reaches us.'], ['h', 'refunds'], ['p', 'UPI refunds go back to the original UPI ID in 3–5 working days. Cash on Delivery refunds are sent by bank transfer to the account you share with us. Handling fees are non-refundable unless the order is cancelled before dispatch.']] },
  cod: { title: 'cash on <em>delivery</em>', body: [['p', demo], ['h', 'how it works'], ['p', 'Choose cash on delivery at checkout. Your order is confirmed straight away. When the parcel arrives, pay the delivery partner the amount shown on your order — in cash or by UPI.'], ['h', 'fees and limits'], ['p', 'A flat ₹49 handling fee is added to COD orders. COD is available for orders up to ₹25,000 and for most — but not all — PIN codes. If COD is not available for your PIN code, the checkout page tells you and you can pay with UPI instead.'], ['h', 'cancelling a COD order'], ['p', 'You can cancel until the order is packed. Nothing is charged because you have not paid yet.']] },
  privacy: { title: 'privacy <em>policy</em>', body: [['p', demo], ['h', 'what we store'], ['p', 'Your name, email, phone number, delivery addresses and order history, so we can deliver your orders and show them to you. Passwords are stored as salted scrypt hashes — we never see or store them in plain text.'], ['h', 'payments'], ['p', 'In this demo no card or bank details are collected. A UPI ID is stored with the order (shown masked) so refunds can be routed.'], ['h', 'your choices'], ['p', 'You can update or delete saved addresses any time from your account, and unsubscribe from our newsletter with one click.']] },
  terms: { title: 'terms of <em>use</em>', body: [['p', demo], ['h', 'orders'], ['p', 'An order is a request to buy; it is confirmed when you receive an order number. We may cancel orders affected by pricing or stock errors and will refund any payment in full.'], ['h', 'pricing'], ['p', 'All prices are in Indian rupees and include GST. Coupons cannot be combined and have their own minimum order values.'], ['h', 'content'], ['p', 'Product pictures on this site are illustrations created for the demo. Real products may vary slightly in colour and finish.']] },
};

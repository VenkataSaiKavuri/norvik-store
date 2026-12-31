// First-run data: catalogue, coupons, demo accounts, reviews and a month of sample orders.
// Everything here is SAMPLE data so the admin dashboard has something to show.
import { all, get, run, tx } from './db.js';
import { COUPONS, PRODUCTS, SIZE_SETS } from './catalog.js';
import { priceCart } from './pricing.js';
import { createOrder } from './orders.js';
import { STATUS_FLOW, STATUS_LABEL } from './orders.js';
import { hashPassword, slugify } from './util.js';

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rng = mulberry32(20261218);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const dt = (msAgo) => new Date(Date.now() - msAgo).toISOString().slice(0, 19).replace('T', ' ');

const REVIEWS = {
  apparel: [
    [5, 'Fits true to size', 'Ordered my usual size and it fits perfectly. The fabric feels far more premium than the price suggests.'],
    [5, 'Great quality', 'Stitching is neat and the colour looks exactly like the pictures. Already planning to buy a second one.'],
    [4, 'Very comfortable', 'Soft fabric and a good cut. Took a star off only because it creased a bit after the first wash.'],
    [5, 'Worth every rupee', 'Wore it to a family function and got compliments all evening. Delivery was quick too.'],
    [4, 'Good, but size up', 'Lovely material. I would go one size up if you like a relaxed fit — the cut is on the slimmer side.'],
    [3, 'Decent', 'Nice fabric and the colour is good, though I expected it to be a little thicker. Fit is accurate.'],
    [5, 'My new favourite', 'Washed it a few times and it has kept its shape and colour. Easy to style with almost everything.'],
  ],
  shoes: [
    [5, 'Comfortable from day one', 'No break-in period at all. I walked a whole day in them and my feet were fine.'],
    [4, 'Looks great', 'Clean design and the finish is excellent. Runs half a size small, so order up if you are in between.'],
    [5, 'Premium feel', 'The material and sole feel like something twice the price. Packaging was great as well.'],
    [4, 'Good value', 'Sturdy build and very easy to pair with jeans or chinos. Sole grips well on wet floors.'],
    [3, 'Nice but snug', 'Beautiful pair, but the toe box is narrow for me. Sizing up one size fixed it.'],
  ],
  acc: [
    [5, 'Beautiful finish', 'Looks and feels much more expensive than it is. Arrived well packed and works perfectly.'],
    [4, 'Great gift', 'Bought this as a gift and it was a hit. The quality is solid and it looks elegant.'],
    [5, 'Exactly as shown', 'Colour and finish match the photos. Very happy with the build quality.'],
    [4, 'Solid quality', 'Well made and comfortable to use every day. Would like a few more colour options.'],
    [3, 'Good, not perfect', 'Does the job well and looks smart. The packaging could be a bit better.'],
  ],
};
const REVIEWERS = ['Rishi K.', 'Nikhil S.', 'Dev P.', 'Kabir M.', 'Yash T.', 'Harsh V.', 'Tarun B.', 'Mohit R.', 'Sandeep N.', 'Arnav D.', 'Varun C.', 'Ishaan G.', 'Rahul J.', 'Aakash L.'];

const CUSTOMERS = [
  ['Arjun Mehta', 'Bengaluru', 'Karnataka', '560001'], ['Rohan Iyer', 'Chennai', 'Tamil Nadu', '600028'], ['Karthik Reddy', 'Hyderabad', 'Telangana', '500034'],
  ['Vikram Singh', 'New Delhi', 'Delhi', '110016'], ['Aditya Nair', 'Kochi', 'Kerala', '682016'], ['Siddharth Rao', 'Pune', 'Maharashtra', '411004'],
  ['Manish Gupta', 'Jaipur', 'Rajasthan', '302001'], ['Rahul Sharma', 'Mumbai', 'Maharashtra', '400050'], ['Imran Khan', 'Kolkata', 'West Bengal', '700019'], ['Pranav Joshi', 'Ahmedabad', 'Gujarat', '380015'],
];

function addUser(name, email, password, role = 'customer', phone = '', daysAgo = 0) {
  const { salt, hash } = hashPassword(password);
  return run('INSERT INTO users (name, email, phone, pass_salt, pass_hash, role, created_at) VALUES (?,?,?,?,?,?,?)', name, email, phone, salt, hash, role, dt(daysAgo * 864e5)).lastInsertRowid;
}

export function seedAll() {
  tx(() => {
    // products ---------------------------------------------------------------
    PRODUCTS.forEach((p, i) => {
      const slug = slugify(p.name);
      const images = Array.from({ length: 8 }, (_, n) => `/img/p/${slug}/${n + 1}.jpg`);
      const created = p.badge === 'new' ? dt((3 + (i % 9)) * 864e5) : dt((40 + i * 9) * 864e5);
      run(`INSERT INTO products (slug, name, category, price, mrp, color, color_hex, color_family, size_type, sizes, fabric, fit, description, highlights, care, images, badge, stock, sold, tags, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        slug, p.name, p.category, p.price, p.mrp, p.color, p.color_hex, p.color_family, p.size_type, JSON.stringify(SIZE_SETS[p.size_type]), p.fabric, p.fit, p.description,
        JSON.stringify(p.highlights), p.care, JSON.stringify(images), p.badge, p.stock, p.sold, JSON.stringify(p.tags), created);
    });
    for (const c of COUPONS) run('INSERT INTO coupons (code, kind, value, min_order, max_discount, label) VALUES (?,?,?,?,?,?)', c.code, c.kind, c.value, c.min_order, c.max_discount, c.label);

    // accounts -----------------------------------------------------------------
    addUser('Store Admin', 'admin@norvik.com', 'admin123', 'admin', '9845000001', 90);
    const demo = addUser('Aarav Kumar', 'demo@norvik.com', 'demo123', 'customer', '9845012345', 45);
    run("INSERT INTO addresses (user_id, label, name, phone, line1, line2, city, state, pincode, is_default) VALUES (?,?,?,?,?,?,?,?,?,1)",
      demo, 'Home', 'Aarav Kumar', '9845012345', '12, 4th Cross, Indiranagar', 'Near Metro Station', 'Bengaluru', 'Karnataka', '560038');
    const people = [{ id: demo, name: 'Aarav Kumar', email: 'demo@norvik.com', phone: '9845012345', line1: '12, 4th Cross, Indiranagar', line2: 'Near Metro Station', city: 'Bengaluru', state: 'Karnataka', pincode: '560038' }];
    CUSTOMERS.forEach(([name, city, state, pincode], i) => {
      const email = `${name.toLowerCase().replace(' ', '.')}@example.com`, phone = String(9800000000 + 1234567 * (i + 3)).slice(0, 10);
      const id = addUser(name, email, 'customer123', 'customer', phone, 5 + i * 4);
      people.push({ id, name, email, phone, line1: `${10 + i * 7}, ${pick(['MG Road', 'Park Street', 'Lake View Layout', 'Civil Lines', 'Sector 5'])}`, line2: '', city, state, pincode });
    });

    // reviews ---------------------------------------------------------------------
    for (const p of all('SELECT id, category FROM products')) {
      const pool = p.category === 'footwear' ? REVIEWS.shoes : p.category === 'accessories' ? REVIEWS.acc : REVIEWS.apparel;
      const n = 3 + Math.floor(rng() * 3);
      const chosen = [...pool].sort(() => rng() - 0.5).slice(0, n);
      chosen.forEach((r, k) => run('INSERT INTO reviews (product_id, name, rating, title, body, created_at) VALUES (?,?,?,?,?,?)', p.id, REVIEWERS[(p.id * 3 + k) % REVIEWERS.length], r[0], r[1], r[2], dt((5 + Math.floor(rng() * 120)) * 864e5)));
      const a = get('SELECT AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE product_id = ?', p.id);
      run('UPDATE products SET rating = ?, rating_count = ? WHERE id = ?', Math.round(a.avg * 10) / 10, a.n, p.id);
    }

    // inbox + newsletter -------------------------------------------------------------
    run("INSERT INTO messages (name, email, subject, message, created_at) VALUES (?,?,?,?,?)", 'Sneha Pillai', 'sneha.p@example.com', 'Exchange for a different size', 'Hi, I ordered the Oxford shirt in M but it is a little tight. Can I exchange it for an L?', dt(2 * 864e5));
    run("INSERT INTO messages (name, email, subject, message, created_at) VALUES (?,?,?,?,?)", 'Rahul Verma', 'rahul.v@example.com', 'Bulk order for a wedding party', 'We need 12 linen shirts for a destination wedding in Goa. Do you offer a bulk discount?', dt(5 * 864e5));
    for (const e of ['kabir@example.com', 'ananya.s@example.com', 'dev.patel@example.com', 'maya.r@example.com']) run('INSERT INTO subscribers (email, created_at) VALUES (?,?)', e, dt(Math.floor(rng() * 20) * 864e5));
    for (const id of [1, 5, 7]) run('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)', demo, id);

    seedOrders(people, demo);
    // sample orders consumed stock/sold counts — put the catalogue numbers back
    for (const p of PRODUCTS) run('UPDATE products SET stock = ?, sold = ? WHERE slug = ?', p.stock, p.sold, slugify(p.name));
  });
}

function seedOrders(people, demoId) {
  const prods = all('SELECT * FROM products WHERE stock > 5');
  const make = (person, { daysAgo, force } = {}) => {
    const lines = [];
    const n = 1 + (rng() < 0.45 ? 1 : 0) + (rng() < 0.15 ? 1 : 0);
    while (lines.length < n) {
      const p = pick(prods);
      if (lines.some((l) => l.id === p.id)) continue;
      lines.push({ id: p.id, size: pick(JSON.parse(p.sizes)), qty: rng() < 0.1 ? 2 : 1 });
    }
    const method = force?.method || (rng() < 0.62 ? 'UPI' : 'COD');
    const delivery = rng() < 0.12 ? 'express' : 'standard';
    const address = { name: person.name, phone: person.phone, email: person.email, line1: person.line1, line2: person.line2, city: person.city, state: person.state, pincode: person.pincode };
    const pricing = priceCart({ items: lines, coupon: rng() < 0.25 ? pick(['WELCOME10', 'FLAT300', 'FREESHIP']) : '', delivery, method, pincode: person.pincode });
    const age = daysAgo ?? rng() * 30;
    const created = new Date(Date.now() - age * 864e5).toISOString();
    const first = person.name.split(' ')[0].toLowerCase();
    const upi = method === 'UPI' ? `${first}@${pick(['okaxis', 'ybl', 'paytm', 'oksbi'])}` : '';
    const orderNo = createOrder({ userId: person.id, address, pricing, method, paymentStatus: method === 'UPI' ? 'PAID' : 'PENDING', paymentRef: method === 'UPI' ? 'NP' + Math.floor(rng() * 1e9).toString(36).toUpperCase() : '', upiId: upi, createdAt: created });

    // move it along the status flow according to its age
    let target;
    if (force?.status) target = force.status;
    else if (age >= 8) target = rng() < 0.9 ? 'delivered' : 'cancelled';
    else if (age >= 5) target = pick(['delivered', 'delivered', 'out_for_delivery', 'shipped']);
    else if (age >= 3) target = pick(['shipped', 'shipped', 'packed']);
    else if (age >= 1) target = pick(['packed', 'confirmed', 'confirmed']);
    else target = pick(['placed', 'placed', 'confirmed']);
    const idx = Math.max(0, STATUS_FLOW.indexOf(target === 'cancelled' ? 'confirmed' : target));
    const span = age * 864e5;
    const history = STATUS_FLOW.slice(0, idx + 1).map((s, k) => ({ status: s, at: new Date(new Date(created).getTime() + (span * k) / (idx + 1)).toISOString(), note: s === 'placed' ? (method === 'COD' ? 'Order placed — pay on delivery' : 'Order placed — payment received') : STATUS_LABEL[s] }));
    let status = target, pay = method === 'UPI' ? 'PAID' : 'PENDING';
    if (target === 'cancelled') { history.push({ status: 'cancelled', at: new Date(new Date(created).getTime() + span * 0.6).toISOString(), note: 'Cancelled by customer' }); pay = method === 'UPI' ? 'REFUNDED' : 'VOID'; }
    if (target === 'delivered' && method === 'COD') pay = 'PAID';
    run('UPDATE orders SET status = ?, payment_status = ?, history = ?, updated_at = ? WHERE order_no = ?', status, pay, JSON.stringify(history), history[history.length - 1].at, orderNo);
  };
  for (let i = 0; i < 42; i++) make(pick(people.slice(1)));
  make(people[0], { daysAgo: 24, force: { method: 'UPI', status: 'delivered' } });
  make(people[0], { daysAgo: 4, force: { method: 'COD', status: 'shipped' } });
  make(people[0], { daysAgo: 0.2, force: { method: 'UPI', status: 'placed' } });
}

export function seedIfEmpty() {
  if (get('SELECT 1 AS x FROM users LIMIT 1')) return false;
  seedAll();
  return true;
}

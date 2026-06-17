/**
 * Catalog Expansion Part 1 — Apparel & Footwear
 * Adds 18 new EagleTech Golf-branded products:
 *   4 Golf Shoes (Footwear)
 *   6 Golf Polos & Tops (Apparel)
 *   5 Golf Pants & Shorts (Apparel)
 *   3 Outerwear (Apparel)
 */

exports.name = 'add_apparel_footwear_catalog';

exports.up = async (pool) => {
  await pool.query(`
    INSERT INTO products (name, slug, description, price_cents, price_usd, category, in_stock, featured, image_url, details)
    VALUES
      -- ── FOOTWEAR ─────────────────────────────────────────────────────────────

      ('EagleTech Tour Pro Spiked Golf Shoes',
       'eagletech-tour-pro-spiked-shoes',
       'Built for the serious golfer who demands maximum grip and all-day comfort. The Tour Pro features a waterproof leather upper, replaceable FastTwist 3.0 cleats, and a responsive midsole that absorbs impact on every hole. Reinforced toe cap and heel counter deliver the stability needed for a powerful, consistent swing.',
       12999, 129.99, 'footwear', true, false, '/images/placeholder.jpg',
       'Waterproof leather upper | FastTwist 3.0 replaceable cleats | Responsive cushioned midsole | Reinforced toe cap & heel counter | Available in White/Black and Black/Gold'),

      ('EagleTech Ace Spikeless Golf Shoes',
       'eagletech-ace-spikeless-shoes',
       'Versatile spikeless design that moves seamlessly from the course to the clubhouse. The Ace''s microfiber upper breathes in the heat while the nubbed outsole delivers reliable traction on any surface. Lightweight construction keeps your legs fresh for all 18 holes.',
       9999, 99.99, 'footwear', true, false, '/images/placeholder.jpg',
       'Breathable microfiber upper | Multi-directional nubbed spikeless outsole | Lightweight EVA midsole | Padded collar & tongue | Versatile on-and-off course styling'),

      ('EagleTech CloudWalk Waterproof Golf Shoes',
       'eagletech-cloudwalk-waterproof-shoes',
       'Never let wet conditions slow your game. CloudWalk''s 2-year waterproof warranty means your feet stay dry through dewy morning rounds and light rain alike. The cloud-foam insole provides plush cushioning on every step, while the premium leather upper molds to your foot for a custom-fit feel over time.',
       14999, 149.99, 'footwear', true, false, '/images/placeholder.jpg',
       '2-year waterproof guarantee | Premium full-grain leather upper | Cloud-foam cushioned insole | Wide toe box for natural comfort | Soft-spike compatible'),

      ('EagleTech Birdie Casual Golf Sneakers',
       'eagletech-birdie-casual-sneakers',
       'The Birdie blurs the line between performance footwear and everyday sneaker. A sleek knit upper delivers exceptional breathability and a sock-like fit, while the grippy rubber outsole handles both the fairway and the parking lot. The perfect shoe for 9 holes after work.',
       7999, 79.99, 'footwear', true, false, '/images/placeholder.jpg',
       'Knit stretch upper with sock-like fit | Low-profile rubber grip outsole | Memory foam insole | Pull-on loop heel | Athleisure-meets-golf styling'),

      -- ── GOLF POLOS & TOPS ─────────────────────────────────────────────────────

      ('EagleTech Performance Polo',
       'eagletech-performance-polo',
       'Our foundational performance polo engineered for the modern golfer. The four-way stretch fabric moves with your swing while moisture-wicking technology pulls sweat away from your skin. Flatlock seams eliminate chafing during long rounds, and a clean two-button placket keeps the look professional from first tee to 19th hole.',
       5499, 54.99, 'apparel', true, true, '/images/placeholder.jpg',
       '4-way stretch fabric | Moisture-wicking technology | UPF 30+ sun protection | Flatlock seams | 2-button placket | Available in 6 colors | Machine washable'),

      ('EagleTech DryFit Quarter-Zip Pullover',
       'eagletech-dryfit-quarter-zip',
       'Ideal for cool mornings and late-afternoon rounds, the DryFit Quarter-Zip layers effortlessly over any polo. The full four-way stretch fabric never restricts your backswing, and the raised mock collar blocks wind without feeling bulky. A discreet zippered chest pocket secures a scorecard or phone.',
       6999, 69.99, 'apparel', true, false, '/images/placeholder.jpg',
       '4-way stretch performance fabric | Moisture-wicking | Raised mock collar | Quarter-zip with gold pull | Chest zip pocket | Raglan sleeves for mobility | Slim athletic fit'),

      ('EagleTech Ventilated Mesh Polo',
       'eagletech-ventilated-mesh-polo',
       'Hot-weather performance at its best. Strategic open-mesh panels across the back and underarms create a natural airflow system that keeps you cool when temperatures rise. The jacquard body fabric holds its shape even after repeated washing, so you always look sharp on the course.',
       4999, 49.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Open-mesh ventilation panels | Jacquard performance body fabric | Moisture-wicking | Self-fabric collar | 3-button placket | Stay-tucked elongated hem | Machine washable'),

      ('EagleTech Tour Stripe Polo',
       'eagletech-tour-stripe-polo',
       'Classic tour-inspired styling meets modern performance fabric. The Tour Stripe''s engineered stripe pattern is woven directly into the fabric — it won''t fade or crack. Soft-touch polyester-cotton blend feels great against skin and breathes naturally. Ideal for the golfer who wants a traditional look with contemporary comfort.',
       5999, 59.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Woven stripe pattern | Polyester-cotton blend | Moisture-wicking | Soft-touch finish | Classic fit | 3-button placket | Embroidered eagle logo at chest | Available in 4 color combos'),

      ('EagleTech Long Sleeve UV Protection Polo',
       'eagletech-long-sleeve-uv-polo',
       'Full-arm sun protection without sacrificing style or performance. UPF 50+ rated fabric blocks over 98% of UV rays on long, sun-exposed rounds. The thumbhole cuffs keep sleeves in place during your swing and can be folded back when conditions cool down. Lightweight enough to feel like a second skin.',
       6499, 64.99, 'apparel', true, false, '/images/placeholder.jpg',
       'UPF 50+ rated fabric | Thumbhole cuffs | 4-way stretch | Moisture-wicking | Flatlock seams | Polo collar with 3-button placket | Slim athletic fit'),

      ('EagleTech Classic Mock Neck',
       'eagletech-classic-mock-neck',
       'Refined and ready for any occasion. The Classic Mock Neck''s clean silhouette transitions effortlessly from the first tee to the clubhouse bar. Premium smooth-knit performance fabric resists wrinkles and holds its color wash after wash. The subtle EagleTech eagle embroidery at the chest is the only branding you''ll need.',
       5999, 59.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Smooth-knit performance fabric | Mock neck collar | Wrinkle-resistant | Moisture-wicking | Embroidered eagle logo | Clean back construction | Available in White, Navy, Black, Dark Green'),

      -- ── GOLF PANTS & SHORTS ────────────────────────────────────────────────────

      ('EagleTech FlexFit Golf Pants',
       'eagletech-flexfit-golf-pants',
       'Full-round comfort from the practice range to the back nine. FlexFit''s bi-stretch fabric moves in every direction so your swing is never restricted. A flat-front design and slim tapered leg deliver a modern athletic profile, while the water-resistant finish sheds light moisture from dewy fairways.',
       7499, 74.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Bi-stretch fabric | Flat-front waistband | Slim tapered leg | Water-resistant finish | 4 pockets | Gripper waistband | Available in Gray, Black, Tan, Navy'),

      ('EagleTech Performance Golf Shorts',
       'eagletech-performance-shorts',
       'Summer-ready shorts built for unrestricted movement. The lightweight stretch fabric breathes in the heat while a hidden stretch waistband adjusts to your comfort. A 10-inch inseam hits at the right point on the leg for a clean, professional look that meets most club dress codes.',
       4999, 49.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Lightweight stretch fabric | 10" inseam | Hidden stretch waistband | Moisture-wicking | 4 pockets including tee pocket | Water-resistant | Available in 5 colors'),

      ('EagleTech Tour Jogger Pants',
       'eagletech-tour-jogger-pants',
       'Modern jogger styling meets golf-course performance. Tapered from hip to ankle with a relaxed seat and thighs, the Tour Jogger eliminates the stiff feeling of traditional golf pants. Soft brushed interior feels great on cooler days, and the drawstring waist provides a customized fit without a belt.',
       6499, 64.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Tapered jogger cut | Drawstring waist | Brushed interior for warmth | 4-way stretch | Zip ankle closure | Side and back pockets | Available in Black, Charcoal, Dark Green'),

      ('EagleTech Stretch Chino Golf Pants',
       'eagletech-stretch-chino-pants',
       'The versatile chino that belongs in every golfer''s rotation. A cotton-stretch blend gives the look of a classic chino with the performance of dedicated golf trousers. The clean flat-front design and subtle EagleTech tab at the waistband keep things polished without being stuffy.',
       6999, 69.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Cotton-stretch blend | Flat front | Belt loop waistband with EagleTech tab | 4 pockets | Wrinkle-resistant | Clean press front crease | Available in Khaki, Navy, Olive, Black'),

      ('EagleTech Lightweight Summer Shorts',
       'eagletech-lightweight-summer-shorts',
       'When the temperature climbs, these ultra-lightweight shorts keep you playing in comfort. An 11-inch inseam provides extra coverage without excess bulk, and quick-dry fabric means a post-round shower won''t leave you waiting around. Minimal branding and a classic silhouette work on and off the course.',
       4499, 44.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Ultra-lightweight quick-dry fabric | 11" inseam | Elastic-back waistband | Moisture-wicking | UPF 30+ | Side and back pockets | Available in Khaki, White, Light Gray, Blue'),

      -- ── OUTERWEAR ──────────────────────────────────────────────────────────────

      ('EagleTech WindShield Half-Zip Jacket',
       'eagletech-windshield-half-zip',
       'Block the wind without breaking your rhythm. The WindShield''s durable wind-resistant shell is bonded to a soft fleece lining that adds just enough warmth for breezy days. Packable enough to fit in your golf bag side pocket, so you''re never caught off guard by changing conditions on the back nine.',
       8999, 89.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Wind-resistant shell | Bonded fleece lining | Half-zip entry | Packable into own pocket | Stretch panels at shoulders | Zip hand pockets | Adjustable hem | Embroidered eagle logo'),

      ('EagleTech RainGuard Waterproof Jacket',
       'eagletech-rainguard-waterproof-jacket',
       'Don''t let rain send you to the clubhouse early. The RainGuard''s fully seam-sealed waterproof construction with DWR coating keeps water out while breathable fabric lets moisture escape from within. Underarm venting prevents overheating during your swing, and a packable hood tucks away when skies clear.',
       11999, 119.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Fully seam-sealed waterproof | DWR coating | Breathable membrane | Underarm zip vents | Packable hood | Adjustable cuffs and hem | Zip hand pockets | Chest pocket | Packable design'),

      ('EagleTech Fleece-Lined Golf Vest',
       'eagletech-fleece-lined-vest',
       'Core warmth without restricting arm movement — the mark of a well-designed golf vest. The Fleece-Lined Vest''s soft interior traps body heat efficiently while the sleeveless cut allows your full swing to develop unimpeded. Two zippered hand pockets keep valuables secure and provide convenient hand warmers on cold mornings.',
       7499, 74.99, 'apparel', true, false, '/images/placeholder.jpg',
       'Fleece interior lining | Wind-resistant shell | Full-zip closure with baffled chin guard | 2 zip hand pockets | Elastic back hem for mobility | Lightweight packable design | Dark green with gold accents')

    ON CONFLICT (slug) DO NOTHING;
  `);

  console.log('✓ Added 18 new apparel & footwear products (catalog expansion Part 1)');
};

exports.down = async (pool) => {
  await pool.query(`
    DELETE FROM products WHERE slug IN (
      'eagletech-tour-pro-spiked-shoes',
      'eagletech-ace-spikeless-shoes',
      'eagletech-cloudwalk-waterproof-shoes',
      'eagletech-birdie-casual-sneakers',
      'eagletech-performance-polo',
      'eagletech-dryfit-quarter-zip',
      'eagletech-ventilated-mesh-polo',
      'eagletech-tour-stripe-polo',
      'eagletech-long-sleeve-uv-polo',
      'eagletech-classic-mock-neck',
      'eagletech-flexfit-golf-pants',
      'eagletech-performance-shorts',
      'eagletech-tour-jogger-pants',
      'eagletech-stretch-chino-pants',
      'eagletech-lightweight-summer-shorts',
      'eagletech-windshield-half-zip',
      'eagletech-rainguard-waterproof-jacket',
      'eagletech-fleece-lined-vest'
    );
  `);
};

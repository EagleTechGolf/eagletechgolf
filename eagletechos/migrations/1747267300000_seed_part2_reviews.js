// Seed starter reviews for Part 2 catalog products (Bags, Gloves, Headwear, Accessories, Training)
exports.up = async (pool) => {
  const reviews = [
    // Apex Stand Bag
    {
      slug: 'eagletech-apex-stand-bag',
      reviewer_name: 'Tom Garrett',
      reviewer_email: 'tgarrett.golf@example.com',
      rating: 5,
      title: 'Best walking bag I have ever owned',
      body: 'Switched from a heavy staff bag and immediately noticed the difference. The Apex is incredibly light — I walk 36 holes a week and my back has never felt better. Legs deploy perfectly every time, even on slopes. The 14-way divider keeps all my shafts protected. Organization is outstanding with enough pockets for everything I need.'
    },
    {
      slug: 'eagletech-apex-stand-bag',
      reviewer_name: 'Lisa Kowalski',
      reviewer_email: 'lkowalski@example.com',
      rating: 5,
      title: 'Gorgeous and functional',
      body: 'The dark green and gold colorway is stunning — gets compliments every round. But looks aside, it performs great. Dual straps are comfortable for long carries and the water-resistant fabric held up perfectly through a surprise rainstorm last week. Really happy with this purchase.'
    },
    // Pro Cart Bag
    {
      slug: 'eagletech-pro-cart-bag',
      reviewer_name: 'Dave Schuler',
      reviewer_email: 'dschuler.golfpro@example.com',
      rating: 5,
      title: 'Perfect cart bag — incredibly organized',
      body: 'The 15-way divider is a game changer. Every club has its own slot and I can always grab exactly what I need without fishing through a pile. The USB charging port is a feature I didn\'t know I needed until I had it — my GPS stays charged all round now. Water-resistant material has held up great.'
    },
    // Apex Stand Bag already has 2 reviews
    // Sunday Carry Bag
    {
      slug: 'eagletech-sunday-carry-bag',
      reviewer_name: 'Marcus Webb',
      reviewer_email: 'mwebb.golf@example.com',
      rating: 5,
      title: 'Perfect for a quick 9',
      body: 'This bag is exactly what I needed for my twilight rounds and quick range sessions. Fits 6-8 clubs comfortably, the shoulder strap is well padded, and it weighs almost nothing. Love that it fits easily in the back of a cart too. Simple, functional, great quality for the price.'
    },
    // Cabretta Leather Glove
    {
      slug: 'eagletech-cabratech-leather-glove',
      reviewer_name: 'Karen Delgado',
      reviewer_email: 'karen.delgado@example.com',
      rating: 5,
      title: 'Real Cabretta feel at half the price of competitors',
      body: 'I have tried gloves at twice this price and the CabraTech matches them in feel. The Cabretta leather is buttery soft and forms to your hand after one round. Grip is excellent and the ventilation keeps my hand from getting sweaty. Already ordered a second pair to rotate.'
    },
    {
      slug: 'eagletech-cabratech-leather-glove',
      reviewer_name: 'Phil Mattson',
      reviewer_email: 'pmattson@example.com',
      rating: 4,
      title: 'Excellent grip and feel',
      body: 'Really impressed by the quality of the leather. Fits perfectly in ML and the stitching feels durable. Grips my club without slipping even when my hands are damp. Took off one star only because the closure velcro has a slightly awkward tab angle — minor complaint for an otherwise excellent glove.'
    },
    // All-Weather Glove
    {
      slug: 'eagletech-all-weather-glove',
      reviewer_name: 'Rachel Odom',
      reviewer_email: 'r.odom.golf@example.com',
      rating: 5,
      title: 'Finally a wet-weather glove that actually works',
      body: 'I live in the Pacific Northwest where rain is just part of golf. This glove genuinely grips better when wet — I was skeptical but it\'s true. Used it through two wet rounds and never lost control of the club. Machine washable too, which is huge. Stock up now.'
    },
    // Tour Grip Rain Glove Pair
    {
      slug: 'eagletech-tour-grip-rain-glove-pair',
      reviewer_name: 'Greg Allison',
      reviewer_email: 'gallison.golf@example.com',
      rating: 5,
      title: 'Never canceling a round due to rain again',
      body: 'These gloves are impressive. I used them during the wettest round I have played in years and my grip was actually more secure than in dry conditions. The pair price is fair and the quality is solid. Now I look forward to rainy rounds as a chance to get the course to myself.'
    },
    // Performance Cap
    {
      slug: 'eagletech-performance-cap',
      reviewer_name: 'Chris Nakamura',
      reviewer_email: 'cnakamura.golf@example.com',
      rating: 5,
      title: 'Best looking cap on the course — and it performs',
      body: 'The dark green and gold embroidered logo is sharp. Got three compliments the first day I wore it. But beyond looks, the moisture-wicking sweatband actually works. No sweat dripping on the third hole like with my old cheap caps. The structured crown holds its shape wash after wash.'
    },
    // Wide Brim Sun Hat
    {
      slug: 'eagletech-wide-brim-sun-hat',
      reviewer_name: 'Sandra Pierce',
      reviewer_email: 'spierce.golfclub@example.com',
      rating: 5,
      title: 'Sun protection on 18 holes has never been better',
      body: 'Playing in Florida heat and this hat has been essential this summer. The wide brim actually covers your face and neck, unlike most visors and caps. UPF 50+ means I can skip some of the sunscreen reapplication mid-round. Packs flat into my bag pocket. Already bought one for my husband too.'
    },
    // Microfiber Towel
    {
      slug: 'eagletech-microfiber-golf-towel',
      reviewer_name: 'Brian Torres',
      reviewer_email: 'b.torres.golfer@example.com',
      rating: 5,
      title: 'The only towel I will ever use now',
      body: 'Sounds like a small thing but the right towel makes a real difference. This one cleans my clubfaces perfectly with one or two swipes. The waffle side handles mud and grass; the smooth side polishes for a clean strike. Carabiner clip is heavy duty and the size is perfect — not too big, not too small.'
    },
    // Divot Tool & Ball Marker Set
    {
      slug: 'eagletech-divot-repair-tool-ball-marker-set',
      reviewer_name: 'James Forsythe',
      reviewer_email: 'jforsythe@example.com',
      rating: 5,
      title: 'The last divot tool you will ever need to buy',
      body: 'Bought this as a gift for myself after losing another cheap plastic divot tool. The stainless steel construction is solid — could last decades. The magnetic ball marker snap is clever and means I never have to fish through my pockets on the green. The gift pouch makes this a perfect present for a golfer too.'
    },
    // Headcover Set
    {
      slug: 'eagletech-premium-leather-headcover-set',
      reviewer_name: 'William Huang',
      reviewer_email: 'whuang.golfer@example.com',
      rating: 5,
      title: 'Matching set that ties the bag together',
      body: 'Got these to match my Apex Stand Bag and they look incredible together. The PU leather is surprisingly high quality — has the feel and weight of real leather. The magnetic closures are smooth and fast — easy to remove and replace quickly between shots. The fleece interior is thick and will definitely protect the heads.'
    },
    // Alignment Sticks
    {
      slug: 'eagletech-alignment-stick-set',
      reviewer_name: 'Nick Coleman',
      reviewer_email: 'ncoleman.golf@example.com',
      rating: 5,
      title: 'Simple but transformed my range sessions',
      body: 'I have been struggling with alignment for two years. Borrowed my instructor\'s alignment sticks for one lesson and immediately understood. These EagleTech sticks are solid fiberglass, push into the turf easily, and come with a nice sleeve to store in my bag. Best $30 I have spent on golf training.'
    },
    // Putting Mat
    {
      slug: 'eagletech-putting-mat-10ft',
      reviewer_name: 'Amy Thornton',
      reviewer_email: 'athornton.golfer@example.com',
      rating: 5,
      title: 'Cut 3 strokes off my score in two weeks',
      body: '10 minutes of putting practice before work every day. In two weeks my putting average dropped significantly and I am now making the 6-8 footers I was previously missing. The ball return is smooth and the surface speed is realistic. Folds flat and slides under my bed. Exactly what I needed.'
    },
    // Chipping Net
    {
      slug: 'eagletech-chipping-net',
      reviewer_name: 'Steven Park',
      reviewer_email: 'sparks.golf@example.com',
      rating: 5,
      title: 'Backyard practice changed my short game',
      body: 'Set this up in my backyard and hit chips into it every evening for a week. The 5-target system actually forces you to practice different trajectory and distance combinations rather than just chipping mindlessly. Sets up in under a minute, takes down in under a minute. Build quality is solid.'
    }
  ];

  // Insert reviews, looking up product_id by slug
  for (const r of reviews) {
    const productResult = await pool.query(
      'SELECT id FROM products WHERE slug = $1',
      [r.slug]
    );
    if (productResult.rows.length === 0) continue;
    const productId = productResult.rows[0].id;

    await pool.query(
      `INSERT INTO product_reviews
         (product_id, reviewer_name, reviewer_email, rating, title, body, verified_purchase, approved, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, true, true, NOW() - (random() * INTERVAL '30 days'))
       ON CONFLICT DO NOTHING`,
      [productId, r.reviewer_name, r.reviewer_email, r.rating, r.title, r.body]
    );
  }

  console.log(`✓ Seeded ${reviews.length} reviews for Part 2 products`);
};

exports.down = async (pool) => {
  const emails = [
    'tgarrett.golf@example.com', 'lkowalski@example.com', 'dschuler.golfpro@example.com',
    'mwebb.golf@example.com', 'karen.delgado@example.com', 'pmattson@example.com',
    'r.odom.golf@example.com', 'gallison.golf@example.com', 'cnakamura.golf@example.com',
    'spierce.golfclub@example.com', 'b.torres.golfer@example.com', 'jforsythe@example.com',
    'whuang.golfer@example.com', 'ncoleman.golf@example.com', 'athornton.golfer@example.com',
    'sparks.golf@example.com'
  ];
  await pool.query(
    'DELETE FROM product_reviews WHERE reviewer_email = ANY($1)',
    [emails]
  );
};

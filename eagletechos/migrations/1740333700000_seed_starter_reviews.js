exports.up = async (pool) => {
  // Get product IDs for the top products
  const productsResult = await pool.query(`
    SELECT id, slug FROM products
    WHERE slug IN ('eagle-pro-driver', 'premium-golf-bag', 'eagle-performance-polo')
  `);

  const products = {};
  productsResult.rows.forEach(p => {
    products[p.slug] = p.id;
  });

  // Seed 5 realistic reviews for top products
  await pool.query(`
    INSERT INTO product_reviews (product_id, reviewer_name, reviewer_email, rating, title, body, verified_purchase, approved, created_at)
    VALUES
      -- Eagle Pro Driver reviews (2 reviews)
      (
        $1,
        'Mike Thompson',
        'mike.t@example.com',
        5,
        'Best driver I''ve owned in 10 years',
        'Switched from my old TaylorMade to this Eagle Pro Driver and immediately noticed 15+ yards on my drives. The adjustable loft is a game-changer - I can dial in my launch angle perfectly. The sound at impact is pure and satisfying. Carbon face feels responsive and forgiving on off-center hits. Worth every penny!',
        true,
        true,
        NOW() - INTERVAL '14 days'
      ),
      (
        $1,
        'Sarah Johnson',
        'sarah.johnson@example.com',
        5,
        'Long and forgiving - perfect combo',
        'I was skeptical about trying a new brand, but the Eagle Pro exceeded expectations. The 460cc head is incredibly forgiving on mishits, which has definitely helped my confidence off the tee. Added about 10-12 yards to my average drive. The shaft options were great - went with stiff flex and it''s perfect for my swing speed.',
        true,
        true,
        NOW() - INTERVAL '8 days'
      ),

      -- Premium Golf Bag reviews (2 reviews)
      (
        $2,
        'David Martinez',
        'dmartinez@example.com',
        5,
        'Perfect walking bag - lightweight and organized',
        'This bag has everything I need for walking the course. The 14-way divider keeps my clubs perfectly organized and prevents shaft damage. Legs deploy smoothly and stay stable even on slopes. The cooler pocket is a nice touch for hot summer rounds. Only 5 pounds empty - my back thanks me. Highly recommend for walkers!',
        true,
        true,
        NOW() - INTERVAL '21 days'
      ),
      (
        $2,
        'Jennifer Lee',
        'jlee.golf@example.com',
        4,
        'Great quality, tons of storage',
        'Really impressed with the build quality - zippers are heavy-duty and stitching looks solid. Plenty of pockets for balls, tees, rangefinder, snacks, etc. The water-resistant material saved my gear during a surprise rain shower last week. Only minor complaint is the cooler pocket is a bit small, but that''s being picky. Overall excellent value for the price!',
        true,
        true,
        NOW() - INTERVAL '5 days'
      ),

      -- Eagle Performance Polo review (1 review)
      (
        $3,
        'Robert Chen',
        'rchen@example.com',
        5,
        'Most comfortable polo I''ve played in',
        'I own a lot of golf polos from various brands, and this Eagle Performance Polo is now my go-to. The moisture-wicking actually works - stayed dry through a humid 36-hole day. The fit is modern without being too tight, and the fabric has just enough stretch for a full swing. UPF 50+ is great for sun protection. Ordered two more after wearing the first one. Dark green with gold logo looks sharp too!',
        true,
        true,
        NOW() - INTERVAL '11 days'
      )
  `, [products['eagle-pro-driver'], products['premium-golf-bag'], products['eagle-performance-polo']]);

  console.log('✓ Seeded 5 starter reviews for top products (all approved)');
};

exports.down = async (pool) => {
  await pool.query(`
    DELETE FROM product_reviews WHERE reviewer_email IN (
      'mike.t@example.com',
      'sarah.johnson@example.com',
      'dmartinez@example.com',
      'jlee.golf@example.com',
      'rchen@example.com'
    );
  `);
};

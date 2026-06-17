exports.up = async (pool) => {
  // Add 7 new premium products: 4 headwear + 3 layering pieces
  await pool.query(`
    INSERT INTO products (name, slug, description, price_cents, price_usd, category, in_stock, featured, image_url, details)
    VALUES
      -- Headwear (4 products)
      ('Eagle Tour Cap', 'eagle-tour-cap', 'Classic performance golf cap with moisture-wicking sweatband and structured crown. Premium embroidered EagleTech eagle logo on front. Adjustable snapback closure fits all head sizes. Breathable construction keeps you cool in warm conditions. Curved brim provides optimal sun protection without limiting visibility.', 2999, 29.99, 'apparel', true, true, '/images/placeholder.jpg', 'Features: Moisture-wicking fabric, structured 6-panel crown, embroidered eagle logo, adjustable snapback, breathable mesh backing, curved brim, UPF 30+ sun protection'),

      ('Elite Performance Visor', 'elite-performance-visor', 'Lightweight performance visor designed for hot weather play. Wide curved brim shields face and eyes from intense sun. Premium moisture-wicking sweatband keeps forehead dry throughout your round. Hook-and-loop closure ensures secure, customized fit. Low-profile design won''t interfere with your swing.', 2799, 27.99, 'apparel', true, false, '/images/placeholder.jpg', 'Features: Lightweight construction, wide curved brim, moisture-wicking sweatband, adjustable hook-and-loop closure, low-profile design, UPF 40+ protection, available in white/navy/dark green'),

      ('Rope Snapback Hat', 'rope-snapback-hat', 'Modern rope snapback hat combines classic style with performance features. Premium rope detail accents the curved brim for distinctive look. Moisture-wicking fabric keeps you comfortable. Structured front panels with mesh back provide superior ventilation. Embroidered EagleTech Golf logo in gold thread.', 3299, 32.99, 'apparel', true, true, '/images/placeholder.jpg', 'Features: Rope brim detail, moisture-wicking front panels, mesh trucker back, gold embroidered logo, adjustable snapback, structured fit, UPF 35+ protection'),

      ('Performance Bucket Hat', 'performance-bucket-hat', 'Trendy performance bucket hat offers 360-degree sun protection. Water-resistant fabric repels light rain and morning dew. Packable design folds easily into golf bag pocket. Breathable construction with ventilation eyelets. Premium dark green color with subtle gold EagleTech branding.', 3499, 34.99, 'apparel', true, false, '/images/placeholder.jpg', 'Features: 360° brim protection, water-resistant fabric, packable design, ventilation eyelets, moisture-wicking sweatband, chin strap for windy conditions, UPF 50+ protection'),

      -- Layering Pieces (3 products)
      ('Quarter-Zip Pullover', 'quarter-zip-pullover', 'Premium performance quarter-zip pullover engineered for layering. Four-way stretch fabric allows unrestricted swing motion. Moisture-wicking technology keeps you dry and comfortable. Mock neck design provides extra warmth without bulk. Sleek dark green with gold zipper and subtle EagleTech logo on chest.', 7999, 79.99, 'apparel', true, true, '/images/placeholder.jpg', 'Features: Four-way stretch fabric, moisture-wicking, mock neck, quarter-zip with gold pull, raglan sleeves for mobility, flat-lock seams, fitted athletic cut, machine washable'),

      ('Fleece Midlayer Vest', 'fleece-midlayer-vest', 'Versatile fleece vest provides core warmth without restricting arm movement. Lightweight yet insulating fleece construction. Full-zip design allows easy temperature regulation. Side pockets secure valuables and hand warmers. Perfect for early morning rounds or layering between seasons.', 6999, 69.99, 'apparel', true, false, '/images/placeholder.jpg', 'Features: Lightweight fleece, full-zip closure with gold zipper, side zippered pockets, athletic fit, anti-pill fabric, embroidered logo, dark green with gold accents'),

      ('Performance Wind Shell', 'performance-wind-shell', 'Ultralight wind shell jacket shields from wind and light rain. Breathable fabric prevents overheating during active play. Packable design folds into integrated back pocket for easy storage. Underarm ventilation gussets enhance airflow. Water-resistant DWR coating repels moisture. Premium dark green with gold zipper and reflective accents.', 8499, 84.99, 'apparel', true, true, '/images/placeholder.jpg', 'Features: Wind and water-resistant DWR coating, packable into back pocket, underarm ventilation, adjustable hem and cuffs, chest pocket, reflective details, ultralight 2.5oz fabric')
    ON CONFLICT (slug) DO NOTHING;
  `);

  console.log('✓ Added 7 new premium products: 4 headwear + 3 layering pieces');
};

exports.down = async (pool) => {
  await pool.query(`
    DELETE FROM products WHERE slug IN (
      'eagle-tour-cap', 'elite-performance-visor', 'rope-snapback-hat', 'performance-bucket-hat',
      'quarter-zip-pullover', 'fleece-midlayer-vest', 'performance-wind-shell'
    );
  `);
};

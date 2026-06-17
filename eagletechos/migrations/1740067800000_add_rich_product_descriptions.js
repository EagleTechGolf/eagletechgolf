exports.up = async (pool) => {
  // Add rich, detailed descriptions for all 14 products
  const descriptions = [
    {
      slug: 'eagle-pro-driver',
      description: 'Professional grade titanium driver with 460cc head. Features advanced aerodynamic design for maximum distance and forgiveness. Adjustable loft sleeve allows 2° of customization. Carbon fiber crown redistributes weight for optimal launch conditions. Tour-proven performance trusted by professionals worldwide.'
    },
    {
      slug: 'precision-iron-set',
      description: 'Complete 7-piece forged iron set (7-PW) crafted from premium forged carbon steel. Progressive blade design optimizes performance through the set. Deep undercut cavity provides exceptional forgiveness on off-center hits. Tour-level workability with game-improvement benefits. Includes premium graphite shafts.'
    },
    {
      slug: 'tour-series-putter',
      description: 'Professional tour-grade putter with precision-milled 304 stainless steel face. High-MOI design delivers consistent roll and forgiveness. Tungsten weights in heel and toe increase stability. Premium Winn AVS grip for superior feel. Available in 33", 34", and 35" lengths.'
    },
    {
      slug: 'eagle-pro-golf-bag',
      description: 'Premium 14-way top golf bag with full-length dividers to protect club shafts. Features 9 pockets including insulated cooler pocket and velour-lined valuables pocket. Integrated dual strap system with ergonomic padding. Rain hood included. Durable water-resistant fabric construction.'
    },
    {
      slug: 'premium-golf-glove',
      description: 'Tour-quality Cabretta leather golf glove provides exceptional grip and durability. Breathable moisture-wicking design keeps hands dry in all conditions. Strategic perforations enhance ventilation. Reinforced palm patch extends lifespan. Available in sizes S-XXL in both left and right hand.'
    },
    {
      slug: 'performance-golf-balls',
      description: 'Advanced 3-piece construction optimized for distance and control. Urethane cover delivers tour-level spin around the greens. High-energy core maximizes ball speed for longer drives. Soft feel without sacrificing distance. Durable cover resists scuffs. Sold in dozen packs.'
    },
    {
      slug: 'microfiber-golf-towel',
      description: 'Ultra-absorbent microfiber golf towel removes dirt, moisture, and debris from clubs and balls. Premium waffle-weave pattern provides superior cleaning power. Durable metal grommet and clip for easy attachment to bag. Machine washable. Measures 16" x 24" for generous coverage.'
    },
    {
      slug: 'laser-rangefinder',
      description: 'Professional laser rangefinder with ±0.5 yard accuracy up to 1000 yards. Pin-seeking technology with vibration confirmation. Slope compensation calculates adjusted yardage for elevation changes (tournament legal mode available). Bright LCD display readable in all conditions. Includes premium carrying case.'
    },
    {
      slug: 'performance-golf-shirt',
      description: 'Premium performance polo crafted from moisture-wicking polyester blend. Four-way stretch fabric allows unrestricted swing motion. UPF 50+ sun protection shields from harmful UV rays. Anti-microbial treatment prevents odor. Modern athletic fit flatters all body types. Available in 6 colors.'
    },
    {
      slug: 'golf-pants',
      description: 'Technical golf pants engineered for comfort and performance. Water-resistant fabric repels morning dew and light rain. Stretch waistband and articulated knees provide unrestricted movement. Deep pockets secure valuables and tees. Wrinkle-resistant fabric maintains sharp appearance. Classic and athletic fits available.'
    },
    {
      slug: 'windbreaker-jacket',
      description: 'Lightweight windbreaker jacket shields from wind and light rain. Breathable fabric prevents overheating during active play. Adjustable cuffs and hem seal out elements. Packable design folds into integrated pocket. Underarm ventilation gussets enhance airflow. Available in 5 colors.'
    },
    {
      slug: 'leather-golf-belt',
      description: 'Premium full-grain leather golf belt with brushed nickel buckle. Genuine leather construction ensures durability and develops rich patina over time. Classic 1.5" width fits all standard belt loops. Available in black and brown. Sizes 32-44 in even increments.'
    },
    {
      slug: 'performance-golf-hat',
      description: 'Moisture-wicking performance cap with structured crown maintains shape. Curved brim provides sun protection without limiting visibility. Adjustable snapback closure fits most head sizes. Breathable mesh panels enhance ventilation. Embroidered EagleTech logo adds premium touch. Available in 4 colors.'
    },
    {
      slug: 'golf-visor',
      description: 'Lightweight performance visor ideal for hot weather play. Wide curved brim shields eyes and face from sun. Moisture-wicking sweatband keeps forehead dry. Adjustable hook-and-loop closure ensures secure fit. Low-profile design won\'t interfere with swing. Available in white, navy, and khaki.'
    }
  ];

  for (const product of descriptions) {
    await pool.query(
      'UPDATE products SET description = $1 WHERE slug = $2',
      [product.description, product.slug]
    );
  }

  console.log('✓ Added rich descriptions for all 14 products');
};

exports.down = async (pool) => {
  // Revert to short descriptions
  const shortDescriptions = [
    { slug: 'eagle-pro-driver', description: 'Professional grade titanium driver with 460cc head' },
    { slug: 'precision-iron-set', description: 'Complete 7-piece forged iron set' },
    { slug: 'tour-series-putter', description: 'Professional tour-grade putter' },
    { slug: 'eagle-pro-golf-bag', description: 'Premium 14-way top golf bag' },
    { slug: 'premium-golf-glove', description: 'Tour-quality Cabretta leather golf glove' },
    { slug: 'performance-golf-balls', description: 'Advanced 3-piece construction golf balls' },
    { slug: 'microfiber-golf-towel', description: 'Ultra-absorbent microfiber golf towel' },
    { slug: 'laser-rangefinder', description: 'Professional laser rangefinder with pin-seeking technology' },
    { slug: 'performance-golf-shirt', description: 'Premium moisture-wicking performance polo' },
    { slug: 'golf-pants', description: 'Technical golf pants with stretch waistband' },
    { slug: 'windbreaker-jacket', description: 'Lightweight windbreaker with water resistance' },
    { slug: 'leather-golf-belt', description: 'Premium full-grain leather golf belt' },
    { slug: 'performance-golf-hat', description: 'Moisture-wicking performance cap' },
    { slug: 'golf-visor', description: 'Lightweight performance visor' }
  ];

  for (const product of shortDescriptions) {
    await pool.query(
      'UPDATE products SET description = $1 WHERE slug = $2',
      [product.description, product.slug]
    );
  }
};

// Catalog Part 2: Golf Bags, Gloves, Headwear, Accessories, Training Aids — 20 new products
exports.up = async (pool) => {
  await pool.query(`
    INSERT INTO products (name, slug, description, price_cents, price_usd, category, in_stock, featured, image_url, details)
    VALUES
      -- Golf Bags (4 products)
      (
        'EagleTech Apex Stand Bag',
        'eagletech-apex-stand-bag',
        'Lightweight dual-strap stand bag engineered for walkers who demand organization and comfort. Fourteen-way full-length dividers protect every shaft. Integrated self-deploying legs stay stable on any slope. Five-star carry system with ergonomic shoulder padding eliminates fatigue across 18 holes.',
        18999, 189.99,
        'Bags',
        true, true,
        '/images/placeholder.jpg',
        'Features: 14-way full-length dividers, dual auto-deploy legs, 7 zippered pockets, insulated cooler pocket, velour valuables pocket, integrated dual-strap carry system, rain hood included, water-resistant fabric, 5.2 lbs'
      ),
      (
        'EagleTech Pro Cart Bag',
        'eagletech-pro-cart-bag',
        'Purpose-built cart bag with 15-way top divider for maximum club protection during cart rounds. Rotating cart strap passthrough keeps bag secure on any cart model. Massive 10-pocket layout includes a full-length apparel pocket and integrated USB charging port. Premium water-resistant construction handles unexpected weather.',
        15999, 159.99,
        'Bags',
        true, false,
        '/images/placeholder.jpg',
        'Features: 15-way top divider, rotating cart strap passthrough, 10 pockets including full-length apparel pocket, integrated USB charging port, water-resistant 600D polyester, cart bag trolley compatible, rain hood included, 7.8 lbs'
      ),
      (
        'EagleTech Sunday Carry Bag',
        'eagletech-sunday-carry-bag',
        'Ultra-minimalist Sunday bag designed for when you want to carry just the essentials. Six-club capacity keeps things light and moves fast. Single padded shoulder strap makes a quick 9-hole loop effortless. Durable canvas construction with a compact profile that fits easily in the back of any cart.',
        8999, 89.99,
        'Bags',
        true, false,
        '/images/placeholder.jpg',
        'Features: 6-club capacity, single padded shoulder strap, 3 accessory pockets, ball pocket with velcro closure, tee holder, lightweight canvas construction, 1.8 lbs'
      ),
      (
        'EagleTech Travel Cover',
        'eagletech-travel-cover',
        'Heavy-duty travel cover protects your clubs through the rigors of airline travel. Thick foam padding lines the hood to absorb impact. Oversized main compartment fits stand bags and cart bags. TSA-friendly combination lock built-in. Smooth-rolling inline skate wheels make navigating terminals effortless.',
        7999, 79.99,
        'Bags',
        true, false,
        '/images/placeholder.jpg',
        'Features: Heavy-duty 1680D nylon shell, thick foam hood padding, oversized main compartment fits most bag styles, inline skate wheels, telescoping handle, built-in TSA combination lock, external shoe pocket, 6.5 lbs'
      ),

      -- Golf Gloves (3 products)
      (
        'EagleTech CabraTech Leather Golf Glove',
        'eagletech-cabratech-leather-glove',
        'Premium Cabretta leather construction delivers the tour-level feel and grip serious golfers demand. Perforated palm and fingers enhance breathability on warm-weather rounds. Lycra finger gussets flex with your hand for no-restriction movement. Reinforced thumb and palm extend wear life significantly versus standard gloves.',
        2499, 24.99,
        'Gloves',
        true, false,
        '/images/placeholder.jpg',
        'Features: AAA Cabretta leather palm and fingers, perforated back for ventilation, Lycra finger gussets, reinforced thumb and palm patch, velcro closure tab, available in S/M/ML/L/XL, left and right hand versions'
      ),
      (
        'EagleTech All-Weather Golf Glove',
        'eagletech-all-weather-glove',
        'Synthetic microfiber construction that grips tighter when wet — the ultimate foul-weather companion. Moisture-wicking inner lining keeps your hand dry from the inside out. Soft, supple feel mimics leather without sacrificing performance in rain or humidity. Machine washable for easy maintenance.',
        1999, 19.99,
        'Gloves',
        true, false,
        '/images/placeholder.jpg',
        'Features: Synthetic microfiber palm (grips better when wet), moisture-wicking inner lining, four-way stretch back, machine washable, consistent performance in heat/cold/rain, available S/M/ML/L/XL, left and right hand versions'
      ),
      (
        'EagleTech Tour Grip Rain Glove (Pair)',
        'eagletech-tour-grip-rain-glove-pair',
        'Sold as a pair specifically engineered for wet-weather play. Proprietary TourGrip textile increases friction with moisture on the grip — rain activates the grip rather than defeating it. Both gloves feature a seamless palm for uninterrupted feel. Essential gear for golfers who don''t let weather cancel a round.',
        3499, 34.99,
        'Gloves',
        true, false,
        '/images/placeholder.jpg',
        'Features: Sold as pair (both hands), proprietary TourGrip wet-activation textile, seamless palm, full-finger construction for maximum coverage, non-slip wrist band, available S/M/ML/L/XL'
      ),

      -- Headwear (4 products)
      (
        'EagleTech Performance Cap',
        'eagletech-performance-cap',
        'Structured six-panel performance cap built for all-day wear on the course. Moisture-wicking sweatband keeps your focus on your game, not the heat. Curved brim provides optimal eye protection without blocking your line of sight. Embroidered gold EagleTech eagle logo on a clean dark green front panel.',
        2999, 29.99,
        'Headwear',
        true, true,
        '/images/placeholder.jpg',
        'Features: Structured 6-panel crown, moisture-wicking sweatband, curved brim, embroidered eagle logo in gold thread, adjustable snapback, breathable mesh back panels, UPF 30+ protection, one-size fits most'
      ),
      (
        'EagleTech Wide Brim Sun Hat',
        'eagletech-wide-brim-sun-hat',
        'Full-brim sun hat with 3-inch brim offers maximum UV protection for long days on sun-exposed courses. Lightweight Supplex nylon stays cool and packs flat for easy travel. Moisture-wicking inner headband and chin cord keep it secured on breezy days. UPF 50+ rated for serious sun protection.',
        3499, 34.99,
        'Headwear',
        true, false,
        '/images/placeholder.jpg',
        'Features: 3-inch full brim, UPF 50+ Supplex nylon, moisture-wicking inner headband, adjustable chin cord, packable crushable design, ventilation grommets, available in S/M and L/XL'
      ),
      (
        'EagleTech Snapback Logo Hat',
        'eagletech-snapback-logo-hat',
        'Bold lifestyle snapback that takes your game off the course. Flat brim and structured crown create a modern silhouette. Premium gold chenille EagleTech Golf wordmark on a dark green front panel. Cotton/polyester blend delivers all-day comfort whether you''re at the range or out for lunch.',
        2799, 27.99,
        'Headwear',
        true, false,
        '/images/placeholder.jpg',
        'Features: Structured flat-brim design, premium gold chenille embroidery, 80/20 cotton-polyester blend, adjustable snapback closure, sweat-wicking inner band, 6-panel construction, OS fits most'
      ),
      (
        'EagleTech Tour Visor',
        'eagletech-tour-visor',
        'Clean, minimal tour visor built for players who want sun protection without trapping heat. Wide foam-lined brim shields face and eyes from direct sun. Low-profile design stays completely out of your sightlines during the swing. Moisture-wicking headband keeps sweat away on hot, humid days.',
        2499, 24.99,
        'Headwear',
        true, false,
        '/images/placeholder.jpg',
        'Features: Wide foam-lined brim, low-profile design, moisture-wicking headband, adjustable velcro closure, embroidered eagle logo, UPF 40+ rating, available in white, navy, dark green'
      ),

      -- Accessories (6 products)
      (
        'EagleTech Microfiber Golf Towel',
        'eagletech-microfiber-golf-towel',
        'Dual-sided microfiber construction combines a scrubbing waffle-weave side with a soft smooth side for an always-clean clubface. Oversized 16x24 inch format covers all your clubs. Heavy-duty aluminum grommet and carabiner clip attach instantly to any bag ring. Machine washable and holds up season after season.',
        1499, 14.99,
        'Accessories',
        true, false,
        '/images/placeholder.jpg',
        'Features: Dual-sided design (waffle-weave + smooth microfiber), 16x24 inches, heavy-duty aluminum grommet, included carabiner clip, machine washable, quick-dry fabric, available in dark green/gold colorway'
      ),
      (
        'EagleTech Divot Repair Tool & Ball Marker Set',
        'eagletech-divot-repair-tool-ball-marker-set',
        'Forged stainless steel divot tool with ergonomic pistol-grip design repairs greens cleanly and quickly. Magnetic ball marker snaps to the back of the tool so it''s always on hand when you need it. EagleTech eagle logo coin marker is coin-sized for discreet, non-obstructing placement. Includes premium zip gift pouch.',
        1299, 12.99,
        'Accessories',
        true, false,
        '/images/placeholder.jpg',
        'Features: Forged stainless steel divot tool, ergonomic pistol-grip, magnetic ball marker attachment, EagleTech logo coin marker, premium zip gift pouch, gift-ready packaging'
      ),
      (
        'EagleTech Premium Leather Headcover Set',
        'eagletech-premium-leather-headcover-set',
        'Set of three premium PU leather headcovers designed for Driver, 3-Wood, and 5-Wood. Deep-pile interior fleece liner cushions shafts and clubheads against dings and scratches. Bold gold EagleTech embroidery on dark green exterior stands out in any bag. Magnetic closure opens and closes with one hand.',
        5999, 59.99,
        'Accessories',
        true, false,
        '/images/placeholder.jpg',
        'Features: Set of 3 (Driver, 3W, 5W), premium PU leather exterior, deep-pile fleece interior liner, magnetic closure, gold embroidered EagleTech logo, ID number tag for easy identification'
      ),
      (
        'EagleTech Golf Umbrella (62")',
        'eagletech-golf-umbrella-62',
        'Tournament-grade 62-inch double-canopy umbrella engineered to stay inverted in high winds. Wind-venting double canopy releases air pressure rather than turning inside out. UV-coated canopy provides UPF 50+ sun protection on sunny days. Ergonomic rubber grip handle stays secure in wet hands. Auto-open mechanism deploys in under a second.',
        3999, 39.99,
        'Accessories',
        true, false,
        '/images/placeholder.jpg',
        'Features: 62-inch arc diameter, double-canopy wind-vent design, UV-coated UPF 50+ canopy, fiberglass shaft and ribs, auto-open mechanism, ergonomic rubber grip, fits standard golf bag side pocket'
      ),
      (
        'EagleTech Alignment Stick Set',
        'eagletech-alignment-stick-set',
        'Pair of professional alignment sticks used by tour players and instructors to build swing plane and alignment fundamentals. Durable fiberglass construction flexes without breaking. Pointed tips drive easily into any turf. Comes with a carrying sleeve that stores inside your golf bag. Essential for practice efficiency.',
        2999, 29.99,
        'Accessories',
        true, false,
        '/images/placeholder.jpg',
        'Features: Set of 2, fiberglass construction, pointed tips for easy turf insertion, 48 inches long, EagleTech branded, included carrying sleeve, compatible with all standard drill aids and training aids'
      ),
      (
        'EagleTech Scorecard Holder & Pencil Set',
        'eagletech-scorecard-holder-pencil-set',
        'Slim genuine leather scorecard holder keeps your card dry and readable from the first tee to the 18th green. Dedicated pencil slot keeps your pencil right where you need it. Clear acetate window lets you read the scorecard without removing it. Credit card pocket conveniently holds your club ID or green fee receipt.',
        1699, 16.99,
        'Accessories',
        true, false,
        '/images/placeholder.jpg',
        'Features: Genuine leather construction, clear acetate scorecard window, dedicated pencil slot, credit card pocket, EagleTech debossed logo, includes 3 pencils, fits standard USGA scorecard format'
      ),

      -- Training Aids (3 products)
      (
        'EagleTech Putting Mat (10ft)',
        'eagletech-putting-mat-10ft',
        'Ten-foot precision putting mat with dual-width ball return channels lets you practice lag putting and short makeable putts in one surface. True-roll surface replicates the speed of a 10-stimpmeter green. Integrated hole cup with ball return chute means less time chasing and more time putting. Folds flat for storage under a bed or in a closet.',
        4999, 49.99,
        'Training',
        true, false,
        '/images/placeholder.jpg',
        'Features: 10-foot length x 18-inch width, dual ball return channels, integrated cup with ball return, 10-stimpmeter roll speed, folds flat for storage, non-slip backing, alignment guide markings, EagleTech branded'
      ),
      (
        'EagleTech Swing Trainer Pro',
        'eagletech-swing-trainer-pro',
        'Weighted swing trainer builds the tempo, lag, and muscle memory that separates good swings from great ones. Progressive resistance core strengthens golf muscles while reinforcing proper swing plane. Adjustable weight settings allow beginners and advanced players to train at optimal resistance. Mimics full driver length for realistic feel.',
        3999, 39.99,
        'Training',
        true, false,
        '/images/placeholder.jpg',
        'Features: Adjustable weight resistance, driver-length (46 inches), progressive resistance core, balance point marked for correct grip position, tempo feedback audible click, compatible with all standard grip training aids'
      ),
      (
        'EagleTech Chipping Net',
        'eagletech-chipping-net',
        'Five-target chipping net challenges you to practice trajectory, distance control, and landing spot precision in your backyard. Center target scores maximum points; outer rings reward consistent technique. Freestanding collapsible frame sets up in under 60 seconds on any flat surface. Premium netting handles repeated impacts without sagging.',
        3499, 34.99,
        'Training',
        true, false,
        '/images/placeholder.jpg',
        'Features: 5-target scoring system, freestanding collapsible frame, premium reinforced netting, sets up in under 60 seconds, 3 x 3 foot target face, compatible with foam, real, and wiffle practice balls, carry bag included'
      )
    ON CONFLICT (slug) DO NOTHING;
  `);

  console.log('✓ Added 20 new products: Bags (4), Gloves (3), Headwear (4), Accessories (6), Training (3)');
};

exports.down = async (pool) => {
  await pool.query(`
    DELETE FROM products WHERE slug IN (
      'eagletech-apex-stand-bag',
      'eagletech-pro-cart-bag',
      'eagletech-sunday-carry-bag',
      'eagletech-travel-cover',
      'eagletech-cabratech-leather-glove',
      'eagletech-all-weather-glove',
      'eagletech-tour-grip-rain-glove-pair',
      'eagletech-performance-cap',
      'eagletech-wide-brim-sun-hat',
      'eagletech-snapback-logo-hat',
      'eagletech-tour-visor',
      'eagletech-microfiber-golf-towel',
      'eagletech-divot-repair-tool-ball-marker-set',
      'eagletech-premium-leather-headcover-set',
      'eagletech-golf-umbrella-62',
      'eagletech-alignment-stick-set',
      'eagletech-scorecard-holder-pencil-set',
      'eagletech-putting-mat-10ft',
      'eagletech-swing-trainer-pro',
      'eagletech-chipping-net'
    );
  `);
};

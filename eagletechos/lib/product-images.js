/**
 * Product image generation — gpt-image-1 generation + R2 upload.
 * Owns: generating missing product images and persisting to DB.
 * Does NOT own: product CRUD, order processing, any other domain.
 */
require('dotenv').config();
const FormData = require('form-data');
const fetch = require('node-fetch');
const pool = require('../db');

// Map slug → gpt-image-1 prompt for catalog products
const PRODUCT_IMAGE_PROMPTS = {
  // Part 2 products (bags, gloves, hats, accessories, training)
  'eagletech-apex-stand-bag': 'Professional golf stand bag, dark forest green with gold accents and embroidered eagle logo, lightweight dual-strap design with auto-deploy legs, clean white studio background, high detail, commercial product photography',
  'eagletech-pro-cart-bag': 'Golf cart bag, dark forest green with gold trim and EagleTech branding, 15-way divider top, multiple zippered pockets, clean white studio background, professional product photography',
  'eagletech-sunday-carry-bag': 'Compact Sunday golf carry bag, dark green canvas with gold stitching and EagleTech logo, single padded shoulder strap, clean white studio background, professional product photography',
  'eagletech-travel-cover': 'Golf travel bag cover, black durable nylon with dark green and gold EagleTech branding, inline wheels and telescoping handle, clean white studio background, professional product photography',
  'eagletech-cabratech-leather-glove': 'Premium Cabretta leather golf glove, white with dark green trim and gold EagleTech eagle embroidery, displayed flat on clean white background, professional product photography',
  'eagletech-all-weather-glove': 'Synthetic performance golf glove, black and dark green with gold EagleTech branding, displayed flat on clean white background, professional product photography',
  'eagletech-tour-grip-rain-glove-pair': 'Pair of golf rain gloves, dark charcoal with gold EagleTech branding, both gloves displayed together on clean white background, professional product photography',
  'eagletech-performance-cap': 'Structured golf performance cap, dark forest green with gold embroidered eagle logo on front, curved brim, clean white studio background, professional product photography',
  'eagletech-wide-brim-sun-hat': 'Wide brim golf sun hat, khaki with dark green ribbon band and small gold EagleTech logo, full 3-inch brim, clean white studio background, professional product photography',
  'eagletech-snapback-logo-hat': 'Flat brim snapback golf hat, dark forest green with large gold chenille EagleTech Golf wordmark, clean white studio background, product photography',
  'eagletech-tour-visor': 'Golf tour visor, white with dark green EagleTech eagle embroidery, wide foam brim, clean white studio background, professional product photography',
  'eagletech-microfiber-golf-towel': 'Golf microfiber towel, dark forest green with gold EagleTech Golf text, folded neatly showing waffle-weave texture, metal grommet with carabiner, clean white background, product photography',
  'eagletech-divot-repair-tool-ball-marker-set': 'Golf divot repair tool and ball marker set, brushed stainless steel divot tool with pistol grip, gold EagleTech eagle coin ball marker, small zip pouch, arranged on clean white background, professional product photography',
  'eagletech-premium-leather-headcover-set': 'Set of 3 golf headcovers for driver and fairway woods, dark forest green PU leather with gold EagleTech eagle embroidery, deep plush lining visible, clean white background, professional product photography',
  'eagletech-golf-umbrella-62': 'Large 62-inch golf umbrella, double canopy design, dark forest green and white alternating panels with gold EagleTech logo, photographed open on clean white background, professional product photography',
  'eagletech-alignment-stick-set': 'Pair of golf alignment sticks, yellow fiberglass rods with EagleTech branding, arranged on clean white background with green carrying sleeve, professional product photography',
  'eagletech-scorecard-holder-pencil-set': 'Golf scorecard holder, slim dark green genuine leather with clear acetate window, EagleTech debossed logo, shown with pencils on clean white background, product photography',
  'eagletech-putting-mat-10ft': 'Golf putting mat, 10 feet long, green turf surface with ball return channel and alignment guides, EagleTech Golf logo, clean white studio background, product photography',
  'eagletech-swing-trainer-pro': 'Golf swing trainer, weighted training club in dark green with gold EagleTech markings, driver length, clean white studio background, professional product photography',
  'eagletech-chipping-net': 'Golf chipping practice net, 5-target face with concentric scoring rings, freestanding frame on clean white studio background, professional product photography',
  // Part 1 products (apparel - previously missing)
  'eagletech-classic-mock-neck': 'Elegant golf mock neck top, dark forest green with subtle gold EagleTech logo, moisture-wicking stretch fabric, clean white studio background, professional product photography',
  'eagletech-dryfit-quarter-zip': 'DryFit quarter-zip pullover, dark forest green with gold EagleTech branding on chest, performance moisture-wicking fabric, clean white studio background, professional product photography',
  'eagletech-fleece-lined-vest': 'Fleece-lined golf vest, dark forest green with gold EagleTech logo, quilted front panel, zip front, clean white studio background, professional product photography',
  'eagletech-flexfit-golf-pants': 'FlexFit stretch golf pants, dark forest green with gold EagleTech branding, flat front with belt loops, clean white studio background, professional product photography',
  'eagletech-lightweight-summer-shorts': 'Lightweight golf shorts, khaki tan color with subtle dark green trim, 8-inch inseam, clean white studio background, professional product photography',
  'eagletech-long-sleeve-uv-polo': 'Long sleeve UV protection polo, white with dark green trim and gold EagleTech logo, UV 50+ protection fabric, clean white studio background, professional product photography',
  'eagletech-performance-shorts': 'Performance golf shorts, dark forest green with gold EagleTech branding, 7-inch inseam, moisture-wicking, clean white studio background, professional product photography',
  'eagletech-performance-polo': 'Performance golf polo, dark forest green with gold EagleTech eagle logo on chest, classic fit, clean white studio background, professional product photography',
  'eagletech-rainguard-waterproof-jacket': 'Waterproof rain jacket, dark forest green with reflective gold EagleTech branding, full zip with sealed seams, clean white studio background, professional product photography',
  'eagletech-stretch-chino-pants': 'Stretch chino golf pants, khaki tan with dark green trim, flat front, belt loops, clean white studio background, professional product photography',
  'eagletech-tour-jogger-pants': 'Tour jogger-style golf pants, dark charcoal with gold EagleTech branding, elastic waist with drawcord, tapered leg, clean white studio background, professional product photography',
  'eagletech-tour-stripe-polo': 'Golf polo with contrast stripe detail, white body with dark forest green and gold stripes on collar and sleeve trim, clean white studio background, professional product photography',
  'eagletech-ventilated-mesh-polo': 'Ventilated mesh golf polo, white with dark green trim and gold EagleTech logo, open weave mesh panels, clean white studio background, professional product photography',
  'eagletech-windshield-half-zip': 'Windshield half-zip jacket, dark forest green with gold EagleTech branding, wind-resistant lightweight shell, clean white studio background, professional product photography',
  // Footwear (previously missing)
  'eagletech-ace-spikeless-shoes': 'Modern spikeless golf shoes, white leather upper with dark forest green accents and gold EagleTech logo, clean white studio background, professional product photography, slight angle',
  'eagletech-birdie-casual-sneakers': 'Casual golf sneakers, light grey suede with dark green and gold accents, clean white studio background, professional product photography, side angle',
  'eagletech-cloudwalk-waterproof-shoes': 'Waterproof golf shoes, black premium leather with dark green and gold EagleTech branding, thick spikeless outsole, clean white studio background, professional product photography',
  'eagletech-tour-pro-spiked-shoes': 'Tour-level spiked golf shoes, white with dark forest green and gold accents, metal spike outsole, clean white studio background, professional product photography'
};

async function downloadBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  return res.buffer();
}

async function uploadToR2(buffer, filename) {
  const formData = new FormData();
  formData.append('file', buffer, { filename, contentType: 'image/png' });

  const res = await fetch('https://polsia.com/api/proxy/r2/upload', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.POLSIA_API_KEY}`,
      ...formData.getHeaders()
    },
    body: formData
  });

  const result = await res.json();
  if (!result.success) throw new Error(result.error?.message || 'R2 upload failed');
  return result.file.url;
}

async function generateImageForSlug(slug, prompt) {
  // Call Polsia OpenAI proxy image generation endpoint directly via fetch
  // (the OpenAI SDK routes images to /images/generations which the proxy supports)
  const baseUrl = process.env.OPENAI_BASE_URL || 'https://polsia.com/ai/openai/v1';
  const res = await fetch(`${baseUrl}/images/generations`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-image-1',
      prompt,
      size: '1024x1024',
      quality: 'medium',
      output_format: 'png',
      n: 1
    })
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`${res.status} ${errBody}`);
  }

  const data = await res.json();
  // gpt-image-1 returns base64-encoded PNG via b64_json, not a URL
  const imageBase64 = data.data[0].b64_json;
  const buffer = Buffer.from(imageBase64, 'base64');

  return uploadToR2(buffer, `${slug}.png`);
}

/**
 * Generates gpt-image-1 images for any catalog products that still have placeholder image_url.
 * Idempotent — safe to call multiple times. Skips products with real images already set.
 */
async function generateMissingProductImages() {
  if (!process.env.POLSIA_API_KEY) {
    console.log('[product-images] POLSIA_API_KEY not set, skipping image generation');
    return;
  }

  // Fetch ALL products with placeholder images (not just those in the hardcoded map)
  console.log('[product-images] Checking all products for missing images...');

  const result = await pool.query(
    `SELECT id, slug, image_url FROM products WHERE image_url = '/images/placeholder.jpg' OR image_url IS NULL OR image_url = ''`
  );

  const toGenerate = result.rows.filter(r =>
    PRODUCT_IMAGE_PROMPTS[r.slug]
  );

  if (toGenerate.length === 0) {
    console.log('[product-images] All products already have images, nothing to do');
    return;
  }

  console.log(`[product-images] Generating images for ${toGenerate.length} products...`);

  for (const product of toGenerate) {
    const prompt = PRODUCT_IMAGE_PROMPTS[product.slug];
    if (!prompt) continue;

    try {
      console.log(`[product-images] Generating: ${product.slug}`);
      const imageUrl = await generateImageForSlug(product.slug, prompt);

      await pool.query(
        'UPDATE products SET image_url = $1 WHERE slug = $2',
        [imageUrl, product.slug]
      );

      console.log(`[product-images] ✓ ${product.slug} → ${imageUrl}`);

      // Small delay between requests to avoid rate limits
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (err) {
      // Log but don't crash — products work fine with placeholder images
      console.error(`[product-images] Failed to generate image for ${product.slug}: ${err.message}`);
    }
  }

  console.log('[product-images] Image generation complete');
}

module.exports = { generateMissingProductImages };

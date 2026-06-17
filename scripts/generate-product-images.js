#!/usr/bin/env node
/**
 * Generates gpt-image-1 product images for catalog items and uploads them to R2.
 * Run once after migration: node scripts/generate-product-images.js
 * Idempotent: skips products that already have a real image_url (non-placeholder).
 */
require('dotenv').config();
const OpenAI = require('openai');
const FormData = require('form-data');
const fetch = require('node-fetch');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const openai = new OpenAI();

// Products to generate images for (slug -> gpt-image-1 prompt)
const PRODUCTS = [
  {
    slug: 'eagletech-apex-stand-bag',
    prompt: 'Professional golf stand bag, dark forest green with gold accents and embroidered eagle logo, lightweight dual-strap design with auto-deploy legs, product photography on clean white studio background, high detail, commercial quality'
  },
  {
    slug: 'eagletech-pro-cart-bag',
    prompt: 'Golf cart bag, dark forest green with gold trim and EagleTech branding, 15-way divider top visible, multiple zippered pockets, clean white studio background, professional product photography'
  },
  {
    slug: 'eagletech-sunday-carry-bag',
    prompt: 'Minimalist Sunday golf carry bag, compact canvas design in dark green with gold stitching, single shoulder strap, clean white studio background, product photography'
  },
  {
    slug: 'eagletech-travel-cover',
    prompt: 'Golf travel bag cover, black durable nylon with dark green and gold EagleTech branding, inline wheels and telescoping handle, large padded case for golf clubs, clean white studio background, professional product photography'
  },
  {
    slug: 'eagletech-cabratech-leather-glove',
    prompt: 'Premium Cabretta leather golf glove, white with dark green trim and gold EagleTech eagle embroidery, photographed flat on clean white background, professional product photography, high detail'
  },
  {
    slug: 'eagletech-all-weather-glove',
    prompt: 'Synthetic golf glove, black and dark green with gold EagleTech branding, photographed flat on clean white background, professional product photography'
  },
  {
    slug: 'eagletech-tour-grip-rain-glove-pair',
    prompt: 'Pair of golf rain gloves, dark charcoal grey with EagleTech branding in gold, both gloves displayed together on clean white background, professional product photography'
  },
  {
    slug: 'eagletech-performance-cap',
    prompt: 'Structured golf performance cap, dark forest green with gold embroidered eagle logo on front, moisture-wicking sweatband, curved brim, clean white studio background, professional product photography'
  },
  {
    slug: 'eagletech-wide-brim-sun-hat',
    prompt: 'Wide brim golf sun hat, khaki with dark green ribbon band and small gold EagleTech logo, full 3-inch brim, clean white studio background, professional product photography'
  },
  {
    slug: 'eagletech-snapback-logo-hat',
    prompt: 'Flat brim snapback golf hat, dark forest green with large gold chenille EagleTech Golf wordmark, clean white studio background, lifestyle product photography'
  },
  {
    slug: 'eagletech-tour-visor',
    prompt: 'Golf tour visor, white with dark green EagleTech eagle embroidery, wide foam brim, velcro closure back, clean white studio background, professional product photography'
  },
  {
    slug: 'eagletech-microfiber-golf-towel',
    prompt: 'Golf microfiber towel, dark forest green with gold EagleTech Golf text, dual sided waffle weave and smooth finish, metal grommet with carabiner, folded neatly on clean white background, product photography'
  },
  {
    slug: 'eagletech-divot-repair-tool-ball-marker-set',
    prompt: 'Golf divot repair tool and ball marker set, brushed stainless steel divot tool with pistol grip, gold EagleTech eagle coin ball marker, small zip pouch, arranged on clean white background, professional product photography'
  },
  {
    slug: 'eagletech-premium-leather-headcover-set',
    prompt: 'Set of 3 golf headcovers for driver and fairway woods, dark forest green PU leather with gold EagleTech eagle embroidery, deep plush lining visible, arranged on clean white background, professional product photography'
  },
  {
    slug: 'eagletech-golf-umbrella-62',
    prompt: 'Large 62-inch golf umbrella, double canopy design, dark forest green and white alternating panels with gold EagleTech logo, open and photographed from above on clean white background, professional product photography'
  },
  {
    slug: 'eagletech-alignment-stick-set',
    prompt: 'Pair of golf alignment sticks, yellow fiberglass rods with EagleTech branding, one laid flat and one propped at angle, green carrying sleeve, clean white background, professional product photography'
  },
  {
    slug: 'eagletech-scorecard-holder-pencil-set',
    prompt: 'Golf scorecard holder, slim dark green genuine leather with clear acetate window, pencil slot, EagleTech debossed logo, shown with pencils, clean white background, product photography'
  },
  {
    slug: 'eagletech-putting-mat-10ft',
    prompt: 'Golf putting mat, 10 feet long, green turf surface with ball return channel, white alignment guides, EagleTech Golf logo, rolled out on clean white studio background, product photography'
  },
  {
    slug: 'eagletech-swing-trainer-pro',
    prompt: 'Golf swing trainer, weighted training club in dark green with gold EagleTech markings, driver length, leaning against neutral background, clean white studio, professional product photography'
  },
  {
    slug: 'eagletech-chipping-net',
    prompt: 'Golf chipping practice net, 5-target face with concentric rings in green and white, freestanding frame, clean studio white background, professional product photography'
  }
];

async function downloadImageBuffer(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to download image: ${response.status}`);
  return response.buffer();
}

async function uploadToR2(buffer, filename) {
  const formData = new FormData();
  formData.append('file', buffer, {
    filename,
    contentType: 'image/png'
  });

  const response = await fetch('https://polsia.com/api/proxy/r2/upload', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.POLSIA_API_KEY}`,
      ...formData.getHeaders()
    },
    body: formData
  });

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error?.message || 'R2 upload failed');
  }
  return result.file.url;
}

async function generateAndUpload(product) {
  console.log(`[${product.slug}] Generating image...`);

  // Generate via gpt-image-1 (returns base64 PNG)
  const image = await openai.images.generate({
    model: 'gpt-image-1',
    prompt: product.prompt,
    size: '1024x1024',
    quality: 'medium',
    output_format: 'png'
  });

  console.log(`[${product.slug}] Generated, processing...`);

  // gpt-image-1 returns base64-encoded PNG via b64_json, not a URL
  const imageBase64 = image.data[0].b64_json;
  const buffer = Buffer.from(imageBase64, 'base64');
  console.log(`[${product.slug}] Processed (${buffer.length} bytes), uploading to R2...`);

  // Upload to R2
  const r2Url = await uploadToR2(buffer, `${product.slug}.png`);
  console.log(`[${product.slug}] Uploaded: ${r2Url}`);

  return r2Url;
}

async function main() {
  let processed = 0;
  let skipped = 0;
  let failed = 0;

  for (const product of PRODUCTS) {
    try {
      // Check if product exists and already has a real image
      const result = await pool.query(
        'SELECT id, image_url FROM products WHERE slug = $1',
        [product.slug]
      );

      if (result.rows.length === 0) {
        console.log(`[${product.slug}] Not in DB yet, skipping`);
        skipped++;
        continue;
      }

      const row = result.rows[0];
      if (row.image_url && row.image_url !== '/images/placeholder.jpg' && !row.image_url.includes('placeholder')) {
        console.log(`[${product.slug}] Already has image, skipping`);
        skipped++;
        continue;
      }

      // Generate and upload
      const r2Url = await generateAndUpload(product);

      // Update DB
      await pool.query(
        'UPDATE products SET image_url = $1 WHERE slug = $2',
        [r2Url, product.slug]
      );
      console.log(`[${product.slug}] ✓ DB updated`);
      processed++;

      // Small delay to respect rate limits
      await new Promise(resolve => setTimeout(resolve, 500));

    } catch (err) {
      console.error(`[${product.slug}] ERROR: ${err.message}`);
      failed++;
      // Continue with remaining products even if one fails
    }
  }

  console.log(`\nDone: ${processed} generated, ${skipped} skipped, ${failed} failed`);
  await pool.end();
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});

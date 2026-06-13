/**
 * generate-apparel-footwear-images.js
 *
 * Generates DALL-E 2 product images for the Catalog Expansion Part 1 products
 * (18 apparel & footwear items) and uploads each to R2 CDN.
 * Updates the database image_url for each product on success.
 *
 * Run ONCE after deploy:
 *   node generate-apparel-footwear-images.js
 */

require('dotenv').config();
const OpenAI = require('openai');
const fetch = require('node-fetch');
const FormData = require('form-data');
const { Pool } = require('pg');

// Fix base URL if missing https://
const baseURL = process.env.OPENAI_BASE_URL?.startsWith('http')
  ? process.env.OPENAI_BASE_URL
  : 'https://polsia.com/ai/openai/v1';

const openai = new OpenAI({
  baseURL,
  apiKey: process.env.OPENAI_API_KEY,
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false },
});

// Brand style suffix — consistent with existing product images
const STYLE =
  'professional e-commerce product photography, clean pure white studio background, ' +
  'soft even lighting, no shadows, isolated product, high resolution, commercial quality';

const BRAND_NOTE = 'EagleTech Golf branded product, dark green #0a2e1a and gold #d4af37 color accents';

const PRODUCTS = [
  // ── FOOTWEAR ──────────────────────────────────────────────────────────────
  {
    slug: 'eagletech-tour-pro-spiked-shoes',
    prompt: `A pair of premium men's spiked golf shoes with waterproof leather upper in white with dark green and gold accents, replaceable cleats on the outsole, reinforced toe cap, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-ace-spikeless-shoes',
    prompt: `A pair of men's spikeless golf shoes with breathable microfiber upper in white/gray and gold trim, nubbed rubber outsole for traction, modern athletic profile, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-cloudwalk-waterproof-shoes',
    prompt: `A pair of premium men's waterproof golf shoes with full-grain leather upper in white with subtle dark green and gold detailing, cloud-foam cushioned interior, wide toe box, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-birdie-casual-sneakers',
    prompt: `A pair of men's golf-inspired casual sneakers with a sleek stretch knit upper in white/dark green, low-profile rubber outsole, memory foam comfort footbed, modern sneaker silhouette, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },

  // ── POLOS & TOPS ──────────────────────────────────────────────────────────
  {
    slug: 'eagletech-performance-polo',
    prompt: `A men's performance golf polo shirt neatly folded or displayed, dark green color with embroidered gold eagle logo on chest, moisture-wicking fabric texture visible, two-button placket, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-dryfit-quarter-zip',
    prompt: `A men's quarter-zip golf pullover in dark green with gold zipper pull and gold accent stitching, raised mock collar, athletic slim fit, chest zip pocket, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-ventilated-mesh-polo',
    prompt: `A men's golf polo shirt with visible open-mesh ventilation panels at back and underarms, jacquard patterned body in white and navy, three-button placket, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-tour-stripe-polo',
    prompt: `A men's classic striped golf polo shirt with horizontal navy and white woven stripes, embroidered eagle crest at chest, three-button placket, crisp professional look, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-long-sleeve-uv-polo',
    prompt: `A men's long sleeve UV protection golf polo shirt in light blue with UPF fabric texture, polo collar with three-button placket, thumbhole cuffs, slim athletic fit, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-classic-mock-neck',
    prompt: `A men's mock neck golf shirt in navy blue, smooth-knit performance fabric, clean silhouette with subtle gold embroidered eagle logo at chest, elegant and refined look, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },

  // ── PANTS & SHORTS ────────────────────────────────────────────────────────
  {
    slug: 'eagletech-flexfit-golf-pants',
    prompt: `A pair of men's slim-fit golf pants in light gray stretch fabric, flat front waistband, tapered leg with clean crease, displayed flat or on form, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-performance-shorts',
    prompt: `A pair of men's golf shorts in khaki stretch fabric, 10-inch inseam, flat front with hidden stretch waistband, four pockets including tee pocket, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-tour-jogger-pants',
    prompt: `A pair of men's tapered golf jogger pants in black, drawstring waist, zip ankle closure, brushed soft interior, relaxed through seat and thigh, displayed flat, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-stretch-chino-pants',
    prompt: `A pair of men's stretch chino golf pants in tan/khaki, flat front, belt loops with small embossed tab, clean pressed front crease, polished casual look, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-lightweight-summer-shorts',
    prompt: `A pair of men's ultra-lightweight quick-dry golf shorts in white, 11-inch inseam, elastic back waistband, minimal design, clean and sporty look, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },

  // ── OUTERWEAR ─────────────────────────────────────────────────────────────
  {
    slug: 'eagletech-windshield-half-zip',
    prompt: `A men's wind-resistant half-zip golf jacket in dark green with gold zipper pull, soft fleece lining visible at collar, packable lightweight design, stretch shoulder panels, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-rainguard-waterproof-jacket',
    prompt: `A men's waterproof golf rain jacket in dark green with gold accents, seam-sealed construction, underarm zip vents, packable hood tucked at collar, adjustable hem and cuffs, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
  {
    slug: 'eagletech-fleece-lined-vest',
    prompt: `A men's fleece-lined golf vest in dark green, full-zip with chin guard, visible soft fleece interior at collar, two zippered hand pockets, sleeveless athletic cut, studio photography, ${BRAND_NOTE}, ${STYLE}`,
  },
];

async function downloadImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download image: ${res.status}`);
  return res.buffer();
}

async function uploadToR2(imageBuffer, filename) {
  const formData = new FormData();
  formData.append('file', imageBuffer, {
    filename,
    contentType: 'image/png',
  });

  const res = await fetch('https://polsia.com/api/proxy/r2/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.POLSIA_API_KEY}`,
      ...formData.getHeaders(),
    },
    body: formData,
  });

  const result = await res.json();
  if (!result.success) {
    throw new Error(result.error?.message || 'R2 upload failed');
  }
  return result.file.url;
}

async function generateAndUpload(product, index) {
  const { slug, prompt } = product;
  console.log(`\n[${index + 1}/${PRODUCTS.length}] ${slug}`);

  try {
    // 1. Generate with DALL-E 2
    console.log('  → Generating image...');
    const imageRes = await openai.images.generate({
      model: 'dall-e-2',
      prompt,
      size: '1024x1024',
      quality: 'standard',
      n: 1,
    });
    const dalleUrl = imageRes.data[0].url;

    // 2. Download the generated image
    console.log('  → Downloading...');
    const imageBuffer = await downloadImage(dalleUrl);

    // 3. Upload to R2
    console.log('  → Uploading to R2...');
    const cdnUrl = await uploadToR2(imageBuffer, `${slug}.png`);
    console.log(`  ✓ CDN URL: ${cdnUrl}`);

    // 4. Update DB
    await pool.query(
      'UPDATE products SET image_url = $1, updated_at = NOW() WHERE slug = $2',
      [cdnUrl, slug]
    );
    console.log('  ✓ Database updated');

    return { slug, success: true, url: cdnUrl };
  } catch (err) {
    console.error(`  ✗ Failed: ${err.message}`);
    return { slug, success: false, error: err.message };
  }
}

async function main() {
  console.log('=== EagleTech Golf — Apparel & Footwear Image Generation ===');
  console.log(`Generating images for ${PRODUCTS.length} products...`);

  // Verify env
  if (!process.env.OPENAI_API_KEY) {
    console.error('Missing OPENAI_API_KEY');
    process.exit(1);
  }
  if (!process.env.POLSIA_API_KEY) {
    console.error('Missing POLSIA_API_KEY');
    process.exit(1);
  }

  const results = [];
  for (let i = 0; i < PRODUCTS.length; i++) {
    const result = await generateAndUpload(PRODUCTS[i], i);
    results.push(result);

    // Small delay to avoid rate limits
    if (i < PRODUCTS.length - 1) {
      await new Promise(r => setTimeout(r, 1500));
    }
  }

  await pool.end();

  // Summary
  const successes = results.filter(r => r.success);
  const failures = results.filter(r => !r.success);
  console.log('\n=== SUMMARY ===');
  console.log(`✓ Success: ${successes.length}/${PRODUCTS.length}`);
  if (failures.length > 0) {
    console.log(`✗ Failed:  ${failures.length}/${PRODUCTS.length}`);
    failures.forEach(f => console.log(`  - ${f.slug}: ${f.error}`));
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});

/**
 * Generate and upload new product images (headwear + layering) to R2
 *
 * This script:
 * 1. Generates professional product images using DALL-E
 * 2. Downloads each generated image
 * 3. Uploads to R2 storage
 * 4. Updates the database with CDN URLs
 */

require('dotenv').config();
const OpenAI = require('openai');
const fetch = require('node-fetch');
const FormData = require('form-data');
const { Pool } = require('pg');

// Fix base URL if it's malformed (missing https://)
const baseURL = process.env.OPENAI_BASE_URL?.startsWith('http')
  ? process.env.OPENAI_BASE_URL
  : 'https://polsia.com/ai/openai/v1';

const openai = new OpenAI({
  baseURL: baseURL,
  apiKey: process.env.OPENAI_API_KEY
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false }
});

// New product image generation prompts
const products = [
  // Headwear (4 products)
  {
    slug: 'eagle-tour-cap',
    name: 'Eagle Tour Cap',
    prompt: 'Professional product photography of a premium golf snapback cap in dark forest green with gold embroidered eagle logo on front panel, structured 6-panel crown with mesh back panels, curved brim, adjustable snapback closure visible, displayed at slight angle on clean white background, studio lighting, high quality, professional e-commerce style, DTG printing style (NOT embroidery texture)'
  },
  {
    slug: 'elite-performance-visor',
    name: 'Elite Performance Visor',
    prompt: 'Professional product photography of a performance golf visor in dark forest green with wide curved brim, moisture-wicking sweatband visible inside, hook-and-loop closure strap, gold EagleTech Golf text logo on side panel, lightweight construction, displayed at angle on clean white background, studio lighting, high quality, professional e-commerce style, DTG printing style'
  },
  {
    slug: 'rope-snapback-hat',
    name: 'Rope Snapback Hat',
    prompt: 'Professional product photography of a modern golf snapback hat in dark forest green with decorative rope detail accent on brim edge, structured front panels, mesh trucker back, gold embroidered EagleTech Golf logo on front, adjustable snapback, displayed at angle on clean white background, studio lighting, high quality, professional e-commerce style, DTG printing style'
  },
  {
    slug: 'performance-bucket-hat',
    name: 'Performance Bucket Hat',
    prompt: 'Professional product photography of a performance bucket hat in dark forest green with 360-degree brim, ventilation eyelets visible, water-resistant fabric appearance, subtle gold EagleTech Golf logo on front panel, packable lightweight design, displayed at angle on clean white background, studio lighting, high quality, professional e-commerce style, DTG printing style'
  },

  // Layering Pieces (3 products)
  {
    slug: 'quarter-zip-pullover',
    name: 'Quarter-Zip Pullover',
    prompt: 'Professional product photography of a premium performance quarter-zip pullover in dark forest green, mock neck design, gold zipper pull visible, four-way stretch athletic fit, small gold EagleTech Golf logo embroidered on left chest, raglan sleeves, displayed on form/mannequin torso on clean white background, studio lighting, high quality, professional e-commerce style, modern athletic look'
  },
  {
    slug: 'fleece-midlayer-vest',
    name: 'Fleece Midlayer Vest',
    prompt: 'Professional product photography of a lightweight fleece vest in dark forest green, full-zip closure with gold zipper, side zippered pockets, athletic fit showing contoured shape, embroidered gold EagleTech Golf logo on left chest, anti-pill fleece texture visible, displayed on form/mannequin torso on clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    slug: 'performance-wind-shell',
    name: 'Performance Wind Shell',
    prompt: 'Professional product photography of an ultralight wind shell jacket in dark forest green, water-resistant DWR coating appearance, packable design, gold full-zip closure, underarm ventilation panels, chest pocket, subtle reflective accents, modern athletic cut, displayed on form/mannequin torso on clean white background, studio lighting, high quality, professional e-commerce style'
  }
];

/**
 * Generate image using DALL-E 2
 */
async function generateImage(prompt) {
  console.log(`  Generating image...`);
  try {
    const response = await openai.images.generate({
      model: 'dall-e-2',
      prompt: prompt,
      size: '1024x1024',
      quality: 'hd'
    });

    console.log(`  Response:`, JSON.stringify(response, null, 2));

    if (!response.data || !response.data[0] || !response.data[0].url) {
      throw new Error('No URL in response');
    }

    return response.data[0].url;
  } catch (error) {
    console.error(`  Generation error:`, error.message);
    throw error;
  }
}

/**
 * Download image from URL
 */
async function downloadImage(url) {
  console.log(`  Downloading image...`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download image: ${response.statusText}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/**
 * Upload image to R2
 */
async function uploadToR2(imageBuffer, filename) {
  console.log(`  Uploading to R2...`);

  const formData = new FormData();
  formData.append('file', imageBuffer, {
    filename: filename,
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
    throw new Error(result.error?.message || 'Upload failed');
  }

  return result.file.url;
}

/**
 * Update product in database by slug
 */
async function updateProductBySlug(slug, imageUrl, altText) {
  console.log(`  Updating database...`);
  const result = await pool.query(
    'UPDATE products SET image_url = $1 WHERE slug = $2 RETURNING id, name',
    [imageUrl, slug]
  );

  if (result.rows.length === 0) {
    throw new Error(`Product not found with slug: ${slug}`);
  }

  console.log(`  Updated product ID ${result.rows[0].id}: ${result.rows[0].name}`);
}

/**
 * Process all products
 */
async function main() {
  console.log('🎨 Starting new product image generation...\n');

  let successCount = 0;
  let failCount = 0;

  for (const product of products) {
    console.log(`\n[${successCount + failCount + 1}/${products.length}] ${product.name}`);

    try {
      // Generate image
      const generatedUrl = await generateImage(product.prompt);

      // Download image
      const imageBuffer = await downloadImage(generatedUrl);

      // Upload to R2
      const filename = `${product.slug}-${Date.now()}.png`;
      const cdnUrl = await uploadToR2(imageBuffer, filename);

      // Update database
      const altText = `${product.name} - Premium golf equipment from EagleTech Golf`;
      await updateProductBySlug(product.slug, cdnUrl, altText);

      console.log(`  ✅ Success! CDN URL: ${cdnUrl}`);
      successCount++;

      // Rate limiting - wait 3 seconds between requests
      if (successCount + failCount < products.length) {
        console.log(`  ⏳ Waiting 3s before next product...`);
        await new Promise(resolve => setTimeout(resolve, 3000));
      }

    } catch (error) {
      console.error(`  ❌ Failed: ${error.message}`);
      failCount++;
    }
  }

  console.log(`\n\n🏁 Complete!`);
  console.log(`   ✅ Success: ${successCount}`);
  console.log(`   ❌ Failed: ${failCount}`);
  console.log(`   📊 Total: ${products.length}`);

  await pool.end();
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

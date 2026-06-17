/**
 * Fix misleading product images:
 * 1. Polo shirts - show flat printed logos (DTG/sublimation), not embroidery
 * 2. Towel bundle - correct "EagleTech" text (no typo)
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

// Products to fix with corrected prompts
const productsToFix = [
  {
    id: 1,
    name: 'Eagle Pro Golf Shirt',
    slug: 'eagle-pro-shirt',
    prompt: 'Professional product photography of a premium golf polo shirt in dark green with gold accents, featuring a FLAT PRINTED logo (direct-to-garment printing, NOT embroidered), smooth fabric surface with no raised stitching or thread texture, displayed on a clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 18,
    name: 'Eagle Performance Polo',
    slug: 'eagle-performance-polo',
    prompt: 'Professional product photography of a premium performance golf polo in dark green with gold eagle logo on chest using FLAT DIRECT-TO-GARMENT PRINTING (not embroidery), smooth printed design with no raised texture, moisture-wicking fabric, modern fit, displayed on form, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 5,
    name: 'Golf Towel Bundle',
    slug: 'golf-towel-bundle',
    prompt: 'Professional product photography of premium golf towels in dark green with gold "EAGLETECH" logo text (spelled E-A-G-L-E-T-E-C-H), using flat sublimation printing (not embroidery), neatly folded and stacked, clean white background, studio lighting, high quality, professional e-commerce style'
  }
];

/**
 * Generate image using DALL-E 3
 */
async function generateImage(prompt) {
  console.log(`  Generating image with DALL-E 2...`);
  try {
    const response = await openai.images.generate({
      model: 'dall-e-2',
      prompt: prompt,
      size: '1024x1024',
      quality: 'hd'
    });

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
 * Update product in database
 */
async function updateProduct(productId, imageUrl) {
  console.log(`  Updating database...`);
  await pool.query(
    'UPDATE products SET image_url = $1 WHERE id = $2',
    [imageUrl, productId]
  );
}

/**
 * Process all products
 */
async function main() {
  console.log('🎨 Fixing product images (flat print, correct text)...\n');

  let successCount = 0;
  let failCount = 0;

  for (const product of productsToFix) {
    console.log(`\n[${successCount + failCount + 1}/${productsToFix.length}] ${product.name}`);

    try {
      // Generate image
      const generatedUrl = await generateImage(product.prompt);

      // Download image
      const imageBuffer = await downloadImage(generatedUrl);

      // Upload to R2
      const filename = `${product.slug}-fixed-${Date.now()}.png`;
      const cdnUrl = await uploadToR2(imageBuffer, filename);

      // Update database
      await updateProduct(product.id, cdnUrl);

      console.log(`  ✅ Success! CDN URL: ${cdnUrl}`);
      successCount++;

      // Rate limiting - wait 2 seconds between requests
      if (successCount + failCount < productsToFix.length) {
        console.log(`  ⏳ Waiting 2s before next product...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

    } catch (error) {
      console.error(`  ❌ Failed: ${error.message}`);
      failCount++;
    }
  }

  console.log(`\n\n🏁 Complete!`);
  console.log(`   ✅ Success: ${successCount}`);
  console.log(`   ❌ Failed: ${failCount}`);
  console.log(`   📊 Total: ${productsToFix.length}`);

  await pool.end();
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

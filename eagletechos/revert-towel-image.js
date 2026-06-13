/**
 * Revert towel bundle image to original style with correct "EAGLE" spelling
 *
 * Task: Owner prefers the original towel image style (from 2026-02-19 commit)
 * but needs the text "EAGLE" spelled correctly (original had typo)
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

// Original style with correct EAGLE spelling
const product = {
  id: 5,
  name: 'Golf Towel Bundle',
  slug: 'golf-towel-bundle',
  prompt: 'Professional product photography of premium golf towels in dark green with gold eagle logo with "EAGLE" text spelled correctly, neatly folded and stacked, clean white background, studio lighting, high quality, professional e-commerce style'
};

/**
 * Generate image using DALL-E 2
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
 * Main process
 */
async function main() {
  console.log('🎨 Reverting towel image to original style with correct EAGLE spelling...\n');

  try {
    console.log(`[1/1] ${product.name}`);

    // Generate image
    const generatedUrl = await generateImage(product.prompt);

    // Download image
    const imageBuffer = await downloadImage(generatedUrl);

    // Upload to R2
    const filename = `${product.slug}-original-style-${Date.now()}.png`;
    const cdnUrl = await uploadToR2(imageBuffer, filename);

    // Update database
    await updateProduct(product.id, cdnUrl);

    console.log(`  ✅ Success! CDN URL: ${cdnUrl}`);
    console.log(`\n✅ Towel image reverted to original style with correct EAGLE spelling`);

  } catch (error) {
    console.error(`  ❌ Failed: ${error.message}`);
    process.exit(1);
  }

  await pool.end();
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

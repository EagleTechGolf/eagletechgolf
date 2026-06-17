/**
 * Generate and upload product images to R2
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

// Product image generation prompts
const products = [
  {
    id: 1,
    name: 'Eagle Pro Golf Shirt',
    slug: 'eagle-pro-shirt',
    prompt: 'Professional product photography of a premium golf polo shirt in dark green with gold accents, displayed on a clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 2,
    name: 'Premium Golf Balls Set',
    slug: 'premium-golf-balls',
    prompt: 'Professional product photography of a dozen white golf balls arranged in a premium box with dark green and gold branding, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 3,
    name: 'Leather Golf Glove',
    slug: 'leather-golf-glove',
    prompt: 'Professional product photography of a white cabretta leather golf glove with dark green accents, displayed flat on clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 4,
    name: 'Golf Rangefinder',
    slug: 'golf-rangefinder',
    prompt: 'Professional product photography of a modern black golf rangefinder device with dark green accents and LCD screen, on clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 5,
    name: 'Golf Towel Bundle',
    slug: 'golf-towel-bundle',
    prompt: 'Professional product photography of premium golf towels in dark green with gold eagle logo, neatly folded and stacked, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 12,
    name: 'Eagle Pro Driver 2024',
    slug: 'eagle-pro-driver',
    prompt: 'Professional product photography of a premium titanium golf driver with black carbon finish, dark green and gold accents, 460cc head, displayed at angle showing face and crown, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 13,
    name: 'Precision Iron Set 7-PW',
    slug: 'precision-iron-set',
    prompt: 'Professional product photography of forged steel golf irons (7-PW set) arranged in a fan display showing club heads and dark green grips with gold accents, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 14,
    name: 'Tour Series Putter',
    slug: 'tour-series-putter',
    prompt: 'Professional product photography of a modern milled aluminum golf putter with dark green and gold accents, alignment aid visible, displayed at angle, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 15,
    name: 'Premium Golf Bag',
    slug: 'premium-golf-bag',
    prompt: 'Professional product photography of a premium golf stand bag in dark green with gold eagle logo, 14 dividers visible, lightweight construction, displayed at angle, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 16,
    name: 'Tour Pro Golf Glove',
    slug: 'tour-pro-glove',
    prompt: 'Professional product photography of a premium cabretta leather golf glove in white with dark green trim and gold branding, displayed flat, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 17,
    name: 'Premium Golf Ball Set',
    slug: 'premium-golf-ball-set',
    prompt: 'Professional product photography of premium white golf balls in a luxury box with dark green interior and gold branding, 3-piece construction visible on one ball, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 18,
    name: 'Eagle Performance Polo',
    slug: 'eagle-performance-polo',
    prompt: 'Professional product photography of a premium performance golf polo in dark green with gold eagle logo on chest, moisture-wicking fabric, modern fit, displayed on form, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 19,
    name: 'Tour Golf Pants',
    slug: 'tour-golf-pants',
    prompt: 'Professional product photography of premium golf pants in khaki with dark green trim, flat front, stretch fabric, displayed folded showing front, clean white background, studio lighting, high quality, professional e-commerce style'
  },
  {
    id: 20,
    name: 'Storm Weather Jacket',
    slug: 'storm-weather-jacket',
    prompt: 'Professional product photography of a lightweight waterproof golf jacket in dark green with gold zipper and branding, packable design, displayed on form, clean white background, studio lighting, high quality, professional e-commerce style'
  }
];

/**
 * Generate image using DALL-E 3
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
 * Update product in database
 */
async function updateProduct(productId, imageUrl, altText) {
  console.log(`  Updating database...`);
  await pool.query(
    'UPDATE products SET image_url = $1, details = COALESCE(details, \'\') || $2 WHERE id = $3',
    [imageUrl, `\nImage alt text: ${altText}`, productId]
  );
}

/**
 * Process all products
 */
async function main() {
  console.log('🎨 Starting product image generation...\n');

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
      await updateProduct(product.id, cdnUrl, altText);

      console.log(`  ✅ Success! CDN URL: ${cdnUrl}`);
      successCount++;

      // Rate limiting - wait 2 seconds between requests
      if (successCount + failCount < products.length) {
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
  console.log(`   📊 Total: ${products.length}`);

  await pool.end();
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

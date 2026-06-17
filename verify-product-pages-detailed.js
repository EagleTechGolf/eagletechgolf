const https = require('https');

const baseUrl = 'https://eagletechos.polsia.app';

// Test all product slugs
const slugs = [
  'eagle-pro-shirt',
  'premium-golf-balls',
  'leather-golf-glove',
  'golf-rangefinder',
  'golf-towel-bundle',
  'eagle-pro-driver',
  'precision-iron-set',
  'tour-series-putter',
  'premium-golf-bag',
  'tour-pro-glove',
  'premium-golf-ball-set',
  'eagle-performance-polo',
  'tour-golf-pants',
  'storm-weather-jacket',
  'eagle-tour-cap',
  'elite-performance-visor',
  'rope-snapback-hat',
  'performance-bucket-hat',
  'quarter-zip-pullover',
  'fleece-midlayer-vest',
  'performance-wind-shell'
];

async function testProductAPI(slug) {
  return new Promise((resolve) => {
    https.get(`${baseUrl}/api/products/${slug}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const product = JSON.parse(data);
          resolve({ slug, status: res.statusCode, success: true, product });
        } catch (e) {
          resolve({ slug, status: res.statusCode, success: false, error: e.message });
        }
      });
    }).on('error', (e) => {
      resolve({ slug, status: 'ERR', success: false, error: e.message });
    });
  });
}

async function testProductPage(slug) {
  return new Promise((resolve) => {
    https.get(`${baseUrl}/product/${slug}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({ slug, status: res.statusCode, htmlLength: data.length });
      });
    }).on('error', (e) => {
      resolve({ slug, status: 'ERR', error: e.message });
    });
  });
}

async function runTests() {
  console.log('Testing all 21 product pages...\n');

  const results = [];

  for (const slug of slugs) {
    const apiTest = await testProductAPI(slug);
    const pageTest = await testProductPage(slug);

    const passed = apiTest.success && apiTest.status === 200 && pageTest.status === 200;
    results.push({ slug, apiTest, pageTest, passed });

    if (!passed) {
      console.log(`❌ FAILED: ${slug}`);
      console.log(`   API: ${apiTest.status} (success: ${apiTest.success})`);
      console.log(`   Page: ${pageTest.status}`);
      if (apiTest.error) console.log(`   Error: ${apiTest.error}`);
    } else {
      console.log(`✅ PASSED: ${slug} (API: ${apiTest.status}, Page: ${pageTest.status})`);
    }
  }

  console.log(`\n=== SUMMARY ===`);
  console.log(`Total: ${results.length}`);
  console.log(`Passed: ${results.filter(r => r.passed).length}`);
  console.log(`Failed: ${results.filter(r => !r.passed).length}`);

  const failed = results.filter(r => !r.passed);
  if (failed.length > 0) {
    console.log(`\nFailed products:`);
    failed.forEach(f => console.log(`  - ${f.slug}`));
  }
}

runTests();

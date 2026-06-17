require('dotenv').config();
const OpenAI = require('openai');

console.log('Testing OpenAI connection...');
console.log('OPENAI_BASE_URL:', process.env.OPENAI_BASE_URL);
console.log('OPENAI_API_KEY:', process.env.OPENAI_API_KEY?.substring(0, 20) + '...');

const openai = new OpenAI({
  baseURL: process.env.OPENAI_BASE_URL,
  apiKey: process.env.OPENAI_API_KEY
});

async function test() {
  try {
    console.log('\nTrying to generate image...');
    const response = await openai.images.generate({
      model: 'dall-e-2',
      prompt: 'A simple red cube on a white background',
      size: '1024x1024',
      quality: 'standard'
    });

    console.log('\nSuccess! Response:', JSON.stringify(response, null, 2));
  } catch (error) {
    console.error('\nError:', error);
    console.error('\nError details:', {
      message: error.message,
      stack: error.stack,
      cause: error.cause
    });
  }
}

test();

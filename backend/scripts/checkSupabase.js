require('dotenv').config();
const https = require('https');

const main = async () => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) {
    console.error(JSON.stringify({ ok: false, message: 'SUPABASE_URL is required' }));
    process.exit(1);
  }

  if (!key) {
    console.error(JSON.stringify({ ok: false, message: 'SUPABASE_SERVICE_ROLE_KEY is required' }));
    process.exit(1);
  }

  const endpoint = `${url}/rest/v1/app_users?select=id&limit=1`;

  try {
    const body = await new Promise((resolve, reject) => {
      const request = https.request(endpoint, {
        method: 'GET',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
      }, (response) => {
        let data = '';
        response.on('data', (chunk) => {
          data += chunk;
        });
        response.on('end', () => {
          if (response.statusCode >= 200 && response.statusCode < 300) {
            resolve(data);
            return;
          }
          reject(new Error(data || `Supabase check failed with status ${response.statusCode}`));
        });
      });

      request.on('error', reject);
      request.end();
    });

    JSON.parse(body);

    console.log(JSON.stringify({
      ok: true,
      dataProvider: process.env.DATA_PROVIDER || 'mongodb',
      supabaseEnabled: process.env.DATA_PROVIDER === 'supabase',
      appUsersTableReady: true,
    }));
    process.exit(0);
  } catch (error) {
    console.error(JSON.stringify({
      ok: false,
      message: error.message,
    }));
    process.exit(1);
  }
};

main();

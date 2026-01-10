const http = require('http');

const data = JSON.stringify({
  businessName: 'My Smart Store',
  name: 'Admin',
  email: 'admin@example.com',
  password: 'admin123',
});

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/users/setup',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length,
  },
};

console.log('Mencoba melakukan Setup Admin Awal...');

const req = http.request(options, (res) => {
  console.log(`Status Code: ${res.statusCode}`);

  let responseBody = '';

  res.on('data', (chunk) => {
    responseBody += chunk;
  });

  res.on('end', () => {
    try {
      const json = JSON.parse(responseBody);
      console.log('Response:', JSON.stringify(json, null, 2));

      if (res.statusCode === 201) {
        console.log('\n✅ SETUP BERHASIL!');
        console.log('Silakan login dengan:');
        console.log(`Email: admin@example.com`);
        console.log(`Pass : admin123`);
      } else if (res.statusCode === 403) {
        console.log('\n⚠️  SETUP SUDAH PERNAH DILAKUKAN.');
        console.log(
          'Sistem sudah memiliki admin. Script ini hanya bisa dijalankan saat database kosong.'
        );
      } else {
        console.log('\n❌ Terjadi kesalahan.');
      }
    } catch (e) {
      console.log('Response (Raw):', responseBody);
    }
  });
});

req.on('error', (error) => {
  console.error('Error connection:', error.message);
  console.log('Pastikan backend sudah berjalan di port 5000.');
});

req.write(data);
req.end();

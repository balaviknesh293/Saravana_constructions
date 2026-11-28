const assert = require('assert');
const http = require('http');
process.env.NODE_ENV = 'test';
const app = require('../server');

let server;
let baseUrl;
let adminCookie = '';
let adminToken = '';

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    if (adminCookie) {
      options.headers['Cookie'] = adminCookie;
    }
    if (adminToken) {
      options.headers['Authorization'] = `Bearer ${adminToken}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (e) {
          json = data;
        }

        // Capture set-cookie
        const setCookie = res.headers['set-cookie'];
        if (setCookie && setCookie.length) {
          adminCookie = setCookie[0].split(';')[0];
        }

        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: json,
          raw: data
        });
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🧪 Starting Construction Site Management Verification Suite...\n');

  // Start temporary test server
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      console.log(`📡 Test server running on ${baseUrl}`);
      resolve();
    });
  });

  let testsPassed = 0;
  let testsTotal = 0;

  async function test(name, fn) {
    testsTotal++;
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      testsPassed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}`);
      console.error(`     Error: ${err.message}`);
      if (err.stack) console.error(err.stack);
    }
  }

  try {
    // 1. Health Check
    await test('GET /api/health should return HEALTHY status', async () => {
      const res = await request('GET', '/api/health');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.status, 'HEALTHY');
    });

    // 2. Auth Protection on Overview
    await test('GET /api/overview without token should return 401', async () => {
      const res = await request('GET', '/api/overview');
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.body.errorCode, 'AUTH_REQUIRED');
    });

    // 3. Login with Bad Password
    await test('POST /api/auth/login with invalid password should return 401', async () => {
      const res = await request('POST', '/api/auth/login', {
        username: 'admin',
        password: 'WrongPassword123!'
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.body.errorCode, 'INVALID_CREDENTIALS');
    });

    // 4. Login with Correct Credentials
    await test('POST /api/auth/login with valid admin credentials should return 200 & multi-device session', async () => {
      const res = await request('POST', '/api/auth/login', {
        username: 'admin',
        password: 'AdminPassword@2026'
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.token, 'Should return JWT token');
      assert.ok(res.body.session, 'Should return session info');
      assert.strictEqual(res.body.user.role, 'ADMIN');
      adminToken = res.body.token;
    });

    // 5. GET /api/auth/me
    await test('GET /api/auth/me should return current user & project details', async () => {
      const res = await request('GET', '/api/auth/me');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.user.username, 'admin');
      assert.ok(res.body.project.name, 'Should return project info');
    });

    // 6. Multi-Device Sessions
    await test('GET /api/auth/sessions should list active sessions with isCurrent flag', async () => {
      const res = await request('GET', '/api/auth/sessions');
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.sessions));
      assert.ok(res.body.sessions.some(s => s.isCurrent === true));
    });

    // 7. Input Sanitization Test: XSS stripping
    await test('Security: Input Sanitization strips <script> tags from purchases', async () => {
      const maliciousPayload = {
        vendor: 'Safe Steel Corp<script>alert("XSS")</script>',
        categoryId: 'cat-steel',
        amount: 25000,
        paymentMethod: 'GPay',
        payerName: 'Ramesh <script>stealCookies()</script>',
        notes: 'Checking XSS protection <iframe src="evil.com"></iframe>'
      };

      const res = await request('POST', '/api/purchases', maliciousPayload);
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.purchase.vendor, 'Safe Steel Corp');
      assert.strictEqual(res.body.purchase.payerName, 'Ramesh');
      assert.ok(!res.body.purchase.notes.includes('iframe'));
    });

    // 8. Dashboard 1: Overview & Reports
    await test('GET /api/overview should return Daily & Monthly financial & progress reports', async () => {
      const res = await request('GET', '/api/overview');
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.financials.today !== undefined);
      assert.ok(res.body.financials.month !== undefined);
      assert.ok(Array.isArray(res.body.progress.milestones));
      assert.ok(res.body.progress.siteWorkforce.totalHeadcount > 0);
    });

    // 9. Dashboard 2: Purchases CRUD & Validation
    let createdPurchaseId = null;
    await test('POST /api/purchases should log an expense with GPay and Cash details', async () => {
      const payload = {
        vendor: 'BuildPro Hardware & Tools',
        categoryId: 'cat-machinery',
        amount: 17500,
        paymentMethod: 'Cash',
        payerName: 'Suresh Patil (Supervisor)',
        payerPhone: '+91 98220 11234',
        date: new Date().toISOString().split('T')[0],
        invoiceNo: 'BP-INV-9901',
        notes: 'Heavy duty scaffolding clamps & safety anchor pins.'
      };

      const res = await request('POST', '/api/purchases', payload);
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.purchase.vendor, payload.vendor);
      assert.strictEqual(res.body.purchase.paymentMethod, 'Cash');
      assert.strictEqual(res.body.purchase.amount, 17500);
      createdPurchaseId = res.body.purchase.id;
    });

    await test('GET /api/purchases should filter by paymentMethod=Cash', async () => {
      const res = await request('GET', '/api/purchases?paymentMethod=Cash');
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.purchases.every(p => p.paymentMethod === 'Cash'));
      assert.ok(res.body.summary.totalCash > 0);
    });

    // 10. Dashboard 3: Category Customization
    let customCatId = null;
    await test('POST /api/categories should create a custom category', async () => {
      const res = await request('POST', '/api/categories', {
        name: 'Landscaping & Paver Blocks',
        description: 'Interlocking concrete pavers, curb stones, and garden soil',
        budgetCap: 90000,
        color: '#10b981',
        icon: 'fa-tree'
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.category.name, 'Landscaping & Paver Blocks');
      customCatId = res.body.category.id;
    });

    await test('DELETE /api/categories should delete custom category when no expenses are linked', async () => {
      const res = await request('DELETE', `/api/categories/${customCatId}`);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    await test('DELETE /api/categories on in-use category should fail with integrity warning', async () => {
      const res = await request('DELETE', '/api/categories/cat-cement');
      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.errorCode, 'CATEGORY_IN_USE');
    });

    // 11. Dashboard 4: Export & Analytics
    await test('GET /api/export/analytics should compute date-range summaries and breakdowns', async () => {
      const res = await request('GET', '/api/export/analytics');
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.summary.totalAmount > 0);
      assert.ok(Array.isArray(res.body.dailyTrend));
      assert.ok(Array.isArray(res.body.categoryBreakdown));
      assert.ok(Array.isArray(res.body.topVendors));
    });

    await test('GET /api/export/excel should generate a valid Excel (.xlsx) file buffer', async () => {
      const res = await request('GET', '/api/export/excel');
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('spreadsheetml'));
      assert.ok(res.raw.length > 1000, 'Excel file buffer should be non-empty');
    });

    await test('GET /api/export/word should generate a valid Word (.docx) file buffer', async () => {
      const res = await request('GET', '/api/export/word');
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('wordprocessingml'));
      assert.ok(res.raw.length > 1000, 'Word file buffer should be non-empty');
    });

    await test('GET /api/export/pdf should generate a valid PDF (.pdf) file buffer', async () => {
      const res = await request('GET', '/api/export/pdf');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers['content-type'], 'application/pdf');
      assert.ok(res.raw.startsWith('%PDF-'), 'Should have valid PDF magic bytes');
    });

    // 12. Dashboard 5: Maintenance & Google Sheet Sync
    await test('GET /api/maintenance should list equipment service records and stats', async () => {
      const res = await request('GET', '/api/maintenance');
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.items));
      assert.ok(res.body.summary.totalEquipment > 0);
    });

    await test('POST /api/maintenance/sync-google-sheet should synchronize service list', async () => {
      const res = await request('POST', '/api/maintenance/sync-google-sheet', {});
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.result.syncedCount > 0);
    });

    await test('GET /api/maintenance/export-csv should generate CSV format for Google Sheets', async () => {
      const res = await request('GET', '/api/maintenance/export-csv');
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('text/csv'));
      assert.ok(res.raw.includes('Equipment Name,Asset Code'));
    });

    // 13. Quality Assurance: Error Logging
    await test('POST /api/logs/ui-error should capture client UI error and assign ID', async () => {
      const res = await request('POST', '/api/logs/ui-error', {
        message: 'Uncaught TypeError: test error from client script',
        source: 'app.js',
        lineno: 42,
        colno: 10
      });
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.logId);
    });

    await test('GET /api/logs should list system & UI error entries', async () => {
      const res = await request('GET', '/api/logs');
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.logs));
      assert.ok(res.body.logs.length > 0);
    });

    // 23. Construction Sites Multi-Site Management
    let createdSiteId = null;
    await test('GET /api/sites should list active construction sites with stats', async () => {
      const res = await request('GET', '/api/sites');
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.sites));
      assert.ok(res.body.sites.length >= 1);
      assert.ok(res.body.sites[0].name);
      assert.ok(res.body.sites[0].address);
    });

    await test('POST /api/sites should create a new construction site', async () => {
      const res = await request('POST', '/api/sites', {
        name: 'Saravana IT Park - Tower D',
        address: 'Mount Poonamallee Road, Porur, Chennai 600116',
        code: 'SRV-ITP-D-2026',
        manager: 'Er. Rajesh Varma',
        budgetCap: 2000000,
        notes: 'Tech park campus phase 1 development'
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.site.name, 'Saravana IT Park - Tower D');
      assert.strictEqual(res.body.site.address, 'Mount Poonamallee Road, Porur, Chennai 600116');
      createdSiteId = res.body.site.id;
    });

    await test('PUT /api/sites/:id should update site details', async () => {
      const res = await request('PUT', `/api/sites/${createdSiteId}`, {
        name: 'Saravana IT Park - Tower D (Phase 1)',
        address: 'Mount Poonamallee Road, Porur, Chennai 600116 - Gate 2'
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.site.name, 'Saravana IT Park - Tower D (Phase 1)');
    });

    await test('GET /api/overview?siteId should filter metrics for specific site', async () => {
      const res = await request('GET', `/api/overview?siteId=${createdSiteId}`);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.project.name, 'Saravana IT Park - Tower D (Phase 1)');
      assert.strictEqual(res.body.activeSiteId, createdSiteId);
    });

    await test('DELETE /api/sites/:id should remove site when no expenses are tied', async () => {
      const res = await request('DELETE', `/api/sites/${createdSiteId}`);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

  } finally {
    server.close();
  }

  console.log(`\n🏁 Test Suite Results: ${testsPassed} / ${testsTotal} Passed.`);
  if (testsPassed === testsTotal) {
    console.log('🎉 ALL BACKEND, SECURITY & EXPORT TESTS PASSED PERFECTLY!\n');
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

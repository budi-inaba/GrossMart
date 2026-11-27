// ========================================
// API CONFIGURATION
// ========================================
const API_CONFIG = {
  BASE_URL: 'https://script.google.com/macros/s/AKfycbzj-fZBfyg2ArkvPUlVzCUXSILLJBImc_LoMDbGma6ji54kX7BH75pE0jqWsCA80Mc/exec',
  API_KEY: 'GrossMart_RPTRA Kenanga_2026',
  TIMEOUT: 20000,
};

// ========================================
// LOCAL CACHE (agar data tidak hilang saat refresh)
// ========================================
const LocalCache = {
  KEYS: {
    products: 'grossmart_cache_products',
    sales: 'grossmart_cache_sales',
    cashflow: 'grossmart_cache_cashflow',
    rekap: 'grossmart_cache_rekap',
  },

  save(type, data) {
    try {
      localStorage.setItem(this.KEYS[type], JSON.stringify(data));
    } catch (e) {
      console.warn('Gagal simpan cache lokal:', e);
    }
  },

  load(type) {
    try {
      const raw = localStorage.getItem(this.KEYS[type]);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch (e) {
      return null;
    }
  },

  saveAll() {
    if (typeof mockProducts !== 'undefined') this.save('products', mockProducts);
    if (typeof mockPenjualan !== 'undefined') this.save('sales', mockPenjualan);
    if (typeof mockKasHarian !== 'undefined') this.save('cashflow', mockKasHarian);
    if (typeof mockRekap !== 'undefined') this.save('rekap', mockRekap);
  },

  loadAll() {
    const products = this.load('products');
    const sales = this.load('sales');
    const cashflow = this.load('cashflow');
    const rekap = this.load('rekap');

    if (products && products.length) mockProducts = products;
    if (sales && sales.length) mockPenjualan = sales;
    if (cashflow && cashflow.length) mockKasHarian = cashflow;
    if (rekap && rekap.length) mockRekap = rekap;

    return { products, sales, cashflow, rekap };
  }
};

// ========================================
// API HELPER FUNCTIONS
// ========================================
async function apiCall(action, data = null, method = 'POST') {
  // GET: parameter di query string
  // POST: body JSON (Google Apps Script lebih stabil dengan text/plain)
  let url = `${API_CONFIG.BASE_URL}?action=${encodeURIComponent(action)}&apiKey=${encodeURIComponent(API_CONFIG.API_KEY)}`;

  const options = {
    method: method,
    redirect: 'follow', // penting untuk Google Apps Script
  };

  if (method === 'POST') {
    options.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
    options.body = JSON.stringify({
      action,
      apiKey: API_CONFIG.API_KEY,
      ...(data || {})
    });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT);
  options.signal = controller.signal;

  try {
    const response = await fetch(url, options);
    clearTimeout(timeoutId);

    const text = await response.text();

    if (!text || !text.trim()) {
      throw new Error('Response kosong dari server');
    }

    let json;
    try {
      json = JSON.parse(text);
    } catch (parseErr) {
      console.error('Response bukan JSON valid:', text.slice(0, 300));
      throw new Error('Response server tidak valid (bukan JSON)');
    }

    // Normalisasi: backend harus return { success: true/false, data?, message? }
    if (json.success === false) {
      throw new Error(json.message || json.error || 'Operasi gagal di server');
    }

    return json;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('Timeout: server tidak merespons dalam ' + (API_CONFIG.TIMEOUT / 1000) + ' detik');
    }
    console.error(`[API] ${action} error:`, err.message);
    throw err;
  }
}

// ========================================
// PRODUCT API
// ========================================
const ProductAPI = {
  async getAll() {
    try {
      const res = await apiCall('getProducts', null, 'GET');
      const data = Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
      if (data.length) LocalCache.save('products', data);
      return data;
    } catch (err) {
      // Fallback ke cache lokal
      const cached = LocalCache.load('products');
      if (cached && cached.length) {
        console.warn('[ProductAPI.getAll] Gagal cloud, pakai cache lokal');
        return cached;
      }
      return [];
    }
  },

  async save(product) {
    const res = await apiCall('saveProduct', { data: product });
    // Update cache setelah berhasil
    if (typeof mockProducts !== 'undefined') {
      LocalCache.save('products', mockProducts);
    }
    return res;
  },

  async update(product) {
    const res = await apiCall('updateProduct', { data: product });
    if (typeof mockProducts !== 'undefined') {
      LocalCache.save('products', mockProducts);
    }
    return res;
  },

  async delete(id) {
    const res = await apiCall('deleteProduct', { id: String(id) });
    if (typeof mockProducts !== 'undefined') {
      LocalCache.save('products', mockProducts);
    }
    return res;
  }
};

// ========================================
// SALES API
// ========================================
const SalesAPI = {
  async getAll() {
    try {
      const res = await apiCall('getSales', null, 'GET');
      const data = Array.isArray(res.data) ? res.data : [];
      if (data.length) LocalCache.save('sales', data);
      return data;
    } catch (err) {
      const cached = LocalCache.load('sales');
      return cached || [];
    }
  },
  async save(sale) {
    const res = await apiCall('saveSale', { data: sale });
    if (typeof mockPenjualan !== 'undefined') LocalCache.save('sales', mockPenjualan);
    return res;
  },
  async update(sale) {
    const res = await apiCall('updateSale', { data: sale });
    if (typeof mockPenjualan !== 'undefined') LocalCache.save('sales', mockPenjualan);
    return res;
  },
  async delete(id) {
    const res = await apiCall('deleteSale', { id: String(id) });
    if (typeof mockPenjualan !== 'undefined') LocalCache.save('sales', mockPenjualan);
    return res;
  }
};

// ========================================
// CASHFLOW API
// ========================================
const CashflowAPI = {
  async getAll() {
    try {
      const res = await apiCall('getCashflow', null, 'GET');
      const data = Array.isArray(res.data) ? res.data : [];
      if (data.length) LocalCache.save('cashflow', data);
      return data;
    } catch (err) {
      const cached = LocalCache.load('cashflow');
      return cached || [];
    }
  },
  async save(cashflow) {
    const res = await apiCall('saveCashflow', { data: cashflow });
    if (typeof mockKasHarian !== 'undefined') LocalCache.save('cashflow', mockKasHarian);
    return res;
  },
  async update(cashflow) {
    const res = await apiCall('updateCashflow', { data: cashflow });
    if (typeof mockKasHarian !== 'undefined') LocalCache.save('cashflow', mockKasHarian);
    return res;
  },
  async delete(id) {
    const res = await apiCall('deleteCashflow', { id: String(id) });
    if (typeof mockKasHarian !== 'undefined') LocalCache.save('cashflow', mockKasHarian);
    return res;
  }
};

// ========================================
// REKAP API
// ========================================
const RekapAPI = {
  async getAll() {
    try {
      const res = await apiCall('getRekap', null, 'GET');
      const data = Array.isArray(res.data) ? res.data : [];
      if (data.length) LocalCache.save('rekap', data);
      return data;
    } catch (err) {
      const cached = LocalCache.load('rekap');
      return cached || [];
    }
  },
  async save(rekapData) {
    const res = await apiCall('saveRekap', { data: rekapData });
    if (typeof mockRekap !== 'undefined') LocalCache.save('rekap', mockRekap);
    return res;
  },
  async update(rekapData) {
    const res = await apiCall('updateRekap', { data: rekapData });
    if (typeof mockRekap !== 'undefined') LocalCache.save('rekap', mockRekap);
    return res;
  },
  async delete(id) {
    const res = await apiCall('deleteRekap', { id: String(id) });
    if (typeof mockRekap !== 'undefined') LocalCache.save('rekap', mockRekap);
    return res;
  }
};

// ========================================
// SYNC MANAGER
// ========================================
const SyncManager = {
  lastSync: null,

  async syncToCloud() {
    try {
      if (typeof Notification !== 'undefined') {
        Notification.info('🔄 Menyinkronkan data ke cloud...', { duration: 2000 });
      }

      const result = await apiCall('syncAll', {
        products: mockProducts,
        sales: mockPenjualan,
        cashflow: mockKasHarian,
        rekap: mockRekap
      });

      if (result.success) {
        this.lastSync = new Date().toISOString();
        localStorage.setItem('lastSync', this.lastSync);
        LocalCache.saveAll();
        if (typeof Notification !== 'undefined') {
          Notification.success('✅ Data berhasil disinkronkan!', { duration: 3000 });
        }
        return true;
      }

      throw new Error(result.message || 'Sync gagal');
    } catch (err) {
      // Tetap simpan ke local cache supaya data tidak hilang
      LocalCache.saveAll();
      if (typeof Notification !== 'undefined') {
        Notification.error('❌ Gagal sinkronisasi: ' + err.message, { duration: 4000 });
      }
      return false;
    }
  },

  async loadFromCloud() {
    try {
      // 1. Load cache lokal dulu (instan, tidak menunggu network)
      LocalCache.loadAll();

      // 2. Lalu ambil dari cloud
      let [products, sales, cashflow, rekap] = await Promise.all([
        ProductAPI.getAll(),
        SalesAPI.getAll(),
        CashflowAPI.getAll(),
        RekapAPI.getAll()
      ]);

      // Filter tombstone (data yang sudah dihapus lokal)
      if (typeof DeletedRecords !== 'undefined') {
        products = DeletedRecords.filter('products', products);
        sales = DeletedRecords.filter('sales', sales);
        cashflow = DeletedRecords.filter('cashflow', cashflow);
        rekap = DeletedRecords.filter('rekap', rekap);
      }

      let hasUpdates = false;

      // Hanya overwrite jika cloud mengembalikan data
      if (products && products.length) {
        mockProducts = products;
        LocalCache.save('products', products);
        hasUpdates = true;
      }
      if (sales && sales.length) {
        mockPenjualan = sales;
        LocalCache.save('sales', sales);
        hasUpdates = true;
      }
      if (cashflow && cashflow.length) {
        mockKasHarian = cashflow;
        LocalCache.save('cashflow', cashflow);
        hasUpdates = true;
      }
      if (rekap && rekap.length) {
        mockRekap = rekap;
        LocalCache.save('rekap', rekap);
        hasUpdates = true;
      }

      this.lastSync = new Date().toISOString();
      localStorage.setItem('lastSync', this.lastSync);

      return hasUpdates;
    } catch (err) {
      console.error('❌ Gagal memuat data dari cloud:', err.message);
      // Pastikan cache lokal tetap dipakai
      LocalCache.loadAll();
      return false;
    }
  }
};

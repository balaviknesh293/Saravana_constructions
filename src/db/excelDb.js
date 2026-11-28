const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const config = require('../config/config');
const { getSeedData } = require('./seedData');
const logger = require('../utils/logger');

const OBJECT_COLLECTIONS = new Set(['googleSheetConfig']);
const REQUIRED_SEED_COLLECTIONS = new Set(['users', 'categories', 'sites']);

function normalizeCellValue(val) {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object') {
    if ('result' in val) return normalizeCellValue(val.result);
    if ('text' in val) return val.text;
    if (Array.isArray(val.richText)) return val.richText.map(r => r.text || '').join('');
    if ('error' in val) return null;
  }
  return val;
}

function encodeCellValue(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function decodeCellValue(raw) {
  const val = normalizeCellValue(raw);
  if (val === null || val === undefined || val === '') return undefined;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      try {
        return JSON.parse(trimmed);
      } catch (e) {
        return val;
      }
    }
  }
  return val;
}

class ExcelDatabase {
  constructor() {
    this.dataDir = config.DATA_DIR;
    this.excelPath = path.join(this.dataDir, 'database.xlsx');
    this.collections = [
      'users',
      'sessions',
      'categories',
      'purchases',
      'maintenance',
      'milestones',
      'googleSheetConfig',
      'auditLogs',
      'sites'
    ];
    this.cache = {};
    this._writeQueue = Promise.resolve();
    this._initPromise = this._init();
  }

  async _init() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }

    const seed = getSeedData();

    if (!fs.existsSync(this.excelPath) && config.BUNDLED_DATA_DIR && config.BUNDLED_DATA_DIR !== this.dataDir) {
      const bundledExcel = path.join(config.BUNDLED_DATA_DIR, 'database.xlsx');
      if (fs.existsSync(bundledExcel)) {
        fs.copyFileSync(bundledExcel, this.excelPath);
      }
    }

    if (fs.existsSync(this.excelPath)) {
      try {
        await this._loadFromExcel(seed);
        return;
      } catch (err) {
        logger.error(`Failed to load Excel database (${this.excelPath}), falling back to seed: ${err.message}`);
      }
    }

    // Initialize from existing JSON files if present, otherwise from seedData
    let loadedFromJson = false;
    for (const col of this.collections) {
      const jsonPath = path.join(this.dataDir, `${col}.json`);
      if (fs.existsSync(jsonPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
          this.cache[col] = parsed;
          loadedFromJson = true;
          continue;
        } catch (e) {
          // ignore and fall back to seed
        }
      }
      this.cache[col] = JSON.parse(JSON.stringify(seed[col] !== undefined ? seed[col] : []));
    }

    await this._writeWorkbookToDisk();
    logger.info(`${loadedFromJson ? 'Migrated JSON data to' : 'Seeded'} Excel database at ${this.excelPath}`);
  }

  async _loadFromExcel(seed) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(this.excelPath);

    let needsResave = false;

    for (const col of this.collections) {
      const sheet = workbook.getWorksheet(col);
      if (!sheet) {
        this.cache[col] = JSON.parse(JSON.stringify(seed[col] !== undefined ? seed[col] : []));
        needsResave = true;
        continue;
      }

      if (OBJECT_COLLECTIONS.has(col)) {
        const obj = {};
        sheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;
          const key = normalizeCellValue(row.getCell(1).value);
          if (key === null || key === undefined || key === '') return;
          const decoded = decodeCellValue(row.getCell(2).value);
          if (decoded !== undefined) {
            obj[String(key)] = decoded;
          }
        });
        if (Object.keys(obj).length === 0 && seed[col]) {
          this.cache[col] = JSON.parse(JSON.stringify(seed[col]));
          needsResave = true;
        } else {
          this.cache[col] = obj;
        }
      } else {
        const headers = [];
        const headerRow = sheet.getRow(1);
        headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
          const h = normalizeCellValue(cell.value);
          if (h) headers[colNumber] = String(h);
        });

        const items = [];
        sheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;
          const item = {};
          let hasValue = false;
          for (let colNum = 1; colNum < headers.length; colNum++) {
            const key = headers[colNum];
            if (!key) continue;
            const decoded = decodeCellValue(row.getCell(colNum).value);
            if (decoded !== undefined) {
              item[key] = decoded;
              hasValue = true;
            }
          }
          if (hasValue) items.push(item);
        });

        if (items.length === 0 && REQUIRED_SEED_COLLECTIONS.has(col) && Array.isArray(seed[col]) && seed[col].length > 0) {
          this.cache[col] = JSON.parse(JSON.stringify(seed[col]));
          needsResave = true;
        } else {
          this.cache[col] = items;
        }
      }
    }

    if (needsResave) {
      await this._writeWorkbookToDisk();
    }
    logger.info(`Loaded Excel database from ${this.excelPath}`);
  }

  async _writeWorkbookToDisk() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Construction Site Management System';
    workbook.modified = new Date();

    for (const col of this.collections) {
      const sheet = workbook.addWorksheet(col, {
        views: [{ state: 'frozen', ySplit: 1 }]
      });

      const data = this.cache[col];

      if (OBJECT_COLLECTIONS.has(col)) {
        const headerRow = sheet.addRow(['key', 'value']);
        this._styleHeaderRow(headerRow);
        if (data && typeof data === 'object' && !Array.isArray(data)) {
          for (const [k, v] of Object.entries(data)) {
            sheet.addRow([k, encodeCellValue(v)]);
          }
        }
        sheet.getColumn(1).width = 28;
        sheet.getColumn(2).width = 60;
      } else {
        const items = Array.isArray(data) ? data : [];
        const keySet = new Set();
        for (const item of items) {
          if (item && typeof item === 'object') {
            for (const k of Object.keys(item)) {
              keySet.add(k);
            }
          }
        }
        const headers = Array.from(keySet);
        if (headers.length > 0) {
          const headerRow = sheet.addRow(headers);
          this._styleHeaderRow(headerRow);
          for (const item of items) {
            const rowValues = headers.map(h => encodeCellValue(item ? item[h] : null));
            sheet.addRow(rowValues);
          }
          headers.forEach((h, idx) => {
            sheet.getColumn(idx + 1).width = Math.min(Math.max(h.length + 6, 16), 45);
          });
        }
      }
    }

    const tempPath = `${this.excelPath}.${Date.now()}.${Math.random().toString(36).substring(2, 7)}.tmp`;
    try {
      await workbook.xlsx.writeFile(tempPath);
      fs.renameSync(tempPath, this.excelPath);
    } catch (err) {
      if (fs.existsSync(tempPath)) {
        try { fs.unlinkSync(tempPath); } catch (e) {}
      }
      logger.error(`Atomic Excel write failure for ${this.excelPath}: ${err.message}`);
      throw err;
    }
  }

  _styleHeaderRow(row) {
    row.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    row.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' }
    };
    row.height = 22;
  }

  _enqueueWrite() {
    this._writeQueue = this._writeQueue
      .then(() => this._writeWorkbookToDisk())
      .catch(err => {
        logger.error(`Queued Excel write error: ${err.message}`);
      });
    return this._writeQueue;
  }

  async ready() {
    await this._initPromise;
  }

  async flush() {
    await this._initPromise;
    await this._writeQueue;
  }

  // --- Synchronous Collection API (compatible with JsonDatabase) ---

  read(collectionName) {
    if (this.cache[collectionName] !== undefined) {
      return JSON.parse(JSON.stringify(this.cache[collectionName]));
    }
    return OBJECT_COLLECTIONS.has(collectionName) ? {} : [];
  }

  write(collectionName, data) {
    this.cache[collectionName] = JSON.parse(JSON.stringify(data));
    this._enqueueWrite();
  }

  getAll(collectionName) {
    return this.read(collectionName);
  }

  getById(collectionName, id) {
    const items = this.getAll(collectionName);
    if (!Array.isArray(items)) return null;
    return items.find(item => item.id === id) || null;
  }

  insert(collectionName, item) {
    const items = this.getAll(collectionName);
    if (!Array.isArray(items)) {
      throw new Error(`Collection ${collectionName} is not an array`);
    }
    const cloned = JSON.parse(JSON.stringify(item));
    items.unshift(cloned);
    this.write(collectionName, items);
    return cloned;
  }

  update(collectionName, id, updates) {
    const items = this.getAll(collectionName);
    if (!Array.isArray(items)) return null;
    const index = items.findIndex(item => item.id === id);
    if (index === -1) return null;

    items[index] = {
      ...items[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.write(collectionName, items);
    return JSON.parse(JSON.stringify(items[index]));
  }

  remove(collectionName, id) {
    const items = this.getAll(collectionName);
    if (!Array.isArray(items)) return false;
    const initialLen = items.length;
    const filtered = items.filter(item => item.id !== id);
    if (filtered.length !== initialLen) {
      this.write(collectionName, filtered);
      return true;
    }
    return false;
  }

  find(collectionName, predicateFn) {
    const items = this.getAll(collectionName);
    if (!Array.isArray(items)) return [];
    return items.filter(predicateFn);
  }

  logEvent(type, level, message, details = {}) {
    const entry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      type,
      level,
      message,
      details
    };
    try {
      const logs = this.getAll('auditLogs');
      logs.unshift(entry);
      if (logs.length > 1000) {
        logs.length = 1000;
      }
      this.write('auditLogs', logs);
    } catch (e) {
      logger.error(`Failed to record audit log: ${e.message}`);
    }
    return entry;
  }
}

const db = new ExcelDatabase();
module.exports = db;

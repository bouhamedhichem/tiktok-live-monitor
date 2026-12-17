const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { stringify } = require('csv-stringify/sync');
const ExcelJS = require('exceljs');
const config = require('../config');
const logger = require('./logger');

function ensureExportsDir() {
  fs.mkdirSync(config.paths.exportsDir, { recursive: true });
}

function timestampSuffix() {
  return new Date().toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomBytes(3).toString('hex');
}

function safeCell(value) {
  if (typeof value !== 'string') return value;
  const normalized = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return /^[\s]*[=+\-@]/.test(normalized) ? "'" + normalized : normalized;
}

function safeRows(rows) {
  return rows.map((row) => Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, safeCell(value)])
  ));
}

function exportToCsv(rows, baseName) {
  ensureExportsDir();
  const filePath = path.join(config.paths.exportsDir, `${baseName}-${timestampSuffix()}.csv`);
  const csv = stringify(safeRows(rows), { header: true, bom: true });
  fs.writeFileSync(filePath, csv, { encoding: 'utf8', flag: 'wx' });
  logger.info(`Exported ${rows.length} rows to CSV: ${filePath}`);
  return filePath;
}

async function exportToExcel(rows, baseName, sheetName = 'Sheet1') {
  ensureExportsDir();
  const filePath = path.join(config.paths.exportsDir, `${baseName}-${timestampSuffix()}.xlsx`);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TIKSCOPE AI';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName);
  if (rows.length > 0) {
    sheet.columns = Object.keys(rows[0]).map((key) => ({
      header: key,
      key,
      width: Math.min(48, Math.max(18, key.length + 4)),
    }));
    sheet.addRows(safeRows(rows));
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1C1F26' },
    };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = { from: 'A1', to: sheet.getRow(1).getCell(sheet.columnCount).address };
  }

  await workbook.xlsx.writeFile(filePath);
  logger.info(`Exported ${rows.length} rows to Excel: ${filePath}`);
  return filePath;
}

module.exports = { exportToCsv, exportToExcel, safeCell, safeRows };

// Database design: one tab per table, first column is always the unique id
const SCHEMA = {
  products: 'id,name,category,buyPrice,sellPrice,purchased,quantity,reorder,supplier,date',
  stockPurchases: 'id,date,supplierId,productId,qty,unitCost,total,paid',
  stockMovements: 'id,date,productId,type,qty,note,user',
  services: 'id,name,cost,price',
  sales: 'id,date,time,receiptNo,customer,total,discount,paid,balance,method,user',
  saleItems: 'id,saleId,date,type,itemId,name,qty,price,cost',
  expenses: 'id,date,description,category,amount,method,user,reference',
  losses: 'id,date,category,description,amount,user',
  suppliers: 'id,name,phone,email,location,products',
  customers: 'id,name,phone',
  feedback: 'id,date,name,phone,item,rating,comment,reviewed,response',
  dailyReports: 'id,date,revenue,cogs,expenses,losses,grossProfit,netProfit',
  activityLogs: 'id,date,time,user,action',
  users: 'id,username,role,passwordHash,salt'
};

// Run once from the editor
function setup() {
  const ss = SpreadsheetApp.getActive();
  for (const name in SCHEMA) {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    const head = SCHEMA[name].split(',');
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
}

const ATTENDANT_TABLES = ['sales', 'saleItems', 'expenses', 'stockPurchases'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    const key = props.getProperty('ACCESS_KEY'), code = props.getProperty('ADMIN_CODE');
    if (!key || body.key !== key) throw new Error('Unauthorised');
    lock.waitLock(20000);
    let admin = false;
    if (body.admin) {
      const cache = CacheService.getScriptCache(), tries = Number(cache.get('tries') || 0);
      if (tries >= 5) throw new Error('Too many wrong codes. Wait 10 minutes.');
      admin = body.admin === code;
      if (!admin) cache.put('tries', String(tries + 1), 600);
    }
    if (body.action === 'verify') return json({ ok: admin, error: 'Wrong code' });
    if (body.action === 'push') body.items.forEach(i => upsert(i.table, i.record, admin));
    const data = {};
    if (body.action === 'pull') {
      (admin ? Object.keys(SCHEMA).filter(n => n !== 'users') : ['products', 'services']).forEach(n => data[n] = read(n));
      if (!admin) { data.products.forEach(p => delete p.buyPrice); data.services.forEach(v => delete v.cost); }
    }
    return json({ ok: true, data });
  } catch (err) {
    return json({ ok: false, error: err.message });
  } finally { lock.releaseLock(); }
}

// Same id is never added twice. Attendants can add records but not change them.
function upsert(table, rec, admin) {
  if (!SCHEMA[table] || table === 'users') throw new Error('Table not allowed');
  if (!admin && !ATTENDANT_TABLES.includes(table)) throw new Error('Admin only');
  const sh = SpreadsheetApp.getActive().getSheetByName(table);
  const at = read(table).findIndex(r => r.id === rec.id);
  if (at >= 0 && !admin) return;
  const isNew = at < 0;
  if (isNew && table === 'saleItems') {
    const item = read(rec.type === 'product' ? 'products' : 'services').find(r => r.id === rec.itemId);
    if (item) rec.cost = rec.type === 'product' ? item.buyPrice : item.cost;
    if (rec.type === 'product') addStock(rec.itemId, -rec.qty);
  }
  if (isNew && table === 'stockPurchases') addStock(rec.productId, rec.qty);
  const row = SCHEMA[table].split(',').map(h => safe(rec[h]));
  sh.getRange(isNew ? sh.getLastRow() + 1 : at + 2, 1, 1, row.length).setValues([row]);
}

function addStock(id, qty) {
  const at = read('products').findIndex(p => p.id === id);
  if (at < 0) return;
  const col = SCHEMA.products.split(',').indexOf('quantity') + 1;
  const cell = SpreadsheetApp.getActive().getSheetByName('products').getRange(at + 2, col);
  cell.setValue(Number(cell.getValue()) + Number(qty));
}

// Blocks formula injection and keeps leading zeros in phone numbers
function safe(v) {
  if (v === undefined || v === null) return '';
  return typeof v === 'string' && /^([=+\-@]|0\d)/.test(v) ? "'" + v : v;
}

function read(name) {
  const ss = SpreadsheetApp.getActive();
  const [head, ...rows] = ss.getSheetByName(name).getDataRange().getValues();
  const tz = ss.getSpreadsheetTimeZone();
  return rows.map(r => Object.fromEntries(head.map((h, i) =>
    [h, r[i] instanceof Date ? Utilities.formatDate(r[i], tz, h === 'time' ? 'HH:mm' : 'yyyy-MM-dd') : r[i]])));
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

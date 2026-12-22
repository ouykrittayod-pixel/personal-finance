/**
 * เงินของฉัน — ที่เก็บข้อมูลบน Google Sheets
 *
 * ใช้ครั้งแรก: เลือกฟังก์ชัน setup แล้วกด "เรียกใช้" (Run)
 * แล้วกด การทำให้ใช้งานได้ > การทำให้ใช้งานได้รายการใหม่ > เว็บแอป
 *   ดำเนินการในฐานะ: ฉัน   /   ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน
 * "ทุกคน" เรียกได้ แต่ไม่มีรหัสจะไม่ได้ข้อมูลใด ๆ
 *
 * เปลี่ยนรหัส (เช่น มือถือหาย): เรียกใช้ newKey — เครื่องเดิมทุกเครื่องต้องใส่รหัสใหม่
 */
var FOLDER = 'เงินของฉัน (ข้อมูลแอป)';
var BOOK = 'เงินของฉัน · ข้อมูลแอป';
var S_DATA = '_ข้อมูลแอป', S_IN = 'ส่งเข้าแอป';
var CHUNK = 40000, FIRST = 5; // คอลัมน์ของ _ข้อมูลแอป: path, ver, _w, เวลา, ข้อมูลเป็นท่อน ๆ
var IN_HEAD = ['วันที่', 'ประเภท', 'จำนวน', 'หมวด', 'บัญชี/บัตร', 'ไปบัญชี', 'หมายเหตุ', 'รอบ', 'สถานะ'];
var CATS = ['food', 'coffee', 'travel', 'shop', 'fun', 'other'];
var CARDS = ['kbank', 'ktc', 'paynext', 'ais', 'shopee'];

/* ---------- ติดตั้ง ---------- */
function setup() {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var ss = book_(), sh = ss.getSheetByName(S_DATA);
    if (!sh) { sh = ss.insertSheet(S_DATA); sh.getRange('A:Z').setNumberFormat('@'); sh.appendRow(['path', 'ver', 'w', 'at', 'json']); sh.setFrozenRows(1); }
    var inn = ss.getSheetByName(S_IN);
    if (!inn) { inn = ss.insertSheet(S_IN); inn.getRange('A:I').setNumberFormat('@'); inn.appendRow(IN_HEAD); inn.setFrozenRows(1); }
    if (sh.getLastRow() < 2) importBundle_(sh); else Logger.log('มีข้อมูลอยู่แล้ว ไม่นำเข้าทับ');
    importFiles_(sh);
    sh.hideSheet();
  } finally { lock.releaseLock(); }
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'refreshSheets'; }))
    ScriptApp.newTrigger('refreshSheets').timeBased().everyMinutes(10).create();
  prop_('DIRTY', '1'); refreshSheets();
  if (!prop_('KEY_HASH')) newKey(); else Logger.log('ใช้รหัสเดิม (ลืมรหัส ให้เรียกใช้ newKey)');
  Logger.log('ติดตั้งเสร็จ ✅ ชีต: ' + ss.getUrl());
}

function newKey() {
  var k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
  prop_('KEY_HASH', hash_(k));
  Logger.log('รหัสเข้าแอป (เก็บไว้เอง อย่าส่งให้ใคร):\n\n' + k + '\n');
}

function importBundle_(sh) {
  var it = folder_().getFilesByName('data.json'); if (!it.hasNext()) { Logger.log('ไม่พบ data.json เริ่มแบบข้อมูลว่าง'); return; }
  var docs = JSON.parse(it.next().getBlob().getDataAsString('UTF-8')).docs;
  var rows = Object.keys(docs).sort().map(function (p) { return row_(p, 1, docs[p]); });
  put_(sh, 2, rows); bump_(); Logger.log('นำเข้าข้อมูล ' + rows.length + ' ชุด');
}
// ไฟล์แนบเดิม (files-1.zip, files-2.zip, …) วางในโฟลเดอร์ทีหลังแล้วเรียกใช้ setup ซ้ำได้
function importFiles_(sh) {
  var dir = folder_(), it = dir.getFilesByName('data.json'), map = JSON.parse(prop_('FILEMAP') || '{}'), n = 0, zips = 0; if (!it.hasNext()) return;
  var meta = JSON.parse(it.next().getBlob().getDataAsString('UTF-8')).files || {}, all = dir.getFiles(), list = [];
  while (all.hasNext()) { var f = all.next(); if (/^files-\d+\.zip$/.test(f.getName()) && !prop_('ZIP_' + f.getName())) list.push(f); }
  list.forEach(function (z) {
    Utilities.unzip(z.getBlob().setContentType('application/zip')).forEach(function (b) {
      var id = b.getName().split('/').pop(); if (map[id] || !meta[id]) return;
      map[id] = sub_('ไฟล์แนบ').createFile(b.setContentType(meta[id].type).setName(meta[id].name)).getId(); n++;
      prop_('FILEMAP', JSON.stringify(map));
    });
    prop_('ZIP_' + z.getName(), '1'); zips++;
  });
  // ชี้ลิงก์ในข้อมูลไปที่ไฟล์ใหม่ใน Drive
  var docs = read_(sh), ch = [];
  Object.keys(docs).forEach(function (p) {
    var j = docs[p].json; Object.keys(map).forEach(function (id) { j = j.split(id).join(map[id]); });
    if (j !== docs[p].json) { var d = JSON.parse(j); d._w = 'files-' + new Date().getTime().toString(36) + ch.length; ch.push([p, d]); }
  });
  if (ch.length) save_(sh, docs, ch);
  var left = Object.keys(meta).filter(function (id) { return !map[id]; }).length;
  Logger.log('ไฟล์แนบ: นำเข้า ' + n + ' ไฟล์' + (left ? ' · ยังขาด ' + left + ' ไฟล์ (วาง files-*.zip ในโฟลเดอร์ แล้วเรียกใช้ setup อีกครั้ง)' : ' · ครบแล้ว'));
}

/* ---------- ช่องทางที่แอปเรียก ---------- */
function doGet() { return ContentService.createTextOutput('ok'); }
function doPost(e) {
  var q; try { q = JSON.parse(e.postData.contents); } catch (_) { return out_({ error: 'bad' }); }
  var h = prop_('KEY_HASH');
  if (!h || typeof q.key !== 'string' || hash_(q.key) !== h) return out_({ error: 'auth' });
  if (!Object.prototype.hasOwnProperty.call(API, q.op)) return out_({ error: 'bad' });
  try { return out_(API[q.op](q)); } catch (err) { return out_({ error: 'server', msg: String(err && err.message || err) }); }
}

var API = {
  snapshots: function () {
    var it = sub_('สำรอง').getFiles(), files = [];
    while (it.hasNext()) {
      var f = it.next();
      if (/^(สำรอง |ก่อนกู้คืน ).*\.json$/.test(f.getName())) files.push({ id: f.getId(), at: f.getDateCreated().getTime(), name: f.getName() });
    }
    return { files: files.sort(function(a,b){ return b.at - a.at; }).slice(0,30) };
  },
  recovery: function (q) {
    var file = null;
    var it = sub_('สำรอง').getFiles();
    while (it.hasNext()) { var f = it.next(); if (f.getId() === q.id && /^(สำรอง |ก่อนกู้คืน ).*\.json$/.test(f.getName())) { file = f; break; } }
    if (!file) throw new Error('ไม่พบไฟล์สำรอง');
    var raw = file.getBlob().getDataAsString(), docs = JSON.parse(raw).docs;
    if (!docs || !docs['fin/config'] || !Array.isArray((docs['fin/accounts'] || {}).items)) throw new Error('ข้อมูลสำรองไม่ครบ');
    return locked_(function () {
      var sh = book_().getSheetByName(S_DATA), all = read_(sh), current = {};
      Object.keys(all).forEach(function(p){ current[p] = JSON.parse(all[p].json); });
      var paths = Object.keys(docs).sort();
      paths.forEach(function(p) {
        if (!/^(fin|cycles)\/[\w-]{1,40}$/.test(p) || !docs[p] || typeof docs[p] !== 'object' || Array.isArray(docs[p])) throw new Error('รูปแบบข้อมูลไม่ถูกต้อง');
      });
      var before = JSON.stringify({docs:current}), token = hash_(raw + '\n' + before);
      var compatible = JSON.stringify(paths) === JSON.stringify(Object.keys(current).sort());
      var changes = paths.filter(function(p){ return JSON.stringify(current[p]) !== JSON.stringify(docs[p]); });
      if (!q.apply) return { token:token, compatible: compatible, changes:changes, current: (current['fin/accounts'] || {}).items || [], saved:docs['fin/accounts'].items };
      if (q.apply !== token || !compatible || !changes.length) throw new Error('ข้อมูลเปลี่ยนหรือชุดข้อมูลไม่ตรงกัน กรุณาตรวจใหม่');
      var copy = sub_('สำรอง').createFile('ก่อนกู้คืน ' + new Date().getTime() + '.json', before, 'application/json');
      if (copy.getBlob().getDataAsString() !== before) throw new Error('ตรวจสำเนาก่อนกู้คืนไม่ผ่าน');
      var id = Utilities.getUuid();
      save_(sh, all, changes.map(function(p){ docs[p]._w = id; return [p, docs[p]]; }));
      return {ok:true};
    });
  },

  // ส่งเฉพาะชุดข้อมูลที่เครื่องนั้นยังไม่มี · q.have = {path: ver}
  sync: function (q) {
    var ss = book_(), inn = ss.getSheetByName(S_IN);
    if (inn && inn.getLastRow() > 1 && inn.getRange(2, 1, inn.getLastRow() - 1, IN_HEAD.length).getDisplayValues().some(waiting_)) locked_(function () { inbox_(ss); });
    var rev = prop_('REV') || '0'; if (q.rev && q.rev === rev) return { rev: rev, docs: {} };
    // อ่านขณะถือล็อก จะได้ไม่เห็นข้อมูลที่เขียนไปครึ่งเดียว
    return locked_(function () {
      var all = read_(ss.getSheetByName(S_DATA)), have = q.have || {}, docs = {};
      Object.keys(all).forEach(function (p) { if (all[p].ver !== have[p]) docs[p] = { ver: all[p].ver, data: JSON.parse(all[p].json) }; });
      return { rev: prop_('REV') || '0', docs: docs, gone: Object.keys(have).filter(function (p) { return !all[p]; }) };
    });
  },
  // บันทึกทั้งชุดหรือไม่บันทึกเลย · list = [{path, data, base}] โดย base = _w ล่าสุดที่เครื่องนั้นเห็น
  commit: function (q) {
    var list = q.list || []; if (!list.length) return { ok: true, vers: {} };
    list.forEach(function (x) { if (!/^(fin|cycles)\/[\w-]{1,40}$/.test(x.path) || !x.data || typeof x.data !== 'object' || !x.data._w) throw new Error('ข้อมูลไม่ถูกต้อง'); });
    return locked_(function () {
      var sh = book_().getSheetByName(S_DATA), all = read_(sh), vers = {};
      // ส่งซ้ำหลังเน็ตหลุด: ครั้งก่อนบันทึกไปแล้ว
      if (list.every(function (x) { return all[x.path] && all[x.path].w === x.data._w; })) { list.forEach(function (x) { vers[x.path] = all[x.path].ver; }); return { ok: true, vers: vers }; }
      if (list.some(function (x) { return ((all[x.path] && all[x.path].w) || null) !== (x.base || null); })) {
        var docs = {}; list.forEach(function (x) { var a = all[x.path]; docs[x.path] = a ? { ver: a.ver, data: JSON.parse(a.json) } : null; });
        return { conflict: true, docs: docs };
      }
      backup_(all);
      save_(sh, all, list.map(function (x) { return [x.path, x.data]; }));
      list.forEach(function (x) { vers[x.path] = all[x.path].ver; });
      return { ok: true, vers: vers };
    });
  },
  upload: function (q) {
    var type = String(q.type || 'application/octet-stream'); if (!/^(image\/[\w.+-]+|application\/pdf)$/.test(type)) throw new Error('แนบได้เฉพาะรูปกับ PDF');
    var b = Utilities.newBlob(Utilities.base64Decode(q.b64), type, String(q.name || 'ไฟล์').slice(0, 150));
    var f = sub_('ไฟล์แนบ').createFile(b); return { id: f.getId(), contentType: type, sizeBytes: b.getBytes().length };
  },
  remove: function (q) {
    var att = sub_('ไฟล์แนบ').getId(), f = DriveApp.getFileById(String(q.id)), ps = f.getParents(), mine = false;
    while (ps.hasNext()) if (ps.next().getId() === att) mine = true;
    if (!mine) throw new Error('ไม่ใช่ไฟล์ของแอป'); f.setTrashed(true); return { ok: true };
  },
  // ชีต "รายได้": ใช้ได้เฉพาะไฟล์ที่ตั้งไว้ในการตั้งค่าของแอป
  sheet: function (q) {
    var c = read_(book_().getSheetByName(S_DATA))['fin/config'], id = c && (JSON.parse(c.json).incomeSheet || {}).spreadsheetId; if (!id) return { error: 'tool_error' };
    var m = /^'(\d{4})'!([A-Z]+\d+(?::[A-Z]+\d+)?)$/.exec(String(q.range)); if (!m) return { error: 'tool_error' };
    var sh = SpreadsheetApp.openById(id).getSheetByName(m[1]); if (!sh) return { error: 'tool_error' };
    var r = sh.getRange(m[2]);
    if (q.act === 'get') return { values: r.getDisplayValues() };
    if (q.act === 'set') { r.setValues(q.values); return { ok: true }; }
    if (q.act === 'formula') { if (!/^=[\d.]+\+[\d.]+$/.test(q.values[0][0])) throw new Error('สูตรไม่ถูกต้อง'); r.setFormulas(q.values); return { ok: true }; }
    return { error: 'bad' };
  }
};

/* ---------- แท็บ "ส่งเข้าแอป": พิมพ์เองหรือให้ Claude เติมแถว แล้วแอปลงรายการและปรับยอดบัญชีให้ ---------- */
function inbox_(ss) {
  var inn = ss.getSheetByName(S_IN), last = inn.getLastRow(); if (last < 2) return;
  var sh = ss.getSheetByName(S_DATA), all = read_(sh), rows = inn.getRange(2, 1, last - 1, IN_HEAD.length).getDisplayValues(), docs = {}, status = [];
  var get = function (p, readOnly) { if (readOnly && !docs[p]) return all[p] ? JSON.parse(all[p].json) : {}; if (!docs[p]) docs[p] = all[p] ? JSON.parse(all[p].json) : {}; return docs[p]; };
  rows.forEach(function (r, i) {
    if (!waiting_(r)) return;
    var keep = JSON.stringify(docs);
    try { inboxRow_(r, get, 'i' + new Date().getTime().toString(36) + i); status.push([i + 2, '✅ ลงแล้ว ' + now_()]); }
    catch (err) { docs = JSON.parse(keep); status.push([i + 2, '⚠️ ' + err.message]); }
  });
  var paths = Object.keys(docs);
  if (paths.length) {
    backup_(all);
    // Fail closed if the execution stops between saving data and acknowledging it.
    status.forEach(function (s) {
      if (/^✅/.test(s[1])) inn.getRange(s[0], 9).setValue('⏸ ตรวจยอดก่อนลองใหม่ ถ้ายังไม่ลงให้ล้างสถานะ ถ้าลงแล้วใส่ ✅');
    });
    SpreadsheetApp.flush(); paths.forEach(function (p, k) { docs[p]._w = 'sheet-' + new Date().getTime().toString(36) + k; }); save_(sh, all, paths.map(function (p) { return [p, docs[p]]; })); }
  status.forEach(function (s) { if (rows[s[0] - 2][8] !== s[1]) inn.getRange(s[0], 9).setValue(s[1]); });
}
// แถวที่กรอกครบพอจะลงได้และยังไม่ได้ลง (แถว ⚠️ แก้แล้วแอปลองใหม่ให้เอง)
function waiting_(r) { return !/^(✅|⏸)/.test(r[8]) && (r[1].trim() === 'แก้ข้อมูล' || !!(r[0].trim() && r[1].trim() && r[2].trim())); }
function inboxRow_(r, get, id) {
  var kind = r[1].trim();
  // แก้ละเอียด (สำหรับ Claude): หมวด = path, หมายเหตุ = {"merge":{…},"append":{"ชื่อลิสต์":[…]}}
  if (kind === 'แก้ข้อมูล') {
    if (!/^(fin|cycles)\/[\w-]{1,40}$/.test(r[3])) throw new Error('path ไม่ถูกต้อง');
    var j; try { j = JSON.parse(r[6]); } catch (_) { throw new Error('JSON ไม่ถูกต้อง'); }
    var d = get(r[3]); merge_(d, j.merge || {});
    Object.keys(j.append || {}).forEach(function (k) { if (d[k] && !Array.isArray(d[k])) throw new Error(k + ' ไม่ใช่ลิสต์'); d[k] = (d[k] || []).concat(j.append[k]); });
    return;
  }
  var date = r[0].trim(); if (!/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)) throw new Error('วันที่ต้องเป็นแบบ 2026-12-25');
  if (new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date) throw new Error('ไม่มีวันนี้ในปฏิทิน');
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(r[2])) throw new Error('ตรวจจำนวนเงินและทศนิยมไม่เกิน 2 ตำแหน่ง');
  var amt = Number(String(r[2]).replace(/,/g, '')); if (!Number.isSafeInteger(Math.round(amt * 100)) || r[2] === '') throw new Error('จำนวนไม่ถูกต้อง');
  if (kind !== 'ปรับยอด' && !(amt > 0)) throw new Error('จำนวนต้องมากกว่า 0');
  var ym = r[7].trim() || cycleOf_(date, (get('fin/config', true) || {}).payday); if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(ym)) throw new Error('รอบต้องเป็นแบบ 2026-12');
  var A = get('fin/accounts'), c = get('cycles/' + ym), who = r[4].trim(), note = r[6].trim();
  if (!Array.isArray(A.items)) throw new Error('ยังไม่มีบัญชี');
  var acct = function (s) {
    s = s.trim(); var hit = A.items.filter(function (x) { return x.name === s; }); if (!hit.length) hit = A.items.filter(function (x) { return s && x.name.indexOf(s) >= 0; });
    if (hit.length !== 1) throw new Error(hit.length ? 'ชื่อบัญชีตรงหลายบัญชี: ' + s : 'ไม่พบบัญชี: ' + s); return hit[0];
  };
  var move = function (a, n) { a.amount = Math.round((a.amount + n) * 100) / 100; };
  var add = function (k, x) { c[k] = (c[k] || []).concat([x]); };
  if (kind === 'จ่าย') {
    var cat = r[3].trim() || 'other'; if (CATS.indexOf(cat) < 0) throw new Error('หมวดต้องเป็น ' + CATS.join(' '));
    if (CARDS.indexOf(who) >= 0) add('spend', { id: 's' + id, date: date, amount: amt, cat: cat, note: note, via: who });
    else { var a = acct(who); add('spend', { id: 's' + id, date: date, amount: amt, cat: cat, note: note, via: 'cash', acct: a.name }); move(a, -amt); }
  } else if (kind === 'เข้า') { var b = acct(who); add('extra', { id: 'x' + id, date: date, amount: amt, name: note || 'เงินเข้า', acct: b.name }); move(b, amt); }
  else if (kind === 'โอน') { var f = acct(who), t = acct(r[5]); if (f === t) throw new Error('บัญชีต้นทางกับปลายทางเหมือนกัน'); add('transfers', { id: 't' + id, date: date, amount: amt, from: f.name, to: t.name, note: note }); move(f, -amt); move(t, amt); }
  else if (kind === 'ปรับยอด') { var g = acct(who), diff = Math.round((amt - g.amount) * 100) / 100; if (diff) { add('moves', { id: 'm' + id, date: date, amount: diff, kind: 'adj', what: note || 'แก้ยอดให้ตรงธนาคาร', acct: g.name }); g.amount = amt; } }
  else throw new Error('ประเภทต้องเป็น จ่าย เข้า โอน หรือ ปรับยอด');
  A.at = now_().replace(' ', 'T');
}
function cycleOf_(date, rules) {
  rules = rules || {};
  var ym = date.slice(0, 7), pay = (rules.overrides || {})[ym];
  if (!pay) {
    var d = new Date(ym + '-' + ('0' + (rules.day || 25)).slice(-2) + 'T00:00:00Z');
    var holidays = (rules.holidays || []).map(function (h) { return h.date; });
    for (var i = 0; i < 10; i++) {
      if (d.getUTCDay() % 6 && holidays.indexOf(d.toISOString().slice(0, 10)) < 0) break;
      d.setUTCDate(d.getUTCDate() - 1);
    }
    pay = d.toISOString().slice(0, 10);
  }
  return date >= pay ? ym : new Date(Date.UTC(Number(ym.slice(0,4)), Number(ym.slice(5)) - 2, 1)).toISOString().slice(0,7);
}
function merge_(d, x) { Object.keys(x).forEach(function (k) { if (k === '__proto__') return; var v = x[k]; if (v === null) delete d[k]; else if (typeof v === 'object' && !Array.isArray(v) && d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) merge_(d[k], v); else d[k] = v; }); }

/* ---------- แท็บอ่านง่าย (อัปเดตทุก 10 นาทีเมื่อมีการแก้) ---------- */
function refreshSheets() {
  if (prop_('DIRTY') !== '1') return;
  var ss = book_(), all = {};
  locked_(function () { prop_('DIRTY', '0'); all = read_(ss.getSheetByName(S_DATA)); });
  var j = function (p) { return all[p] ? JSON.parse(all[p].json) : {}; };
  table_(ss, 'ยอดบัญชี', ['บัญชี', 'ยอด'], (j('fin/accounts').items || []).map(function (x) { return [x.name, x.amount]; }));
  var spend = [], move = [];
  Object.keys(all).filter(function (p) { return /^cycles\//.test(p); }).forEach(function (p) {
    var c = j(p), ym = p.slice(7);
    (c.spend || []).forEach(function (x) { spend.push([x.date, ym, x.note || '', x.cat, x.amount, x.acct || x.via]); });
    (c.extra || []).forEach(function (x) { move.push([x.date, ym, 'เงินเข้า', x.name, x.amount, x.acct || '']); });
    (c.transfers || []).forEach(function (x) { move.push([x.date, ym, 'โอน', x.note || '', x.amount, x.from + ' → ' + x.to]); });
    (c.loans || []).forEach(function (x) { move.push([x.date, ym, 'หนี้', x.name, x.amount, x.acct || '']); });
    (c.moves || []).forEach(function (x) { move.push([x.date, ym, 'อื่น ๆ', x.what || '', x.amount, x.acct || '']); });
  });
  var desc = function (a, b) { return String(b[0]).localeCompare(String(a[0])); };
  table_(ss, 'รายจ่าย', ['วันที่', 'รอบ', 'รายการ', 'หมวด', 'จำนวน', 'จ่ายจาก'], spend.sort(desc));
  table_(ss, 'เงินเข้าและโอน', ['วันที่', 'รอบ', 'ประเภท', 'รายการ', 'จำนวน', 'บัญชี'], move.sort(desc));
}
function table_(ss, name, head, rows) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name); sh.clearContents();
  // ข้อความที่ขึ้นต้นด้วย = + - @ ต้องไม่กลายเป็นสูตร
  var safe = [head].concat(rows).map(function (r) { return r.map(function (v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v === undefined || v === null ? '' : v; }); });
  sh.getRange(1, 1, safe.length, head.length).setValues(safe); sh.setFrozenRows(1);
}

/* ---------- ของใช้ภายใน ---------- */
function prop_(k, v) { var P = PropertiesService.getScriptProperties(); if (v === undefined) return P.getProperty(k); P.setProperty(k, v); return v; }
function hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function now_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'); }
function locked_(fn) { var l = LockService.getScriptLock(); l.waitLock(20000); try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }
function bump_() { prop_('REV', String(Number(prop_('REV') || 0) + 1)); prop_('DIRTY', '1'); }
function folder_() { var id = prop_('FOLDER_ID'); if (id) return DriveApp.getFolderById(id); var it = DriveApp.getFoldersByName(FOLDER), f = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER); prop_('FOLDER_ID', f.getId()); return f; }
function sub_(name) { var k = 'SUB_' + name, id = prop_(k); if (id) return DriveApp.getFolderById(id); var d = folder_(), it = d.getFoldersByName(name), f = it.hasNext() ? it.next() : d.createFolder(name); prop_(k, f.getId()); return f; }
function book_() {
  var id = prop_('SHEET_ID'); if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.getActiveSpreadsheet(); if (!ss) { ss = SpreadsheetApp.create(BOOK); DriveApp.getFileById(ss.getId()).moveTo(folder_()); }
  prop_('SHEET_ID', ss.getId()); return ss;
}
function row_(path, ver, data) {
  var s = JSON.stringify(data), r = [path, String(ver), data._w || '', now_()];
  // ทุกท่อนขึ้นต้นด้วย ~ ชีตจะได้ไม่ตีความเป็นสูตรหรือตัวเลข
  for (var i = 0; i < s.length; i += CHUNK) r.push('~' + s.slice(i, i + CHUNK)); return r;
}
function put_(sh, at, rows) {
  var w = Math.max.apply(null, rows.map(function (r) { return r.length; }).concat([sh.getLastColumn()]));
  sh.getRange(at, 1, rows.length, w).setNumberFormat('@').setValues(rows.map(function (r) { return r.concat(new Array(w - r.length).fill('')); }));
}
function read_(sh) {
  var v = sh.getDataRange().getValues(), all = {};
  for (var i = 1; i < v.length; i++) if (v[i][0]) all[v[i][0]] = { row: i + 1, ver: Number(v[i][1]), w: String(v[i][2]) || null, json: v[i].slice(FIRST - 1).map(function (x) { return String(x).slice(1); }).join('') };
  return all;
}
function save_(sh, all, list) {
  if (!list.length) return;
  var last = sh.getLastRow(), next = last + 1, first = next, end = 0;
  var updates = list.map(function (x) {
    var a = all[x[0]], ver = a ? a.ver + 1 : 1, at = a ? a.row : next++;
    first = Math.min(first, at); end = Math.max(end, at);
    return { at: at, row: row_(x[0], ver, x[1]), data: x[1] };
  });
  // One range write for the complete set, preserving intervening storage rows.
  var rows = first <= last && end > first ? sh.getRange(first, 1, Math.min(last, end) - first + 1, sh.getLastColumn()).getValues() : [];
  updates.forEach(function (u) { rows[u.at - first] = u.row; });
  put_(sh, first, rows);
  SpreadsheetApp.flush();
  updates.forEach(function (u) {
    all[u.row[0]] = { row: u.at, ver: Number(u.row[1]), w: u.data._w, json: JSON.stringify(u.data) };
  });
  bump_();
}
// สำรองวันละครั้งก่อนการแก้ครั้งแรกของวัน เก็บ 30 ไฟล์ล่าสุด
function backup_(all) {
  var day = now_().slice(0, 10); if (prop_('BACKUP') === day) return;
  var docs = {}; Object.keys(all).forEach(function (p) { docs[p] = JSON.parse(all[p].json); });
  var dir = sub_('สำรอง'); dir.createFile('สำรอง ' + day + '.json', JSON.stringify({ docs: docs }), 'application/json'); prop_('BACKUP', day);
  var fs = [], it = dir.getFiles(); while (it.hasNext()) fs.push(it.next());
  fs.sort(function (a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); }).slice(30).forEach(function (f) { f.setTrashed(true); });
}

require('dotenv').config();
const express = require('express');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');
const webpush = require('web-push');
const cron = require('node-cron');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Supabase ----------
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.warn('SUPABASE_URL / SUPABASE_SERVICE_KEY not set - the app will not be able to read or write data until these are added.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// ---------- Developer mode ----------
const DEV_PASSCODE = process.env.DEV_PASSCODE || null;
if (!DEV_PASSCODE) {
  console.warn('DEV_PASSCODE not set - developer mode will be unavailable until it is added.');
}

async function logActivity(memberId, action, detail) {
  try {
    await supabase.from('activity_log').insert({ member_id: memberId || null, action, detail: detail || null });
  } catch (e) {
    console.error('Activity log failed:', e.message);
  }
}

function londonTodayStr() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
}

// The shopping "week" is identified by its delivery date - the upcoming (or today's) Sunday,
// EXCEPT on Saturday/Sunday (after the Friday deadline), when new items roll into the week after -
// since by then the current week's list is effectively already being shopped for.
function currentShoppingCycleKey() {
  const [y, m, d] = londonTodayStr().split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  const dow = base.getUTCDay(); // 0 = Sunday, 6 = Saturday
  const daysUntilSunday = (7 - dow) % 7;
  const target = new Date(base);
  target.setUTCDate(target.getUTCDate() + daysUntilSunday);
  if (dow === 0 || dow === 6) target.setUTCDate(target.getUTCDate() + 7);
  return target.toISOString().slice(0, 10);
}

// ---------- Push setup ----------
const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY;
const VAPID_CONTACT = process.env.VAPID_CONTACT_EMAIL || 'mailto:admin@example.com';

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_CONTACT, VAPID_PUBLIC, VAPID_PRIVATE);
} else {
  console.warn('VAPID keys not set - push notifications will not work until you add them to .env');
}

// ---------- API: activity / developer mode ----------
function requireDevPasscode(req, res) {
  if (!DEV_PASSCODE || req.query.passcode !== DEV_PASSCODE) {
    res.status(403).json({ error: 'Incorrect passcode' });
    return false;
  }
  return true;
}

app.get('/api/force-signout-check', async (req, res) => {
  const { data } = await supabase.from('app_settings').select('value').eq('key', 'force_signout_at').maybeSingle();
  res.json({ forceSignOutAt: data ? data.value : null });
});

app.post('/api/dev/force-signout', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const now = new Date().toISOString();
  const { error } = await supabase.from('app_settings').upsert({ key: 'force_signout_at', value: now }, { onConflict: 'key' });
  if (error) return res.status(500).json({ error: error.message });
  logActivity(null, 'signed everyone out', 'so they can set a PIN');
  res.json({ ok: true });
});

app.post('/api/log-signin', async (req, res) => {
  const { memberId } = req.body;
  if (memberId) await logActivity(memberId, 'signed in');
  res.json({ ok: true });
});

app.get('/api/activity', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const { data, error } = await supabase
    .from('activity_log')
    .select('id, member_id, action, detail, created_at')
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/members/:id/reset-pin', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const { error } = await supabase.from('members').update({ pin_hash: null }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(req.params.id, "PIN reset by developer - they'll set a new one next sign-in");
  res.json({ ok: true });
});

app.delete('/api/members/:id', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const id = req.params.id;
  const { data: existing } = await supabase.from('members').select('name').eq('id', id).maybeSingle();
  const name = existing ? existing.name : id;

  // Personal-only data: remove entirely.
  await supabase.from('responses').delete().eq('member_id', id);
  await supabase.from('rota_claims').delete().eq('member_id', id);
  await supabase.from('subscriptions').delete().eq('member_id', id);

  // Shared family content they created: keep the content, just unlink them as author.
  await supabase.from('notices').update({ member_id: null }).eq('member_id', id);
  await supabase.from('events').update({ member_id: null }).eq('member_id', id);
  await supabase.from('meals').update({ updated_by: null }).eq('updated_by', id);
  await supabase.from('shopping_items').update({ member_id: null }).eq('member_id', id);
  await supabase.from('activity_log').update({ member_id: null }).eq('member_id', id);

  const { error } = await supabase.from('members').delete().eq('id', id);
  if (error) return res.status(500).json({ error: error.message });

  logActivity(null, 'deleted a household member', name);
  res.json({ ok: true });
});

app.post('/api/members/:id/set-beta', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const { isBeta } = req.body;
  const { error } = await supabase.from('members').update({ is_beta: !!isBeta }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(req.params.id, isBeta ? 'added to beta testing' : 'removed from beta testing');
  res.json({ ok: true });
});

app.get('/api/dev/overview', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const currentMonth = londonTodayStr().slice(0, 7);

  const [membersRes, subsRes, rotaRes, signInsRes] = await Promise.all([
    supabase.from('members').select('id, name, pin_hash, is_beta, always_out'),
    supabase.from('subscriptions').select('member_id'),
    supabase.from('rota_claims').select('type, date, member_id'),
    supabase.from('activity_log').select('member_id, created_at').eq('action', 'signed in').order('created_at', { ascending: false }),
  ]);

  const subscribedIds = new Set((subsRes.data || []).map(s => s.member_id).filter(Boolean));
  const lastSignIn = {};
  (signInsRes.data || []).forEach(row => { if (row.member_id && !lastSignIn[row.member_id]) lastSignIn[row.member_id] = row.created_at; });

  const overview = (membersRes.data || []).map(m => {
    const cookAll = (rotaRes.data || []).filter(r => r.type === 'cook' && r.member_id === m.id).length;
    const cookMonth = (rotaRes.data || []).filter(r => r.type === 'cook' && r.member_id === m.id && r.date.startsWith(currentMonth)).length;
    const walkAll = (rotaRes.data || []).filter(r => r.type === 'dog_walk' && r.member_id === m.id).length;
    const walkMonth = (rotaRes.data || []).filter(r => r.type === 'dog_walk' && r.member_id === m.id && r.date.startsWith(currentMonth)).length;
    return {
      id: m.id,
      name: m.name,
      hasPin: !!m.pin_hash,
      isBeta: !!m.is_beta,
      alwaysOut: !!m.always_out,
      hasNotifications: subscribedIds.has(m.id),
      lastSignIn: lastSignIn[m.id] || null,
      cookMonth, cookAll, walkMonth, walkAll,
    };
  });
  res.json(overview);
});

app.post('/api/dev/send-reminders', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const breakdown = await sendReminders(true);
  res.json(breakdown);
});

app.post('/api/dev/send-shopping-reminder', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const { memberId } = req.body;
  const result = await sendShoppingDeadlineReminder(memberId || null);
  res.json(result);
});

app.post('/api/dev/send-always-out-reminder', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const result = await sendAlwaysOutWeeklyReminder();
  res.json(result);
});

app.post('/api/dev/send-always-out-announcement', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const result = await sendAlwaysOutAnnouncement();
  res.json(result);
});

// ---------- API: members ----------
app.get('/api/members', async (req, res) => {
  const { data, error } = await supabase.from('members').select('id, name, pin_hash, is_beta, always_out, seen_always_out_info').order('id', { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data.map(m => ({
    id: m.id, name: m.name, hasPin: !!m.pin_hash, isBeta: !!m.is_beta,
    alwaysOut: !!m.always_out, seenAlwaysOutInfo: !!m.seen_always_out_info,
  })));
});

app.post('/api/members', async (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name is required' });
  const id = 'm_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const { error } = await supabase.from('members').insert({ id, name });
  if (error) return res.status(500).json({ error: error.message });
  logActivity(id, 'joined the household');
  res.json({ id, name });
});

app.put('/api/members/:id', async (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name is required' });
  const { data: existing } = await supabase.from('members').select('name').eq('id', req.params.id).maybeSingle();
  const { error } = await supabase.from('members').update({ name }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(req.params.id, 'renamed themselves', existing ? `${existing.name} -> ${name}` : name);
  res.json({ id: req.params.id, name });
});

app.post('/api/members/:id/always-out', async (req, res) => {
  const { alwaysOut } = req.body;
  const { error } = await supabase.from('members').update({ always_out: !!alwaysOut }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(req.params.id, alwaysOut ? 'turned on Always Out' : 'turned off Always Out');
  res.json({ ok: true });
});

app.post('/api/members/:id/seen-always-out-info', async (req, res) => {
  const { error } = await supabase.from('members').update({ seen_always_out_info: true }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

function isValidPin(pin) {
  return typeof pin === 'string' && /^\d{4}$/.test(pin);
}

app.post('/api/members/:id/set-pin', async (req, res) => {
  const { pin } = req.body;
  if (!isValidPin(pin)) return res.status(400).json({ error: 'PIN must be exactly 4 digits' });
  const { data: existing } = await supabase.from('members').select('pin_hash').eq('id', req.params.id).maybeSingle();
  if (existing && existing.pin_hash) return res.status(400).json({ error: 'A PIN is already set. Use change-pin instead.' });
  const hash = await bcrypt.hash(pin, 10);
  const { error } = await supabase.from('members').update({ pin_hash: hash }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(req.params.id, 'set a PIN');
  res.json({ ok: true });
});

app.post('/api/members/:id/verify-pin', async (req, res) => {
  const { pin } = req.body;
  const { data: existing } = await supabase.from('members').select('pin_hash').eq('id', req.params.id).maybeSingle();
  if (!existing || !existing.pin_hash) return res.json({ ok: false, noPinSet: true });
  const ok = await bcrypt.compare(pin || '', existing.pin_hash);
  if (!ok) logActivity(req.params.id, 'failed PIN attempt');
  res.json({ ok });
});

app.post('/api/members/:id/change-pin', async (req, res) => {
  const { oldPin, newPin } = req.body;
  if (!isValidPin(newPin)) return res.status(400).json({ error: 'New PIN must be exactly 4 digits' });
  const { data: existing } = await supabase.from('members').select('pin_hash').eq('id', req.params.id).maybeSingle();
  if (existing && existing.pin_hash) {
    const ok = await bcrypt.compare(oldPin || '', existing.pin_hash);
    if (!ok) return res.status(403).json({ error: 'Current PIN is incorrect' });
  }
  const hash = await bcrypt.hash(newPin, 10);
  const { error } = await supabase.from('members').update({ pin_hash: hash }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(req.params.id, 'changed their PIN');
  res.json({ ok: true });
});

// ---------- API: day responses ----------
app.get('/api/days', async (req, res) => {
  const { from, to } = req.query;
  let query = supabase.from('responses').select('date, member_id, status, plus_one');
  if (from && to) query = query.gte('date', from).lte('date', to);
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  const out = {};
  for (const r of data) {
    out[r.date] = out[r.date] || {};
    out[r.date][r.member_id] = { status: r.status, plusOne: !!r.plus_one };
  }
  res.json(out);
});

app.post('/api/days/:date', async (req, res) => {
  const { date } = req.params;
  const { memberId, status, plusOne } = req.body;
  if (!memberId || !status) return res.status(400).json({ error: 'memberId and status are required' });
  const { error } = await supabase
    .from('responses')
    .upsert({ date, member_id: memberId, status, plus_one: !!plusOne }, { onConflict: 'date,member_id' });
  if (error) return res.status(500).json({ error: error.message });
  logActivity(memberId, 'set dinner status', `${status}${plusOne ? ' +1' : ''} for ${date}`);
  res.json({ ok: true });
});

app.delete('/api/responses/:memberId', async (req, res) => {
  const { error } = await supabase.from('responses').delete().eq('member_id', req.params.memberId);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(req.params.memberId, 'reset dinner responses');
  res.json({ ok: true });
});

app.post('/api/dev/reset-all-responses', async (req, res) => {
  if (!requireDevPasscode(req, res)) return;
  const { error } = await supabase.from('responses').delete().gte('date', '1900-01-01');
  if (error) return res.status(500).json({ error: error.message });
  logActivity(null, 'reset ALL dinner responses for everyone');
  res.json({ ok: true });
});

app.delete('/api/days/:date/:memberId', async (req, res) => {
  const { date, memberId } = req.params;
  const { error } = await supabase.from('responses').delete().eq('date', date).eq('member_id', memberId);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(memberId, 'cleared dinner response', date);
  res.json({ ok: true });
});

// ---------- API: meal notes ----------
app.get('/api/meal', async (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'date is required' });
  const { data, error } = await supabase.from('meals').select('text').eq('date', date).maybeSingle();
  if (error) return res.status(500).json({ error: error.message });
  res.json({ text: data ? data.text : '' });
});

app.post('/api/meal', async (req, res) => {
  const { date, text, memberId } = req.body;
  if (!date) return res.status(400).json({ error: 'date is required' });
  const { error } = await supabase
    .from('meals')
    .upsert({ date, text: text || '', updated_by: memberId || null }, { onConflict: 'date' });
  if (error) return res.status(500).json({ error: error.message });
  logActivity(memberId, 'updated cooking note', date);
  res.json({ ok: true });
});

// ---------- API: rota ("On It" - cooking + dog walking) ----------
app.get('/api/rota', async (req, res) => {
  const { type } = req.query;
  if (!type) return res.status(400).json({ error: 'type is required' });
  const { data, error } = await supabase.from('rota_claims').select('type, date, member_id, note, created_at').eq('type', type);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/rota/:type/:date/claim', async (req, res) => {
  const { type, date } = req.params;
  const { memberId, note } = req.body;
  if (!memberId) return res.status(400).json({ error: 'memberId is required' });
  const { data: existing } = await supabase.from('rota_claims').select('member_id').eq('type', type).eq('date', date).maybeSingle();
  if (existing && existing.member_id !== memberId) {
    return res.status(409).json({ error: 'Already claimed by someone else' });
  }
  const { error } = await supabase
    .from('rota_claims')
    .upsert({ type, date, member_id: memberId, note: note || null }, { onConflict: 'type,date' });
  if (error) return res.status(500).json({ error: error.message });
  logActivity(memberId, `claimed ${type === 'cook' ? 'cooking' : 'dog walk'}`, date);
  res.json({ ok: true });
});

app.delete('/api/rota/:type/:date', async (req, res) => {
  const { type, date } = req.params;
  const { memberId } = req.query;
  const { error } = await supabase.from('rota_claims').delete().eq('type', type).eq('date', date);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(memberId, `un-claimed ${type === 'cook' ? 'cooking' : 'dog walk'}`, date);
  res.json({ ok: true });
});

// ---------- API: shopping list ----------
app.get('/api/shopping', async (req, res) => {
  const { data, error } = await supabase
    .from('shopping_items')
    .select('id, text, member_id, cycle_key, created_at')
    .order('created_at', { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/shopping', async (req, res) => {
  const { text, memberId } = req.body;
  const trimmed = (text || '').trim();
  if (!trimmed) return res.status(400).json({ error: 'Item text is required' });
  const { error } = await supabase.from('shopping_items').insert({ text: trimmed, member_id: memberId || null, cycle_key: currentShoppingCycleKey() });
  if (error) return res.status(500).json({ error: error.message });
  logActivity(memberId, 'added shopping item', trimmed);
  res.json({ ok: true });
});

app.put('/api/shopping/:id', async (req, res) => {
  const { text } = req.body;
  const trimmed = (text || '').trim();
  if (!trimmed) return res.status(400).json({ error: 'Item text is required' });
  const { error } = await supabase.from('shopping_items').update({ text: trimmed }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

app.delete('/api/shopping/:id', async (req, res) => {
  const { error } = await supabase.from('shopping_items').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

// ---------- API: calendar events ----------
app.get('/api/events', async (req, res) => {
  const { from, to } = req.query;
  let query = supabase.from('events').select('id, date, end_date, time, title, notes, member_id');
  if (from && to) query = query.lte('date', to).gte('end_date', from);
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/events', async (req, res) => {
  const { date, endDate, time, title, notes, memberId } = req.body;
  const trimmedTitle = (title || '').trim();
  if (!date || !trimmedTitle) return res.status(400).json({ error: 'date and title are required' });
  const finalEndDate = (endDate && endDate >= date) ? endDate : date;
  const { error } = await supabase
    .from('events')
    .insert({ date, end_date: finalEndDate, time: time || null, title: trimmedTitle, notes: notes || null, member_id: memberId || null });
  if (error) return res.status(500).json({ error: error.message });
  logActivity(memberId, 'added calendar event', `"${trimmedTitle}" (${date}${finalEndDate !== date ? ' to ' + finalEndDate : ''})`);
  res.json({ ok: true });
});

app.put('/api/events/:id', async (req, res) => {
  const { date, endDate, time, title, notes } = req.body;
  const trimmedTitle = (title || '').trim();
  if (!date || !trimmedTitle) return res.status(400).json({ error: 'date and title are required' });
  const finalEndDate = (endDate && endDate >= date) ? endDate : date;
  const { data: existing } = await supabase.from('events').select('member_id').eq('id', req.params.id).maybeSingle();
  const { error } = await supabase
    .from('events')
    .update({ date, end_date: finalEndDate, time: time || null, title: trimmedTitle, notes: notes || null })
    .eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(existing ? existing.member_id : null, 'edited calendar event', `"${trimmedTitle}"`);
  res.json({ ok: true });
});

app.delete('/api/events/:id', async (req, res) => {
  const { data: existing } = await supabase.from('events').select('member_id, title').eq('id', req.params.id).maybeSingle();
  const { error } = await supabase.from('events').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(existing ? existing.member_id : null, 'deleted calendar event', existing ? `"${existing.title}"` : null);
  res.json({ ok: true });
});

app.delete('/api/events/by-member/:memberId', async (req, res) => {
  const { error } = await supabase.from('events').delete().eq('member_id', req.params.memberId);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(req.params.memberId, 'reset all their calendar events');
  res.json({ ok: true });
});

// ---------- API: notices ----------
app.get('/api/notices', async (req, res) => {
  const { data, error } = await supabase
    .from('notices')
    .select('id, member_id, text, created_at')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/notices', async (req, res) => {
  const { memberId, text } = req.body;
  const trimmed = (text || '').trim();
  if (!trimmed) return res.status(400).json({ error: 'Notice text is required' });
  const { error } = await supabase.from('notices').insert({ member_id: memberId || null, text: trimmed });
  if (error) return res.status(500).json({ error: error.message });
  logActivity(memberId, 'posted a notice', trimmed.slice(0, 80));
  res.json({ ok: true });
  notifyNewNotice(memberId, trimmed).catch(err => console.error('Notice push failed:', err.message));
});

app.put('/api/notices/:id', async (req, res) => {
  const { text } = req.body;
  const trimmed = (text || '').trim();
  if (!trimmed) return res.status(400).json({ error: 'Notice text is required' });
  const { data: existing } = await supabase.from('notices').select('member_id').eq('id', req.params.id).maybeSingle();
  const { error } = await supabase.from('notices').update({ text: trimmed }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(existing ? existing.member_id : null, 'edited a notice', trimmed.slice(0, 80));
  res.json({ ok: true });
});

async function notifyNewNotice(posterId, text) {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return;
  let posterName = 'Someone';
  if (posterId) {
    const { data: m } = await supabase.from('members').select('name').eq('id', posterId).maybeSingle();
    if (m) posterName = m.name;
  }
  const { data: subs, error } = await supabase.from('subscriptions').select('*');
  if (error) { console.error(error.message); return; }
  const body = text.length > 120 ? text.slice(0, 117) + '...' : text;
  for (const row of subs) {
    if (row.member_id && row.member_id === posterId) continue; // don't notify the poster about their own notice
    try {
      await webpush.sendNotification(
        row.subscription,
        JSON.stringify({ title: `${posterName} posted a notice`, body })
      );
    } catch (err) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        await supabase.from('subscriptions').delete().eq('endpoint', row.endpoint);
      } else {
        console.error('Push failed:', err.message);
      }
    }
  }
}

app.delete('/api/notices/:id', async (req, res) => {
  const { data: existing } = await supabase.from('notices').select('member_id').eq('id', req.params.id).maybeSingle();
  const { error } = await supabase.from('notices').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  logActivity(existing ? existing.member_id : null, 'deleted a notice');
  res.json({ ok: true });
});

// ---------- API: push subscriptions ----------
app.get('/api/vapid-public-key', (req, res) => {
  res.json({ key: VAPID_PUBLIC || null });
});

app.post('/api/subscribe', async (req, res) => {
  const { subscription, memberId } = req.body;
  if (!subscription || !subscription.endpoint) return res.status(400).json({ error: 'Invalid subscription' });
  const { data: existing } = await supabase.from('subscriptions').select('member_id').eq('endpoint', subscription.endpoint).maybeSingle();
  const { error } = await supabase
    .from('subscriptions')
    .upsert({ member_id: memberId || null, endpoint: subscription.endpoint, subscription }, { onConflict: 'endpoint' });
  if (error) return res.status(500).json({ error: error.message });
  if (!existing) {
    logActivity(memberId, 'turned on notifications');
  } else if (existing.member_id !== memberId) {
    logActivity(memberId, 'device notifications re-linked', `was ${existing.member_id || 'nobody'}`);
  }
  res.json({ ok: true });
});

app.post('/api/unsubscribe', async (req, res) => {
  const { endpoint } = req.body;
  await supabase.from('subscriptions').delete().eq('endpoint', endpoint);
  res.json({ ok: true });
});

app.post('/api/send-reminders', async (req, res) => {
  const sent = await sendReminders();
  res.json({ sent });
});

async function sendReminders(detailed) {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return detailed ? { sent: 0, breakdown: [] } : 0;

  const [membersRes, subsRes] = await Promise.all([
    supabase.from('members').select('id, name, always_out'),
    supabase.from('subscriptions').select('*'),
  ]);
  const members = membersRes.data || [];
  const subs = subsRes.data || [];

  const today = londonTodayStr();
  const { data: todaysResponses } = await supabase.from('responses').select('member_id').eq('date', today);
  const alreadySet = new Set((todaysResponses || []).map(r => r.member_id));

  const breakdown = [];
  let sentCount = 0;

  for (const m of members) {
    if (m.always_out) {
      breakdown.push({ memberId: m.id, name: m.name, outcome: 'always_out' });
      continue;
    }
    const mySubs = subs.filter(s => s.member_id === m.id);
    if (mySubs.length === 0) {
      breakdown.push({ memberId: m.id, name: m.name, outcome: 'no_subscription' });
      continue;
    }
    if (alreadySet.has(m.id)) {
      breakdown.push({ memberId: m.id, name: m.name, outcome: 'already_responded' });
      continue;
    }
    let anySent = false;
    for (const row of mySubs) {
      try {
        await webpush.sendNotification(
          row.subscription,
          JSON.stringify({ title: 'Dinner Reminder', body: "Don't forget to set your dinner status for today." })
        );
        anySent = true;
      } catch (err) {
        if (err.statusCode === 410 || err.statusCode === 404) {
          await supabase.from('subscriptions').delete().eq('endpoint', row.endpoint);
        } else {
          console.error('Push failed:', err.message);
        }
      }
    }
    if (anySent) { sentCount++; breakdown.push({ memberId: m.id, name: m.name, outcome: 'sent' }); logActivity(m.id, 'received dinner reminder notification'); }
    else breakdown.push({ memberId: m.id, name: m.name, outcome: 'failed' });
  }

  return detailed ? { sent: sentCount, breakdown } : sentCount;
}

async function sendShoppingDeadlineReminder(targetMemberId) {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return { sent: 0 };
  let subsQuery = supabase.from('subscriptions').select('*');
  if (targetMemberId) subsQuery = subsQuery.eq('member_id', targetMemberId);
  const { data: subs } = await subsQuery;
  let sent = 0;
  for (const row of (subs || [])) {
    try {
      await webpush.sendNotification(
        row.subscription,
        JSON.stringify({ title: 'Shopping Reminder', body: "Tomorrow's the deadline to add anything to this week's shop." })
      );
      sent++;
      logActivity(row.member_id, 'received shopping deadline notification');
    } catch (err) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        await supabase.from('subscriptions').delete().eq('endpoint', row.endpoint);
      } else {
        console.error('Shopping reminder push failed:', err.message);
      }
    }
  }
  return { sent };
}

async function sendAlwaysOutWeeklyReminder() {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return { sent: 0, targets: [] };
  const { data: members, error: memErr } = await supabase.from('members').select('id, name').eq('always_out', true);
  if (memErr) { console.error('Always Out member lookup failed:', memErr.message); return { sent: 0, targets: [], error: memErr.message }; }
  if (!members || members.length === 0) return { sent: 0, targets: [] };
  const ids = members.map(m => m.id);
  const { data: subs, error: subErr } = await supabase.from('subscriptions').select('*').in('member_id', ids);
  if (subErr) { console.error('Always Out subscription lookup failed:', subErr.message); return { sent: 0, targets: [], error: subErr.message }; }
  let sent = 0;
  const targets = [];
  for (const row of (subs || [])) {
    const targetName = members.find(m => m.id === row.member_id)?.name || row.member_id;
    try {
      await webpush.sendNotification(
        row.subscription,
        JSON.stringify({
          title: 'Always Out Reminder',
          body: "Just checking in - you're still set to 'Always Out' for dinner. Remember to tap 'In' on any day you'll be home.",
        })
      );
      sent++;
      targets.push({ name: targetName, outcome: 'sent' });
      logActivity(row.member_id, 'received Always Out reminder notification');
    } catch (err) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        await supabase.from('subscriptions').delete().eq('endpoint', row.endpoint);
        targets.push({ name: targetName, outcome: 'expired' });
      } else {
        console.error('Always Out reminder push failed:', err.message);
        targets.push({ name: targetName, outcome: 'failed' });
      }
    }
  }
  return { sent, targets };
}

async function sendAlwaysOutAnnouncement() {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return { sent: 0 };
  const { data: subs } = await supabase.from('subscriptions').select('*');
  let sent = 0;
  for (const row of (subs || [])) {
    try {
      await webpush.sendNotification(
        row.subscription,
        JSON.stringify({
          title: 'New: Always Out',
          body: "There's a new, more long-term way to sign yourself out for dinner when you're away. Open the app to check it out.",
        })
      );
      sent++;
      logActivity(row.member_id, 'received "New: Always Out" announcement');
    } catch (err) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        await supabase.from('subscriptions').delete().eq('endpoint', row.endpoint);
      } else {
        console.error('Always Out announcement push failed:', err.message);
      }
    }
  }
  return { sent };
}

// Daily dinner reminder at 10:00 UK time
cron.schedule('0 10 * * *', () => {
  sendReminders().then(n => console.log(`Sent ${n} reminder(s)`));
}, { timezone: 'Europe/London' });

// Shopping deadline reminder - Thursday evening, UK time
cron.schedule('0 18 * * 4', () => {
  sendShoppingDeadlineReminder().then(r => console.log(`Shopping deadline reminder sent to ${r.sent}`));
}, { timezone: 'Europe/London' });

// Always Out weekly confirmation - Sunday evening, UK time
cron.schedule('0 18 * * 0', () => {
  sendAlwaysOutWeeklyReminder().then(r => console.log(`Always Out reminder sent to ${r.sent}`));
}, { timezone: 'Europe/London' });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`The Table running on port ${PORT}`));

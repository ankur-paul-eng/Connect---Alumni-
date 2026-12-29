const r = require('express').Router(), multer = require('multer');
const M = require('../models'), { hidden, pair, fail } = require('../utils/access'), { validId } = require('../middleware');
r.param('id', validId);
const Model = role => role === 'alumni' ? M.Alumni : M.Student;
const esc = v => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const upload = multer({ limits: { fileSize: 1e6, files: 1 } });
r.get('/me', async (req, res) => {
  const { _id, name, email, role, photo, listed, showContact } = req.user;
  const profile = await Model(role).findOne({ user: _id }).lean() || {};
  const list = M.fields[role], text = list.filter(f => !M.bools.includes(f));
  const done = text.filter(f => profile[f]).length + (photo ? 1 : 0);
  res.json({ user: { _id, name, email, role, photo, listed, showContact }, profile, fields: list, bools: M.bools, completion: Math.round(done / (text.length + 1) * 100) });
});
r.put('/me', async (req, res) => {
  const role = req.user.role, data = {};
  for (const f of M.fields[role]) if (f in req.body) data[f] = M.bools.includes(f) ? req.body[f] === true : String(req.body[f]).trim();
  for (const f of ['linkedin','github']) if (data[f] && !data[f].startsWith('https://')) fail(400, f + ' must start with https://');
  if (req.body.name !== undefined) req.user.name = String(req.body.name);
  for (const f of ['listed','showContact']) if (f in req.body) req.user[f] = req.body[f] === true;
  await req.user.save();
  await Model(role).findOneAndUpdate({ user: req.user._id }, data, { upsert: true, runValidators: true });
  res.json({ ok: true });
});
r.post('/me/photo', upload.single('photo'), async (req, res) => {
  const b = req.file?.buffer, hex = b?.subarray(0, 4).toString('hex') || '';
  const type = hex.startsWith('ffd8ff') ? 'jpeg' : hex === '89504e47' ? 'png' : fail(400, 'Choose a JPG or PNG under 1 MB');
  req.user.photo = `data:image/${type};base64,${b.toString('base64')}`; await req.user.save(); res.json({ ok: true });
});
r.get('/directory', async (req, res) => {
  const q = req.query, role = q.role === 'student' ? 'student' : 'alumni', page = Math.max(1, parseInt(q.page) || 1), match = {};
  for (const f of ['department','batch','graduationYear','jobTitle','company','industry','country','city'])
    if (q[f]) match['p.' + f] = new RegExp(f === 'batch' ? `^${esc(q[f])}$` : esc(q[f]), 'i');
  if (q.mentoring === 'true') match['p.mentoring'] = true;
  if (q.name) match.name = new RegExp(esc(q.name), 'i');
  const [out] = await M.User.aggregate([
    { $match: { role, listed: true, _id: { $nin: [...await hidden(req.user._id), req.user._id] } } },
    { $lookup: { from: Model(role).collection.name, localField: '_id', foreignField: 'user', as: 'p' } },
    { $unwind: { path: '$p', preserveNullAndEmptyArrays: true } }, { $match: match },
    { $project: { password: 0, email: 0, 'p.studentId': 0, 'p.contact': 0 } },
    { $facet: { items: [{ $sort: { name: 1, _id: 1 } }, { $skip: (page-1)*12 }, { $limit: 12 }], total: [{ $count: 'n' }] } }]);
  res.json({ items: out.items, page, pages: Math.ceil((out.total[0]?.n || 0) / 12) || 1 });
});
r.get('/users/:id', async (req, res) => {
  const me = req.user._id, own = String(me) === req.params.id;
  const user = await M.User.findById(req.params.id).select('name role photo listed showContact').lean();
  if (!user || (await hidden(me)).some(x => String(x) === req.params.id)) fail(404, 'Profile not found');
  const connection = await M.Connection.findOne({ pair: pair(me, user._id) });
  if (!user.listed && !connection && !own) fail(404, 'Profile not found');
  const profile = await Model(user.role).findOne({ user: user._id }).lean() || {};
  if (!own) delete profile.studentId;
  if (!own && !(user.showContact && connection?.status === 'accepted')) delete profile.contact;
  res.json({ user, profile, connection });
});
r.get('/stats', async (req, res) => {
  const match = {};
  for (const f of ['batch','department']) if (req.query[f]) match[f] = String(req.query[f]);
  const list = await M.Alumni.find(match).select('country city pursuingHigherStudies').lean();
  const places = {}; let bangladesh = 0, overseas = 0, higher = 0;
  for (const a of list) {
    const c = a.country?.trim() || 'Unknown', key = c + '|' + (a.city?.trim() || 'Unknown');
    places[key] = (places[key] || 0) + 1;
    if (c.toLowerCase() === 'bangladesh') bangladesh++; else if (c !== 'Unknown') overseas++;
    if (a.pursuingHigherStudies) higher++;
  }
  const total = Object.keys(match).length ? list.length : await M.User.countDocuments({ role: 'alumni' });
  res.json({ total, bangladesh, overseas, unknown: total - bangladesh - overseas, higher,
    places: Object.entries(places).map(([k, count]) => ({ country: k.split('|')[0], city: k.split('|')[1], count })) });
});
module.exports = r;

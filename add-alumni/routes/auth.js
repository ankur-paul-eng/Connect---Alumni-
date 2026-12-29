const r = require('express').Router(), bcrypt = require('bcrypt'), crypto = require('crypto');
const limit = require('express-rate-limit')({ windowMs: 15*60e3, limit: 20, message: { error: 'Too many attempts. Try later.' } });
const { User } = require('../models'), { auth } = require('../middleware'), { fail } = require('../utils/access');
const start = (req, user) => new Promise((ok, no) => req.session.regenerate(e => {
  if (e) return no(e);
  req.session.uid = user.id; req.session.csrf = crypto.randomUUID(); ok(req.session.csrf);
}));
r.get('/csrf', (req, res) => { req.session.csrf ||= crypto.randomUUID(); res.json({ token: req.session.csrf }); });
r.post('/register', limit, async (req, res) => {
  const { name, email, password, confirmPassword, role, termsAccepted } = req.body;
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) fail(400, 'Enter your full name');
  if (!/^\S+@\S+\.\S+$/.test(String(email || '').trim())) fail(400, 'Enter a valid email address');
  if (!['alumni','student'].includes(role)) fail(400, 'Choose an account type');
  if (termsAccepted !== true) fail(400, 'You must agree to the terms and conditions');
  if (password !== confirmPassword) fail(400, 'Passwords do not match');
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) fail(400, 'Password must be 8 to 72 characters');
  const user = await User.create({ name, email, role, password: await bcrypt.hash(password, 12) });
  res.status(201).json({ token: await start(req, user) });
});
r.post('/login', limit, async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email).toLowerCase().trim() });
  if (!user || !await bcrypt.compare(String(req.body.password), user.password)) fail(401, 'Wrong email or password');
  res.json({ token: await start(req, user) });
});
r.post('/logout', (req, res) => {
  req.app.get('io').in('s:' + req.sessionID).disconnectSockets();
  req.session.destroy(() => res.clearCookie('sid').json({ ok: true }));
});
r.put('/password', auth, limit, async (req, res) => {
  const { current, next } = req.body;
  if (!await bcrypt.compare(String(current), req.user.password)) fail(400, 'Current password is wrong');
  if (typeof next !== 'string' || next.length < 8 || Buffer.byteLength(next) > 72) fail(400, 'New password must be 8 to 72 characters');
  req.user.password = await bcrypt.hash(next, 12); await req.user.save(); res.json({ ok: true });
});
module.exports = r;

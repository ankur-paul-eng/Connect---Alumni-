const r = require('express').Router();
const M = require('../models'), { pair, hidden, canChat, fail } = require('../utils/access'), { validId } = require('../middleware');
const limit = require('express-rate-limit')({ windowMs: 60e3, limit: 15, message: { error: 'Slow down and try again shortly' } });
r.param('id', validId);
r.get('/connections', async (req, res) => {
  const me = req.user._id, x = await hidden(me);
  res.json(await M.Connection.find({ $or: [{ from: me, to: { $nin: x } }, { to: me, from: { $nin: x } }] }).populate('from to', 'name role').sort('-updatedAt'));
});
r.post('/connections/:id', limit, async (req, res) => {
  const me = req.user, to = await M.User.findById(req.params.id);
  if (!to) fail(404, 'User not found');
  if (me.id === to.id) fail(400, 'You cannot connect with yourself');
  if (me.role !== 'student' || to?.role !== 'alumni') fail(403, 'Students can send requests to alumni');
  if ((await hidden(me._id)).some(x => x.equals(to._id))) fail(403, 'Request not allowed');
  const existing = await M.Connection.findOne({ pair: pair(me._id, to._id) });
  if (existing) fail(409, 'A connection request already exists');
  const connection = await M.Connection.create({ from: me._id, to: to._id, pair: pair(me._id, to._id) });
  await M.Notification.create({ recipient: to._id, sender: me._id, type: 'connection_request', message: `${me.name} sent you a connection request`, relatedId: connection._id });
  req.app.get('io').to('u:' + to.id).emit('notification', { type: 'connection_request', message: `${me.name} sent you a connection request` });
  res.status(201).json(connection);
});
r.patch('/connections/:id', async (req, res) => {
  const status = req.body.status;
  if (!['accepted','rejected'].includes(status)) fail(400, 'Invalid status');
  const c = await M.Connection.findOneAndUpdate({ _id: req.params.id, to: req.user._id, status: 'pending' }, { status }, { new: true });
  if (!c) fail(404, 'Request not found');
  await M.Notification.create({ recipient: c.from, sender: req.user._id, type: status === 'accepted' ? 'connection_accepted' : 'connection_rejected', message: `${req.user.name} ${status} your connection request`, relatedId: c._id });
  req.app.get('io').to('u:' + c.from).emit('notification', { type: status === 'accepted' ? 'connection_accepted' : 'connection_rejected', message: `${req.user.name} ${status} your connection request` });
  res.json(c);
});
r.delete('/connections/:id', async (req, res) => {
  const c = await M.Connection.findOneAndDelete({ _id: req.params.id, from: req.user._id, status: 'pending' });
  if (!c) fail(404, 'Request not found');
  await M.Notification.create({ recipient: c.to, sender: req.user._id, type: 'account', message: `${req.user.name} cancelled a connection request`, relatedId: c._id });
  res.json({ ok: true });
});
r.get('/blocks', async (req, res) => res.json(await M.Block.find({ blocker: req.user._id }).populate('blocked', 'name')));
r.post('/blocks/:id', async (req, res) => {
  if (req.user.id === req.params.id) fail(400, 'You cannot block yourself');
  const d = { blocker: req.user._id, blocked: req.params.id };
  await M.Block.updateOne(d, d, { upsert: true }); res.status(201).json({ ok: true });
});
r.delete('/blocks/:id', async (req, res) => { await M.Block.deleteOne({ blocker: req.user._id, blocked: req.params.id }); res.json({ ok: true }); });
r.get('/notifications', async (req, res) => res.json(await M.Notification.find({ recipient: req.user._id }).sort('-createdAt').limit(50)));
r.post('/notifications/:id/read', async (req, res) => {
  const n = await M.Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user._id }, { isRead: true }, { new: true });
  n ? res.json(n) : fail(404, 'Notification not found');
});
r.post('/notifications/read-all', async (req, res) => { await M.Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true }); res.json({ ok: true }); });
r.get('/messages/recent', async (req, res) => {
  const me = req.user._id, x = await hidden(me);
  res.json(await M.Message.find({ $or: [{ from: me, to: { $nin: x } }, { to: me, from: { $nin: x } }] }).sort('-createdAt').limit(100).populate('from to', 'name'));
});
r.get('/messages/:id', async (req, res) => {
  const me = req.user._id, other = req.params.id;
  if (!await canChat(me, other)) fail(403, 'You can only chat with accepted connections');
  await M.Message.updateMany({ from: other, to: me, read: false }, { read: true });
  res.json((await M.Message.find({ $or: [{ from: me, to: other }, { from: other, to: me }] }).sort('-createdAt').limit(100)).reverse());
});
module.exports = r;

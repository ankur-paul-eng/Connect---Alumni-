const { Message, Notification, User } = require('../models'), { canChat } = require('../utils/access');
module.exports = io => {
  const hits = new Map();
  io.on('connection', socket => {
    const s = socket.request.session, sid = socket.request.sessionID;
    if (!s?.uid) return socket.disconnect();
    socket.join(['u:' + s.uid, 's:' + sid]);
    socket.on('message', async (data, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const now = Date.now(), recent = (hits.get(s.uid) || []).filter(t => now - t < 10000);
        if (recent.length >= 10) return reply({ error: 'You are sending too fast' });
        hits.set(s.uid, [...recent, now]);
        const fresh = await new Promise(ok => socket.request.sessionStore.get(sid, (e, v) => ok(v)));
        if (!fresh || !await User.exists({ _id: s.uid }) || !await canChat(s.uid, data?.to)) return reply({ error: 'Message not allowed' });
        const m = await Message.create({ from: s.uid, to: data.to, text: String(data.text) });
        await Notification.create({ recipient: data.to, sender: s.uid, type: 'new_message', message: 'You received a new message', relatedId: m._id });
        io.to('u:' + data.to).emit('notification', { type: 'new_message', message: 'You received a new message' });
        io.to('u:' + s.uid).to('u:' + data.to).emit('message', m); reply({ ok: true });
      } catch { reply({ error: 'Could not send message' }); }
    });
  });
};

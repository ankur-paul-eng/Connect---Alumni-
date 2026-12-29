require('dotenv').config();
const express = require('express'), http = require('http'), session = require('express-session'), Store = require('connect-mongo');
const { Server } = require('socket.io'), db = require('./config/db'), { auth, csrf } = require('./middleware');
if (!process.env.MONGODB_URI || !process.env.SESSION_SECRET) throw new Error('Copy .env.example to .env and fill it in');
const app = express(), server = http.createServer(app), prod = process.env.NODE_ENV === 'production';
const io = new Server(server, { allowRequest: (req, cb) => { let ok = !req.headers.origin; try { ok ||= new URL(req.headers.origin).host === req.headers.host; } catch {} cb(null, ok); } });
const sess = session({ name: 'sid', secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false,
  store: Store.create({ mongoUrl: process.env.MONGODB_URI }), cookie: { httpOnly: true, sameSite: 'lax', secure: prod, maxAge: 7*864e5 } });
if (prod) app.set('trust proxy', 1);
app.set('io', io);
app.use(express.static('public'), express.json({ limit: '50kb' }), sess, (req, res, next) => { req.body ||= {}; next(); });
app.use('/api', csrf);
app.use('/api/auth', require('./routes/auth'));
app.use('/api', auth, require('./routes/users'), require('./routes/social'));
app.use((req, res) => req.path.startsWith('/api') ? res.status(404).json({ error: 'Not found' }) : res.redirect('/#/404'));
app.use((e, req, res, next) => {
  if (e.code === 11000) return res.status(409).json({ error: 'That already exists (email or request)' });
  const status = e.status || (['ValidationError','CastError','MulterError'].includes(e.name) ? 400 : 500);
  if (status === 500) console.error(e);
  res.status(status).json({ error: status === 500 ? 'Something went wrong' : e.message });
});
io.engine.use(sess);
require('./socket/chat')(io);
db().then(() => server.listen(process.env.PORT || 3000, () => console.log('Add Alumni is running'))).catch(e => { console.error(e.message); process.exit(1); });

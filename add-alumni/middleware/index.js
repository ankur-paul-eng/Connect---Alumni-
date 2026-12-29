const { isValidObjectId } = require('mongoose');
const { User } = require('../models');
exports.auth = async (req, res, next) => {
  req.user = req.session.uid && await User.findById(req.session.uid);
  req.user ? next() : res.status(401).json({ error: 'Please log in' });
};
exports.csrf = (req, res, next) => ['GET','HEAD'].includes(req.method) || (req.session.csrf && req.get('x-csrf-token') === req.session.csrf) ? next() : res.status(403).json({ error: 'Session expired. Reload the page.' });
exports.validId = (req, res, next, id) => isValidObjectId(id) ? next() : res.status(404).json({ error: 'Not found' });

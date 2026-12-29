const { isValidObjectId } = require('mongoose');
const { Block, Connection } = require('../models');
const pair = (a, b) => [String(a), String(b)].sort().join(':');
const hidden = async me => (await Block.find({ $or: [{ blocker: me }, { blocked: me }] })).map(b => String(b.blocker) === String(me) ? b.blocked : b.blocker);
const canChat = async (me, other) => isValidObjectId(other) && !(await hidden(me)).some(x => String(x) === String(other)) && !!(await Connection.exists({ pair: pair(me, other), status: 'accepted' }));
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
module.exports = { pair, hidden, canChat, fail };

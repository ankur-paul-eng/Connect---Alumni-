const { Schema, model } = require('mongoose');
const ref = { type: Schema.Types.ObjectId, ref: 'User', required: true };
const s = { type: String, trim: true, maxlength: 1000, default: '' };
const make = (name, def, ...idx) => { const x = new Schema(def, { timestamps: true }); idx.forEach(i => x.index(...i)); return model(name, x); };
const fields = {
  alumni: ['department','batch','graduationYear','biography','skills','achievements','jobTitle','company','industry','workSector','experience','higherEducation','pursuingHigherStudies','country','city','mentoring','linkedin','github','contact','privacySettings'],
  student: ['department','studentId','universityRoll','batch','academicSession','academicYear','skills','interests','careerGoals','biography','linkedin','github','contact','privacySettings']
};
const bools = ['pursuingHigherStudies','mentoring'];
const profile = list => ({ user: { ...ref, unique: true }, ...Object.fromEntries(list.map(f => [f, bools.includes(f) ? { type: Boolean, default: false } : s])) });
module.exports = {
  fields, bools,
  User: make('User', { name: { ...s, required: true, maxlength: 80 }, email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^\S+@\S+\.\S+$/ },
    password: { type: String, required: true }, role: { type: String, enum: ['alumni','student'], required: true }, photo: String,
    listed: { type: Boolean, default: true }, showContact: { type: Boolean, default: false } }),
  Alumni: make('AlumniProfile', profile(fields.alumni), [{ batch: 1, department: 1 }], [{ country: 1, city: 1 }]),
  Student: make('StudentProfile', profile(fields.student)),
  Connection: make('Connection', { from: ref, to: ref, pair: { type: String, unique: true, required: true }, status: { type: String, enum: ['pending','accepted','rejected'], default: 'pending' } }, [{ to: 1, status: 1 }]),
  Message: make('Message', { from: ref, to: ref, text: { type: String, required: true, trim: true, maxlength: 2000 }, read: { type: Boolean, default: false } }, [{ from: 1, to: 1, createdAt: -1 }]),
  Block: make('Block', { blocker: ref, blocked: ref }, [{ blocker: 1, blocked: 1 }, { unique: true }])
  ,
  Notification: make('Notification', {
    recipient: ref,
    sender: { ...ref, required: false },
    type: { type: String, enum: ['connection_request','connection_accepted','connection_rejected','new_message','account'], required: true },
    message: { type: String, required: true, maxlength: 500 },
    relatedId: { type: Schema.Types.ObjectId },
    isRead: { type: Boolean, default: false }
  }, [{ recipient: 1, isRead: 1, createdAt: -1 }])
};

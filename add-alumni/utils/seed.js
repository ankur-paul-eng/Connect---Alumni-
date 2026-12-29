require('dotenv').config();
const bcrypt = require('bcrypt'), mongoose = require('mongoose'), db = require('../config/db'), M = require('../models');
(async () => {
  await db();
  const password = await bcrypt.hash('Password123', 12);
  const rows = [['Nusrat Jahan','nusrat','alumni','Bangladesh','Dhaka','45'],['Tanvir Ahmed','tanvir','alumni','Canada','Toronto','45'],['Farhana Islam','farhana','alumni','Germany','Berlin','46'],['Rafi Hasan','rafi','student','','','50']];
  for (const [name, id, role, country, city, batch] of rows) {
    const email = id + '@example.com';
    if (await M.User.exists({ email })) continue;
    const u = await M.User.create({ name, email, role, password });
    await (role === 'alumni' ? M.Alumni : M.Student).create({ user: u._id, department: 'CSE', batch, country, city, jobTitle: 'Software Engineer', company: 'Example Ltd', pursuingHigherStudies: id === 'farhana' });
  }
  console.log('Seeded. Password: Password123'); await mongoose.disconnect();
})();

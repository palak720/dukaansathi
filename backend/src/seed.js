import { Transaction, Customer, Product } from './models.js';

const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000);

export async function seedAll() {
  await Promise.all([Transaction.deleteMany({}), Customer.deleteMany({}), Product.deleteMany({})]);
  await Transaction.insertMany([
    { type: 'sale', amount: 800, items: [{ name: 'chini', amount: 500 }, { name: 'aata', amount: 300 }], date: hoursAgo(5) },
    { type: 'sale', amount: 450, items: [{ name: 'chawal', amount: 450 }], date: hoursAgo(3) },
    { type: 'sale', amount: 150, items: [{ name: 'namak', amount: 150 }], date: hoursAgo(1) },
    { type: 'expense', amount: 400, items: [{ name: 'samaan', amount: 400 }], date: hoursAgo(4) },
    { type: 'credit', amount: 300, customer: 'Ramesh', date: hoursAgo(2) },
    { type: 'sale', amount: 1200, items: [{ name: 'general', amount: 1200 }], date: hoursAgo(26) },
    { type: 'expense', amount: 700, items: [{ name: 'maal', amount: 700 }], date: hoursAgo(28) },
  ]);
  await Customer.insertMany([
    { key: 'ramesh', name: 'Ramesh', balance: 300 },
    { key: 'sunita', name: 'Sunita', balance: 750 },
    { key: 'mohan', name: 'Mohan', balance: 1200 },
  ]);
  await Product.insertMany([
    { name: 'Chini', nameHi: 'चीनी', stock: 3, minStock: 5, unit: 'kg', unitHi: 'किलो' },
    { name: 'Aata', nameHi: 'आटा', stock: 4, minStock: 10, unit: 'kg', unitHi: 'किलो' },
    { name: 'Chawal', nameHi: 'चावल', stock: 25, minStock: 10, unit: 'kg', unitHi: 'किलो' },
    { name: 'Sarson ka tel', nameHi: 'सरसों का तेल', stock: 2, minStock: 4, unit: 'litre', unitHi: 'लीटर' },
    { name: 'Namak', nameHi: 'नमक', stock: 18, minStock: 6, unit: 'packet', unitHi: 'पैकेट' },
    { name: 'Dal', nameHi: 'दाल', stock: 14, minStock: 8, unit: 'kg', unitHi: 'किलो' },
  ]);
}

export async function seedIfEmpty() {
  if ((await Transaction.countDocuments()) === 0) {
    await seedAll();
    console.log('Sample data added');
  }
}

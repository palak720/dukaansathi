import mongoose from 'mongoose';
const { Schema, model } = mongoose;

// type: sale | expense | credit (udhaar given) | payment (udhaar returned)
const Transaction = model('Transaction', new Schema({
  type: { type: String, enum: ['sale', 'expense', 'credit', 'payment'], required: true },
  amount: { type: Number, required: true, min: 0 },
  items: [{ name: String, amount: Number }],
  customer: String,
  rawText: String,
  date: { type: Date, default: Date.now, index: true },
}));

const Customer = model('Customer', new Schema({
  key: { type: String, unique: true },   // lower-case name, used for matching
  name: String,
  balance: { type: Number, default: 0 }, // outstanding udhaar
  updatedAt: { type: Date, default: Date.now },
}));

const Product = model('Product', new Schema({
  name: String,
  nameHi: String,
  stock: Number,
  minStock: Number,
  unit: String,
  unitHi: String,
}));

export { Transaction, Customer, Product };

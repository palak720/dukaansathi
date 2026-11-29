import assert from 'node:assert/strict';
import { parseUtterance } from './parser.js';

const a = parseUtterance('Aaj 500 rupaye ki chini aur 300 rupaye ka aata becha.');
assert.equal(a.drafts[0].amount, 800); assert.equal(a.drafts[0].items.length, 2);

const b = parseUtterance('Aaj dukaan ke liye 200 rupaye ka samaan kharida.');
assert.equal(b.drafts[0].type, 'expense'); assert.equal(b.needsConfirm, false);

const c = parseUtterance('Ramesh ne 300 rupaye udhaar liye');
assert.deepEqual([c.drafts[0].type, c.drafts[0].customer, c.drafts[0].amount], ['credit', 'Ramesh', 300]);

const d = parseUtterance('Aaj 2,000 rupaye ki sale hui aur 500 rupaye ka samaan kharida');
assert.deepEqual(d.drafts.map((x) => [x.type, x.amount]), [['sale', 2000], ['expense', 500]]);

assert.equal(parseUtterance('Aaj kitni kamai hui?').query, 'profit');
assert.equal(parseUtterance('Mera total udhaar kitna hai?').query, 'credit');
assert.equal(parseUtterance('Kaunsa samaan khatam hone wala hai?').query, 'stock');
assert.equal(parseUtterance('Aaj kitna kharcha hua').query, 'expense');
assert.equal(parseUtterance('teen sau rupaye ka tel becha').drafts[0].amount, 300);
assert.equal(parseUtterance('Suresh ne 100 rupaye wapas diye').drafts[0].type, 'payment');
assert.equal(parseUtterance('रमेश ने ३०० रुपये उधार लिए').drafts[0].amount, 300);
assert.equal(parseUtterance('hello kaise ho').kind, 'unknown');
assert.equal(parseUtterance('आज पांच सौ रुपये की चीनी बेची').drafts[0].amount, 500);
assert.equal(parseUtterance('आज कितनी बिक्री हुई').query, 'sale');
assert.equal(parseUtterance('रमेश ने तीन सौ रुपये उधार लिए').drafts[0].customer, 'रमेश');
assert.equal(parseUtterance('Ramesh took 300 rupees credit').drafts[0].type, 'credit');
assert.equal(parseUtterance('How much did I sell today').query, 'sale');
assert.equal(parseUtterance('मेरा कुल उधार कितना है').query, 'credit');
console.log('parser tests passed');

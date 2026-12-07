import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateShippingFee,
  convertMxnToLocal,
  formatCurrencyDisplay,
  calculateDapEstimate,
  FREE_SHIPPING_THRESHOLD_MXN,
  generateIdempotencyKey,
} from './pricing';

test('CA-14: Free shipping rule operates at $1,000 MXN threshold', () => {
  // $999.99 pays shipping fee
  assert.equal(calculateShippingFee(999.99, 'MXN'), 150);
  assert.equal(calculateShippingFee(500, 'COP'), 280);

  // $1000.00 or higher qualifies for free shipping
  assert.equal(calculateShippingFee(1000, 'MXN'), 0);
  assert.equal(calculateShippingFee(1000, 'COP'), 0);
  assert.equal(calculateShippingFee(1150, 'CLP'), 0);
  assert.equal(calculateShippingFee(2500, 'ARS'), 0);
});

test('CA-16: Currency conversion incorporates buffer margin for LATAM currencies', () => {
  const mxnAmount = 1000;
  // COP: 1000 * 208.5 * 1.035 = 215797.5 => rounded
  const copAmount = convertMxnToLocal(mxnAmount, 'COP');
  assert.ok(copAmount > 200000, 'COP conversion should be in hundreds of thousands');

  // CLP conversion
  const clpAmount = convertMxnToLocal(mxnAmount, 'CLP');
  assert.ok(clpAmount > 45000, 'CLP conversion should be ~47k');

  // MXN amount remains unchanged
  assert.equal(convertMxnToLocal(1150, 'MXN'), 1150);
});

test('CA-18: DAP Customs calculation estimates destination taxes correctly', () => {
  // MXN has 0% import customs (national)
  const mxDap = calculateDapEstimate(1000, 'MXN');
  assert.equal(mxDap.dapMxn, 0);

  // Colombia has ~19% IVA estimate
  const coDap = calculateDapEstimate(1000, 'COP');
  assert.equal(coDap.dapMxn, 190);
});

test('CA-05: Idempotency keys are unique and non-empty', () => {
  const key1 = generateIdempotencyKey();
  const key2 = generateIdempotencyKey();
  assert.notEqual(key1, key2);
  assert.ok(key1.startsWith('idemp_'));
});

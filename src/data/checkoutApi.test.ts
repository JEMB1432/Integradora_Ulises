import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkoutFingerprint, clearAttempt, clearPayment, readAttempt, readPaymentReturn, savedPayment, saveAttempt } from './checkoutApi';
import type { CheckoutRequest } from './checkoutApi';

test('a retried checkout reuses its persisted key and a changed checkout gets a new key', async () => {
  const checkout: CheckoutRequest = {
    customerEmail: 'cliente@example.test',
    customerName: 'Cliente de prueba',
    shippingAddress: { country: 'MX', street: 'Calle de prueba 17', city: 'Centro', postalCode: '06000' },
    paymentMethod: 'paypal',
    items: [{ productId: 'playera', size: 'M', color: 'Arena', quantity: 1 }],
  };
  const values = new Map<string, string>();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });

  try {
    const fingerprint = await checkoutFingerprint(checkout);
    const original = saveAttempt(fingerprint, 'a'.repeat(64));
    const afterReload = await checkoutFingerprint(JSON.parse(JSON.stringify(checkout)));
    assert.deepEqual(readAttempt(afterReload), original);
    assert.doesNotMatch([...values.values()].join(), /cliente@example\.test|Calle de prueba/);

    const otherAttempt = await checkoutFingerprint({ ...checkout, items: [{ ...checkout.items[0], quantity: 2 }] });
    assert.equal(readAttempt(otherAttempt), null);
    assert.notEqual(saveAttempt(otherAttempt, 'b'.repeat(64)).idempotencyKey, original.idempotencyKey);
    clearAttempt();
    assert.equal(readAttempt(otherAttempt), null);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

test('a payment return in a fresh tab stores only its recovery data and clears the URL', () => {
  const token = 'b'.repeat(64);
  let location = `https://tienda.example.test/?payment=returned&resume=${token}&token=PAYPAL-ID`;
  const entries = new Map<string, string>();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true, value: {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => entries.set(key, value),
      removeItem: (key: string) => entries.delete(key),
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true, value: {
      location: { get href() { return location; } },
      history: { replaceState: (_state: unknown, _title: string, path: string) => {
        location = new URL(path, location).href;
      } },
    },
  });
  try {
    assert.equal(savedPayment(), null);
    assert.deepEqual(readPaymentReturn(), { interrupted: false, providerId: 'PAYPAL-ID' });
    assert.equal(location, 'https://tienda.example.test/');
    assert.deepEqual(savedPayment(), { returnToken: token });
    assert.deepEqual(readPaymentReturn(), { interrupted: false, providerId: 'PAYPAL-ID' });
    clearPayment();
    assert.equal(readPaymentReturn(), null);
  } finally {
    Reflect.deleteProperty(globalThis, 'window');
    if (oldStorage) Object.defineProperty(globalThis, 'sessionStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

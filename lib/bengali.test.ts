import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBDT,
  formatBengaliDate,
  normalizeLoginIdentifier,
  parseBengaliAmount,
  parseBengaliNumber,
  toBengaliDigits,
  toEnglishDigits,
} from './bengali';

test('converts English digits to Bengali and back accurately', () => {
  assert.equal(toBengaliDigits('2026-02-05'), '২০২৬-০২-০৫');
  assert.equal(toEnglishDigits('১২,৫০০.৭৫'), '12,500.75');
});

test('parses both Bengali and English numeric amounts', () => {
  assert.equal(parseBengaliAmount('১২৫০'), 1250);
  assert.equal(parseBengaliAmount('৳ ১,২৫০.৫০'), 1250.5);
  assert.equal(parseBengaliAmount('3450.25'), 3450.25);
  assert.equal(parseBengaliAmount('০'), null);
  assert.equal(parseBengaliAmount('-500'), null);
  assert.equal(parseBengaliAmount('abc'), null);
  assert.equal(parseBengaliNumber('০', { allowZero: true }), 0);
});

test('formats BDT with Bangladeshi comma grouping and Bengali digits', () => {
  assert.equal(formatBDT(125000), '৳ ১,২৫,০০০');
  assert.equal(formatBDT(1500.5), '৳ ১,৫০০.৫০');
  assert.equal(formatBDT(-450), '- ৳ ৪৫০');
});

test('formats ISO dates into Bengali Excel style', () => {
  assert.equal(formatBengaliDate('2026-02-02'), '০২/০২/২০২৬ ইং');
});

test('normalizes Bengali/English mobile numbers and emails', () => {
  const bnPhone = normalizeLoginIdentifier('০১৭১১-২২৩৩৪৪');
  assert.equal(bnPhone.kind, 'phone');
  assert.equal(bnPhone.phone, '01711223344');

  const withCountry = normalizeLoginIdentifier('+8801812345678');
  assert.equal(withCountry.kind, 'phone');
  assert.equal(withCountry.phone, '01812345678');

  const email = normalizeLoginIdentifier('User@Example.COM');
  assert.equal(email.kind, 'email');
  assert.equal(email.authEmail, 'user@example.com');

  const bad = normalizeLoginIdentifier('12345');
  assert.equal(bad.kind, 'invalid');
});

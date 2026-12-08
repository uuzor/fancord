import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  decodeAccountAddress,
  encodeAccountAddress,
  encodeAttestProfile,
  encodeRecordFanVerification,
} from '../src/params.js';

const ACCOUNT = '4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A';
const ADDRESS_HEX = 'd636ff6be223c55632c3ec51d0c5e26aa38208002a536f83df84b0212d777b9c';

test('account address decodes and round-trips', () => {
  const decoded = decodeAccountAddress(ACCOUNT);
  assert.equal(decoded.toString('hex'), ADDRESS_HEX);
  assert.equal(encodeAccountAddress(decoded), ACCOUNT);
});

test('account address checksum is validated', () => {
  const corrupted = `${ACCOUNT.slice(0, -1)}B`;
  assert.throws(() => decodeAccountAddress(corrupted), /checksum|version|decode/);
});

test('record parameter is address followed by u64 milliseconds', () => {
  const parameter = encodeRecordFanVerification(ACCOUNT, 1_767_225_600_000);
  assert.equal(parameter.length, 40);
  assert.equal(parameter.subarray(0, 32).toString('hex'), ADDRESS_HEX);
  assert.equal(parameter.readBigUInt64LE(32), 1_767_225_600_000n);
});

test('attest parameter is profile id, option tag, and expiry', () => {
  const parameter = encodeAttestProfile(7, 1_767_225_600_000);
  assert.equal(parameter.length, 17);
  assert.equal(parameter.readBigUInt64LE(0), 7n);
  assert.equal(parameter.readUInt8(8), 1);
  assert.equal(parameter.readBigUInt64LE(9), 1_767_225_600_000n);
});

test('attest parameter supports no expiry', () => {
  const parameter = encodeAttestProfile(7, null);
  assert.equal(parameter.length, 9);
  assert.equal(parameter.readBigUInt64LE(0), 7n);
  assert.equal(parameter.readUInt8(8), 0);
});

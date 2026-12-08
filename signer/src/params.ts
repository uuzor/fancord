import { createHash } from 'node:crypto';

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const ALPHABET_INDEX = new Map([...ALPHABET].map((character, index) => [character, index]));
const ADDRESS_VERSION = 0x01;
const ADDRESS_BYTES = 32;
const CHECKSUM_BYTES = 4;

function checksum(payload: Buffer): Buffer {
  const first = createHash('sha256').update(payload).digest();
  return createHash('sha256').update(first).digest().subarray(0, CHECKSUM_BYTES);
}

export function decodeBase58(value: string): Buffer {
  let number = 0n;
  for (const character of value) {
    const digit = ALPHABET_INDEX.get(character);
    if (digit === undefined) throw new Error('account contains a non-base58 character');
    number = number * 58n + BigInt(digit);
  }

  let hex = number.toString(16);
  if (hex.length % 2 !== 0) hex = `0${hex}`;
  const bytes = number === 0n ? Buffer.alloc(0) : Buffer.from(hex, 'hex');
  const leadingZeros = value.length - value.replace(/^1+/, '').length;
  return Buffer.concat([Buffer.alloc(leadingZeros), bytes]);
}

export function encodeBase58(value: Buffer): string {
  let number = BigInt(`0x${value.toString('hex') || '0'}`);
  let encoded = '';
  while (number > 0n) {
    encoded = ALPHABET[Number(number % 58n)] + encoded;
    number /= 58n;
  }
  let leadingZeros = 0;
  while (leadingZeros < value.length && value[leadingZeros] === 0) leadingZeros += 1;
  return `${'1'.repeat(leadingZeros)}${encoded}`;
}

export function decodeAccountAddress(account: string): Buffer {
  const decoded = decodeBase58(account);
  if (decoded.length !== 1 + ADDRESS_BYTES + CHECKSUM_BYTES) {
    throw new Error('account must decode to a 37-byte Concordium address');
  }
  if (decoded[0] !== ADDRESS_VERSION) {
    throw new Error('account has an unsupported address version');
  }
  const payload = decoded.subarray(0, 1 + ADDRESS_BYTES);
  const expected = checksum(payload);
  const actual = decoded.subarray(1 + ADDRESS_BYTES);
  if (!expected.equals(actual)) {
    throw new Error('account checksum is invalid');
  }
  return decoded.subarray(1, 1 + ADDRESS_BYTES);
}

export function encodeAccountAddress(address: Buffer): string {
  if (address.length !== ADDRESS_BYTES) {
    throw new Error(`account address must be ${ADDRESS_BYTES} bytes`);
  }
  const payload = Buffer.concat([Buffer.from([ADDRESS_VERSION]), address]);
  return encodeBase58(Buffer.concat([payload, checksum(payload)]));
}

export function encodeRecordFanVerification(account: string, expiresAtMs: number): Buffer {
  if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= 0) {
    throw new Error('expires_at must be a positive integer in milliseconds');
  }
  const parameter = Buffer.alloc(ADDRESS_BYTES + 8);
  decodeAccountAddress(account).copy(parameter, 0);
  parameter.writeBigUInt64LE(BigInt(expiresAtMs), ADDRESS_BYTES);
  return parameter;
}

export function encodeAttestProfile(profileId: number, expiresAtMs: number | null): Buffer {
  if (!Number.isSafeInteger(profileId) || profileId < 0) {
    throw new Error('profile_id must be a non-negative integer');
  }
  const hasExpiry = expiresAtMs !== null;
  if (hasExpiry && (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= 0)) {
    throw new Error('expires_at must be a positive integer in milliseconds');
  }
  const parameter = Buffer.alloc(8 + 1 + (hasExpiry ? 8 : 0));
  parameter.writeBigUInt64LE(BigInt(profileId), 0);
  parameter.writeUInt8(hasExpiry ? 1 : 0, 8);
  if (hasExpiry) parameter.writeBigUInt64LE(BigInt(expiresAtMs), 9);
  return parameter;
}

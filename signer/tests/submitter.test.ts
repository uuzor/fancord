import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseTransactionHash } from '../src/submitter.js';

const BLOCK = '7d3b9bbafb6293e30a322ccf7b75cb66123d98389f8c0d1de4e1ebbd2d86b53e';
const TRANSACTION = 'c7c9e3ea7c2acc3e0b32a3209c79c79708347a4627cb481cfb2029d35169089d';

test('extracts the transaction hash, not the block hash', () => {
  const output = [
    `Transaction is committed into block ${BLOCK} with status "success".`,
    `Transaction '${TRANSACTION}' sent to the node.`,
  ].join('\n');
  assert.equal(parseTransactionHash(output), TRANSACTION);
});

test('falls back to the transaction status hint', () => {
  const output = `You may query this with 'concordium-client transaction status ${TRANSACTION}'.`;
  assert.equal(parseTransactionHash(output), TRANSACTION);
});

test('returns null when the client reports no transaction hash', () => {
  assert.equal(parseTransactionHash('no hash here'), null);
});

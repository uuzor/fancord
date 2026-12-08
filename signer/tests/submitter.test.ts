import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { CliSubmitter, parseTransactionHash } from '../src/submitter.js';

const BLOCK = '7d3b9bbafb6293e30a322ccf7b75cb66123d98389f8c0d1de4e1ebbd2d86b53e';
const TRANSACTION = 'c7c9e3ea7c2acc3e0b32a3209c79c79708347a4627cb481cfb2029d35169089d';
const ACCOUNT = '4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A';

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

const OTHER = '4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU';
const HASH = 'a'.repeat(64);

interface FakeClient {
  clientPath: string;
  parameterPath: string;
  argsPath: string;
}

function fakeClient(directory: string, owner: string): FakeClient {
  const parameterPath = join(directory, 'parameter.bin');
  const argsPath = join(directory, 'args.txt');
  const clientPath = join(directory, 'fake-client.sh');
  writeFileSync(
    clientPath,
    [
      '#!/bin/sh',
      'previous=""',
      'is_invoke=0',
      'for argument in "$@"; do',
      '  if [ "$argument" = "invoke" ]; then is_invoke=1; fi',
      '  if [ "$previous" = "--parameter-binary" ]; then cp "$argument" "' + parameterPath + '"; fi',
      '  printf "%s\\n" "$argument" >> "' + argsPath + '"',
      '  previous="$argument"',
      'done',
      'if [ "$is_invoke" = "1" ]; then',
      `  printf ' - Return value:\\n      {\\n          "Some": [\\n              {\\n                  "owner": "${owner}"\\n              }\\n          ]\\n      }\\n'`,
      '  exit 0',
      'fi',
      `printf "Transaction '${HASH}' sent to the node.\\n"`,
      '',
    ].join('\n'),
    { mode: 0o755 },
  );
  chmodSync(clientPath, 0o755);
  return { clientPath, parameterPath, argsPath };
}

function submitterFor(clientPath: string): CliSubmitter {
  return new CliSubmitter({
    clientBin: clientPath,
    clientConfig: null,
    registryContract: '13291',
    sender: 'testnet-deployer',
    grpcIp: '127.0.0.1',
    grpcPort: 20000,
    secure: true,
    energy: 20000,
    timeoutMs: 5_000,
    password: '',
  });
}

test('club_manager submission calls attestProfile with binary parameter', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fan-signer-test-'));
  const fake = fakeClient(directory, ACCOUNT);

  try {
    const result = await submitterFor(fake.clientPath).submit({
      purpose: 'club_manager',
      account: ACCOUNT,
      profileId: 7,
      expiresAtMs: 1_767_225_600_000,
    });
    assert.equal(result.txHash, HASH);
    const args = readFileSync(fake.argsPath, 'utf8');
    assert.match(args, /^getProfile$/m);
    assert.match(args, /^attestProfile$/m);
    assert.match(args, /^13291$/m);
    const parameter = readFileSync(fake.parameterPath);
    assert.equal(parameter.length, 17);
    assert.equal(parameter.readBigUInt64LE(0), 7n);
    assert.equal(parameter.readUInt8(8), 1);
    assert.equal(parameter.readBigUInt64LE(9), 1_767_225_600_000n);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('club_manager submission rejects an account that does not own the profile', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fan-signer-test-'));
  const fake = fakeClient(directory, ACCOUNT);

  try {
    await assert.rejects(
      submitterFor(fake.clientPath).submit({
        purpose: 'club_manager',
        account: OTHER,
        profileId: 7,
        expiresAtMs: 1_767_225_600_000,
      }),
      /does not own profile 7/,
    );
    const args = readFileSync(fake.argsPath, 'utf8');
    assert.doesNotMatch(args, /^attestProfile$/m);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

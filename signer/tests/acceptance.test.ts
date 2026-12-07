import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { test } from 'node:test';

import { loadSignerConfig } from '../src/config.js';
import { decodeAccountAddress, encodeAccountAddress } from '../src/params.js';
import { createSignerServer } from '../src/server.js';
import { CliSubmitter } from '../src/submitter.js';

const execFileAsync = promisify(execFile);
const enabled = process.env.SIGNER_ACCEPTANCE === '1';

function closeServer(server: Server): Promise<void> {
  server.closeAllConnections();
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readVerified(config: ReturnType<typeof loadSignerConfig>, parameterPath: string): Promise<boolean> {
  const args: string[] = [];
  if (config.clientConfig !== null) args.push('--config', config.clientConfig);
  args.push('--grpc-ip', config.grpcIp, '--grpc-port', String(config.grpcPort));
  if (config.secure) args.push('--secure');
  args.push(
    'contract',
    'invoke',
    config.registryContract,
    '--entrypoint',
    'isVerifiedFan',
    '--parameter-binary',
    parameterPath,
    '--invoker-account',
    config.sender,
  );
  const { stdout, stderr } = await execFileAsync(config.clientBin, args, {
    timeout: config.timeoutMs,
    maxBuffer: 10 * 1024 * 1024,
  });
  return /\btrue\b/i.test(`${stdout}${stderr}`);
}

test(
  'acceptance: records a fresh fan on testnet',
  { skip: enabled ? false : 'set SIGNER_ACCEPTANCE=1 and the SIGNER_* environment variables' },
  async () => {
    const config = loadSignerConfig(process.env);
    const submitter = new CliSubmitter({
      clientBin: config.clientBin,
      clientConfig: config.clientConfig,
      registryContract: config.registryContract,
      sender: config.sender,
      grpcIp: config.grpcIp,
      grpcPort: config.grpcPort,
      secure: config.secure,
      energy: config.energy,
      timeoutMs: config.timeoutMs,
      password: config.password,
    });
    const server = createSignerServer({ token: config.token, submitter });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const directory = mkdtempSync(join(tmpdir(), 'fan-signer-acceptance-'));

    try {
      const account = encodeAccountAddress(randomBytes(32));
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const response = await fetch(`http://127.0.0.1:${port}/record-fan-verification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.token}`,
        },
        body: JSON.stringify({ account, expires_at: expiresAt }),
      });
      const body = (await response.json()) as Record<string, unknown>;
      assert.equal(response.status, 200, JSON.stringify(body));
      assert.match(String(body.tx_hash), /^[0-9a-f]{64}$/);
      console.log(`acceptance recorded ${account} in ${String(body.tx_hash)}`);

      const parameterPath = join(directory, 'is-verified-fan.bin');
      writeFileSync(parameterPath, decodeAccountAddress(account), { mode: 0o600 });

      let verified = false;
      for (let attempt = 0; attempt < 30; attempt += 1) {
        verified = await readVerified(config, parameterPath);
        if (verified) break;
        await delay(1_000);
      }
      assert.equal(verified, true, `isVerifiedFan did not return true for ${account}`);
    } finally {
      rmSync(directory, { recursive: true, force: true });
      await closeServer(server);
    }
  },
);

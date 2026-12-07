import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { encodeRecordFanVerification } from './params.js';

export interface SubmitInput {
  account: string;
  expiresAtMs: number;
}

export interface SubmitResult {
  txHash: string;
  outputTail: string;
}

export interface Submitter {
  submit(input: SubmitInput): Promise<SubmitResult>;
}

export interface CliSubmitterOptions {
  clientBin: string;
  clientConfig: string | null;
  registryContract: string;
  sender: string;
  grpcIp: string;
  grpcPort: number;
  secure: boolean;
  energy: number;
  timeoutMs: number;
  password: string;
}

export function parseTransactionHash(output: string): string | null {
  const quoted = output.match(/Transaction '([0-9a-fA-F]{64})'/);
  if (quoted !== null) return quoted[1] ?? null;
  const status = output.match(/transaction status ([0-9a-fA-F]{64})/i);
  return status?.[1] ?? null;
}

export class CliSubmitter implements Submitter {
  constructor(private readonly options: CliSubmitterOptions) {}

  async submit(input: SubmitInput): Promise<SubmitResult> {
    const directory = mkdtempSync(join(tmpdir(), 'fan-signer-'));
    const parameterPath = join(directory, 'record-fan-verification.bin');
    writeFileSync(parameterPath, encodeRecordFanVerification(input.account, input.expiresAtMs), {
      mode: 0o600,
    });

    try {
      return await this.run(parameterPath);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }

  private run(parameterPath: string): Promise<SubmitResult> {
    const args: string[] = [];
    if (this.options.clientConfig !== null) {
      args.push('--config', this.options.clientConfig);
    }
    args.push(
      '--grpc-ip',
      this.options.grpcIp,
      '--grpc-port',
      String(this.options.grpcPort),
    );
    if (this.options.secure) args.push('--secure');
    args.push(
      'contract',
      'update',
      this.options.registryContract,
      '--entrypoint',
      'recordFanVerification',
      '--parameter-binary',
      parameterPath,
      '--sender',
      this.options.sender,
      '--energy',
      String(this.options.energy),
      '--no-confirm',
    );

    return new Promise<SubmitResult>((resolve, reject) => {
      const child = spawn(this.options.clientBin, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      let settled = false;
      const finish = (error: Error | null, result?: SubmitResult): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error !== null) reject(error);
        else if (result !== undefined) resolve(result);
        else reject(new Error('signer process ended without a result'));
      };
      const timer = setTimeout(() => {
        child.kill('SIGTERM');
        finish(new Error(`signer timed out after ${this.options.timeoutMs}ms`));
      }, this.options.timeoutMs);

      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
      child.on('error', (error) => {
        finish(new Error(`could not start ${this.options.clientBin}: ${error.message}`));
      });
      child.on('close', (code) => {
        const output = `${stdout}${stderr}`;
        if (code !== 0) {
          finish(new Error(`signer exited with code ${String(code)}: ${output.slice(-2000)}`));
          return;
        }
        const txHash = parseTransactionHash(output);
        if (txHash === null) {
          finish(new Error(`signer produced no transaction hash: ${output.slice(-2000)}`));
          return;
        }
        finish(null, { txHash, outputTail: output.slice(-1000) });
      });

      child.stdin.on('error', () => {
        // The close handler reports the useful failure; avoid an unhandled EPIPE.
      });
      child.stdin.end(`${this.options.password}\n`);
    });
  }
}

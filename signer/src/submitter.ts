import { execFile, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { encodeAttestProfile, encodeRecordFanVerification } from './params.js';

const execFileAsync = promisify(execFile);

export type SubmitPurpose = 'fan' | 'club_manager';

export interface SubmitInput {
  purpose: SubmitPurpose;
  account: string;
  profileId: number | null;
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
    const manager = input.purpose === 'club_manager';
    if (manager && input.profileId === null) {
      throw new Error('profile_id is required for a club_manager attestation');
    }
    const directory = mkdtempSync(join(tmpdir(), 'fan-signer-'));
    try {
      if (manager) {
        await this.assertProfileOwner(input.profileId as number, input.account, directory);
      }
      const parameterPath = join(
        directory,
        manager ? 'attest-profile.bin' : 'record-fan-verification.bin',
      );
      const parameter = manager
        ? encodeAttestProfile(input.profileId as number, input.expiresAtMs)
        : encodeRecordFanVerification(input.account, input.expiresAtMs);
      writeFileSync(parameterPath, parameter, { mode: 0o600 });
      return await this.run(parameterPath, manager ? 'attestProfile' : 'recordFanVerification');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }

  private baseArgs(): string[] {
    const args: string[] = [];
    if (this.options.clientConfig !== null) {
      args.push('--config', this.options.clientConfig);
    }
    args.push('--grpc-ip', this.options.grpcIp, '--grpc-port', String(this.options.grpcPort));
    if (this.options.secure) args.push('--secure');
    return args;
  }

  private async assertProfileOwner(
    profileId: number,
    account: string,
    directory: string,
  ): Promise<void> {
    const parameterPath = join(directory, 'profile-id.bin');
    const parameter = Buffer.alloc(8);
    parameter.writeBigUInt64LE(BigInt(profileId), 0);
    writeFileSync(parameterPath, parameter, { mode: 0o600 });

    const args = this.baseArgs();
    args.push(
      'contract',
      'invoke',
      this.options.registryContract,
      '--entrypoint',
      'getProfile',
      '--parameter-binary',
      parameterPath,
      '--invoker-account',
      this.options.sender,
    );

    let output: string;
    try {
      const result = await execFileAsync(this.options.clientBin, args, {
        timeout: this.options.timeoutMs,
        maxBuffer: 10 * 1024 * 1024,
        encoding: 'utf8',
      });
      output = `${result.stdout}${result.stderr}`;
    } catch (error) {
      const detail =
        typeof error === 'object' && error !== null
          ? `${String((error as { stdout?: unknown }).stdout ?? '')}${String(
              (error as { stderr?: unknown }).stderr ?? '',
            )}`
          : String(error);
      throw new Error(`could not read profile ${profileId}: ${detail.slice(-1000)}`);
    }

    const owner = output.match(/"owner":\s*"([^"]+)"/)?.[1];
    if (owner === undefined) throw new Error(`profile ${profileId} was not found`);
    if (owner !== account) {
      throw new Error(`account ${account} does not own profile ${profileId}`);
    }
  }

  private run(parameterPath: string, entrypoint: string): Promise<SubmitResult> {
    const args = this.baseArgs();
    args.push(
      'contract',
      'update',
      this.options.registryContract,
      '--entrypoint',
      entrypoint,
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

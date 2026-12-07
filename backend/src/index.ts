import type { Server } from 'node:http';

import type { Config } from './config.js';
import { loadConfig } from './config.js';
import { createApp } from './http-app.js';
import { ConcordiumClientRecorder, FileRecorder, HttpRecorder } from './recorder.js';
import type { Recorder } from './recorder.js';
import { VerificationService } from './service.js';
import { Store } from './store.js';
import { HttpVerifierClient } from './verifier.js';

export function buildService(config: Config): VerificationService {
  const store = new Store(config.dbPath);
  const verifier = new HttpVerifierClient(config.verifierUrl, config.verifierTimeoutMs);

  let recorder: Recorder;
  if (config.recorder === 'file') {
    recorder = new FileRecorder(config.auditFile);
  } else if (config.recorder === 'http') {
    if (config.recordUrl === null) {
      throw new Error('FAN_VERIFIER_RECORD_URL is required for the http recorder');
    }
    recorder = new HttpRecorder(config.recordUrl, config.recordToken);
  } else {
    if (config.registryContract === null || config.sender === null) {
      throw new Error(
        'FAN_VERIFIER_REGISTRY_CONTRACT and FAN_VERIFIER_SENDER are required for concordium-client',
      );
    }
    recorder = new ConcordiumClientRecorder({
      registryContract: config.registryContract,
      sender: config.sender,
      clientBin: config.clientBin,
      grpcHost: config.clientGrpcHost,
      grpcPort: config.clientGrpcPort,
      energy: config.clientEnergy,
    });
  }

  return new VerificationService(config, store, verifier, recorder);
}

export function start(config: Config = loadConfig()): Server {
  const service = buildService(config);
  const app = createApp(service, { corsOrigin: config.corsOrigin });
  app.listen(config.port, config.host, () => {
    console.log(`fan verifier listening on http://${config.host}:${config.port}`);
  });
  return app;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  start();
}

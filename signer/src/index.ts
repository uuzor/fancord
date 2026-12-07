import { loadSignerConfig } from './config.js';
import { createSignerServer } from './server.js';
import { CliSubmitter } from './submitter.js';

export function start(env: NodeJS.ProcessEnv = process.env): ReturnType<typeof createSignerServer> {
  const config = loadSignerConfig(env);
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
  server.listen(config.port, config.host, () => {
    console.log(`fan signer listening on http://${config.host}:${config.port}`);
  });
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = start();
  const stop = (): void => {
    server.close(() => process.exit(0));
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

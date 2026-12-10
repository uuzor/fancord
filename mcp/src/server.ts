import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { McpConfig } from "./config.js";
import { MembershipClient } from "./membership.js";
import { Store } from "./store.js";
import { registerTools } from "./tools.js";

export interface McpServerDeps {
  membership?: MembershipClient;
}

export function createMcpServer(
  config: McpConfig,
  store: Store,
  deps: McpServerDeps = {},
): McpServer {
  const server = new McpServer({
    name: "encore-mcp",
    version: "0.1.0",
  });
  registerTools(server, {
    config,
    store,
    membership: deps.membership ?? new MembershipClient(config),
  });
  return server;
}

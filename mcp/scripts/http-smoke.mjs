// Verify the Streamable HTTP transport used by remote MCP clients.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const MCP_DIR = new URL("../", import.meta.url).pathname;
const temp = mkdtempSync(join(tmpdir(), "encore-mcp-http-"));
const child = spawn(process.execPath, ["dist/src/index.js"], {
  cwd: MCP_DIR,
  env: {
    ...process.env,
    MCP_TRANSPORT: "http",
    MCP_HOST: "127.0.0.1",
    MCP_PORT: "8093",
    MCP_DATA_DIR: join(temp, "data"),
    MCP_HTTP_TOKEN: "http-smoke-token",
    MCP_ACCESS_TOKEN_SECRET: "http-smoke-secret",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
child.stdout.on("data", (chunk) => process.stderr.write(`[mcp-http] ${chunk}`));
child.stderr.on("data", (chunk) => process.stderr.write(`[mcp-http] ${chunk}`));

try {
  for (let i = 0; i < 60; i++) {
    try {
      const response = await fetch("http://127.0.0.1:8093/healthz");
      if (response.ok) break;
    } catch {
      // Not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const unauthorized = await fetch("http://127.0.0.1:8093/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
  });
  if (unauthorized.status !== 401) throw new Error("expected HTTP 401 without a bearer token");

  const transport = new StreamableHTTPClientTransport(
    new URL("http://127.0.0.1:8093/mcp"),
    { requestInit: { headers: { Authorization: "Bearer http-smoke-token" } } },
  );
  const client = new Client(
    { name: "encore-http-smoke", version: "0.1.0" },
    { capabilities: {} },
  );
  await client.connect(transport);
  const tools = await client.listTools();
  const catalog = await client.callTool({ name: "get_catalog", arguments: {} });
  const item = catalog.content?.find((content) => content.type === "text");
  const parsed = JSON.parse(item?.text ?? "null");
  console.log("http tools:", tools.tools.length);
  console.log("http catalog services:", parsed.services.length);
  await client.close();
} finally {
  child.kill("SIGTERM");
}

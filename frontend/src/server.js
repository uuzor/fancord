import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";
import { handleStorageRequest } from "./storage/api.js";

const handler = createStartHandler(defaultStreamHandler);

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/storage" || url.pathname.startsWith("/api/storage/")) {
      return handleStorageRequest(request, env);
    }
    return handler(request);
  },
};

import app from "../../backend/server.js";

// Vercel rewrites every /api/* path to this one Express function. Preserve
// the original API path if the platform forwards the rewritten destination.
export default function handler(request, response) {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/api/logistics") {
    const path =
      url.searchParams.get("__logiflow_path") || request.query?.__logiflow_path;
    if (typeof path !== "string" || !/^[A-Za-z0-9/_-]+$/.test(path)) {
      response.statusCode = 404;
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify({ message: "API route not found." }));
      return;
    }
    url.pathname = `/api/${path}`;
  }
  url.searchParams.delete("__logiflow_path");
  request.url = `${url.pathname}${url.search}`;
  return app(request, response);
}

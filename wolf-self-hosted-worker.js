import branded from "./wolf-branded-worker.js";
import { WOLF_THEME_CSS } from "./branding/wolf-self-hosted-theme.js";

const SESSION_TTL_SECONDS = 12 * 60 * 60;

function readCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";
  const item = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
  return item ? item.slice(name.length + 1) : "";
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomSessionToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_");
}

function replaceCookie(request, token) {
  const headers = new Headers(request.headers);
  const parts = (headers.get("Cookie") || "").split(";").map((part) => part.trim()).filter(Boolean);
  const kept = parts.filter((part) => !part.startsWith("panel_session="));
  if (token) kept.push("panel_session=" + token);
  if (kept.length) headers.set("Cookie", kept.join("; "));
  else headers.delete("Cookie");
  return new Request(request, { headers });
}

function sessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  return "panel_session=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + maxAge;
}

async function resolveAdminSession(request, env) {
  const token = readCookie(request, "panel_session");
  if (!token) return { request, tokenHash: null };
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    "SELECT s.password_hash, s.expires_at, p.value AS current_password_hash " +
    "FROM wolf_admin_sessions s JOIN settings p ON p.key = 'panel_password' " +
    "WHERE s.token_hash = ? LIMIT 1"
  ).bind(tokenHash).first();
  if (!row || Number(row.expires_at) <= now || row.password_hash !== row.current_password_hash) {
    await env.DB.prepare("DELETE FROM wolf_admin_sessions WHERE token_hash = ?").bind(tokenHash).run();
    return { request: replaceCookie(request, ""), tokenHash: null };
  }
  // The legacy core accepts only the current password hash as its session cookie.
  // This adapter translates a validated opaque random browser token at the boundary.
  return { request: replaceCookie(request, row.current_password_hash), tokenHash };
}

async function rotateAdminSession(response, env, previousTokenHash) {
  const headers = new Headers(response.headers);
  const setCookie = headers.get("set-cookie") || "";
  if (!setCookie.includes("panel_session=")) return response;

  const cookiePair = setCookie.split(";")[0].trim();
  const cookieValue = cookiePair.startsWith("panel_session=") ? cookiePair.slice(14) : "";
  if (!cookieValue) {
    if (previousTokenHash) {
      await env.DB.prepare("DELETE FROM wolf_admin_sessions WHERE token_hash = ?").bind(previousTokenHash).run();
    }
    headers.set("set-cookie", sessionCookie("", 0) + "; Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }

  const current = await env.DB.prepare("SELECT value FROM settings WHERE key = 'panel_password'").first();
  if (!current?.value || cookieValue !== current.value || response.status < 200 || response.status >= 300) {
    headers.delete("set-cookie");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }

  const token = randomSessionToken();
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_TTL_SECONDS;
  await env.DB.prepare(
    "INSERT INTO wolf_admin_sessions (token_hash, password_hash, created_at, expires_at) VALUES (?, ?, ?, ?)"
  ).bind(tokenHash, current.value, now, expiresAt).run();
  if (previousTokenHash) {
    await env.DB.prepare("DELETE FROM wolf_admin_sessions WHERE token_hash = ?").bind(previousTokenHash).run();
  }
  headers.set("set-cookie", sessionCookie(token));
  headers.set("cache-control", "no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// MASTER YOUSEF WOLF self-hosted entry.
// Uses opaque, expiring, server-validated admin sessions without modifying the imported core.
export default {
  async fetch(request, env, ctx) {
    try {
      if (!env.DB) {
        return new Response("WOLF database binding is unavailable", {
          status: 503,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
        });
      }
      const { request: coreRequest, tokenHash } = await resolveAdminSession(request, env);
      const response = await branded.fetch(coreRequest, env, ctx);
      const sessionResponse = await rotateAdminSession(response, env, tokenHash);
      if (sessionResponse.status === 101 || !sessionResponse.body) return sessionResponse;
      const contentType = (sessionResponse.headers.get("content-type") || "").toLowerCase();
      if (!contentType.includes("text/html")) return sessionResponse;

      let body = await sessionResponse.text();
      if (/id="wolf-self-hosted-theme"/.test(body)) return new Response(body, sessionResponse);

      const themeStyle = '<style id="wolf-self-hosted-theme">' + WOLF_THEME_CSS + "</style>";
      const headClose = body.toLowerCase().indexOf("</head>");
      body = headClose >= 0
        ? body.slice(0, headClose) + themeStyle + body.slice(headClose)
        : "<head>" + themeStyle + "</head>" + body;

      const headers = new Headers(sessionResponse.headers);
      headers.delete("content-length");
      headers.delete("content-encoding");
      headers.delete("etag");
      headers.delete("last-modified");
      headers.set("content-type", "text/html; charset=utf-8");
      headers.set("cache-control", "no-store");
      return new Response(body, { status: sessionResponse.status, statusText: sessionResponse.statusText, headers });
    } catch (error) {
      return new Response("WOLF runtime error", {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
      });
    }
  }
};

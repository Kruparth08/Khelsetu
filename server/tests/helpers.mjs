export class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  captureCookies(res) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const eq = pair.indexOf('=');
      if (eq > 0) this.cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  }

  async req(urlPath, { method = 'GET', body, headers: extraHeaders = {} } = {}) {
    const headers = { ...extraHeaders };
    if (this.cookies.size > 0) {
      headers.Cookie = Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
    }
    let fetchBody;
    if (body !== undefined) {
      if (typeof body === 'string') {
        if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
        fetchBody = body;
      } else if (body instanceof FormData) {
        fetchBody = body;
      } else {
        headers['Content-Type'] = 'application/json';
        fetchBody = JSON.stringify(body);
      }
    }
    const res = await fetch(`${this.baseUrl}${urlPath}`, { method, headers, body: fetchBody });
    this.captureCookies(res);
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, headers: res.headers, json, text };
  }
}

const CACHE_NAME = "rhythm-offline-v1";
const APP_SHELL = ["/", "/favicon.svg", "/icons.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const shellResponse = await fetch("/");
      if (!shellResponse.ok) throw new Error("Unable to load the offline app shell.");
      await cache.put("/", shellResponse.clone());
      const html = await shellResponse.text();
      const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)]
        .map((match) => match[1]);
      await cache.addAll([...APP_SHELL.slice(1), ...assets]);
    })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("rhythm-offline-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_URLS" || !Array.isArray(event.data.urls)) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const urls = event.data.urls.filter((value) => {
      try {
        const url = new URL(value);
        return url.origin === self.location.origin
          && (url.pathname.startsWith("/assets/") || /\/music\/[^/]+-cover\.svg$/.test(url.pathname));
      } catch {
        return false;
      }
    });
    await Promise.all(urls.map(async (url) => {
      const response = await fetch(url);
      if (response.ok) await cache.put(url, response);
    }));
  })());
});

const rangeResponse = async (response, rangeHeader) => {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!match) return response;

  const data = await response.arrayBuffer();
  const start = match[1] ? Number(match[1]) : Math.max(0, data.byteLength - Number(match[2]));
  const end = match[2] && match[1] ? Math.min(Number(match[2]), data.byteLength - 1) : data.byteLength - 1;
  if (start >= data.byteLength || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${data.byteLength}` } });
  }

  const headers = new Headers(response.headers);
  headers.set("Content-Range", `bytes ${start}-${end}/${data.byteLength}`);
  headers.set("Content-Length", String(end - start + 1));
  headers.set("Accept-Ranges", "bytes");
  return new Response(data.slice(start, end + 1), { status: 206, headers });
};

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    if (request.mode === "navigate") {
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        const shell = await cache.match("/");
        if (shell) return shell;
        throw error;
      }
    }

    const cached = await cache.match(request, { ignoreVary: true });

    if (cached) {
      return request.headers.has("Range")
        ? rangeResponse(cached, request.headers.get("Range"))
        : cached;
    }

    const response = await fetch(request);
    if (response.ok && response.status === 200 && !request.headers.has("Range")) {
      await cache.put(request, response.clone());
    }
    return response;
  })());
});

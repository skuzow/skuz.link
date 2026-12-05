// Sits in front of `wrangler dev` and compresses its responses as Cloudflare
// does: Brotli when the browser accepts it, else gzip. Uncompressed, the
// landing's HTML is 376 KB against 27 KB with Brotli. It serves plain HTTP/1.1
// and keeps each request's Host header, so the Worker sees the address
// Lighthouse opened.
import { Agent, createServer, request } from 'node:http';
import { pipeline } from 'node:stream';
import { constants, createBrotliCompress, createGzip } from 'node:zlib';

// the content types Cloudflare compresses:
// https://developers.cloudflare.com/speed/optimization/content/compression/
const COMPRESSIBLE = [
  /^text\//i,
  /^application\/(?:javascript|x-javascript|json|xml|wasm)/i,
  /^application\/[\w.-]+\+(?:json|xml)/i,
  /^image\/(?:svg\+xml|x-icon|vnd\.microsoft\.icon)/i,
  /^font\/(?:ttf|otf)/i
];

const isCompressible = (type) =>
  COMPRESSIBLE.some((pattern) => pattern.test(type));

// production's Brotli: at this quality the landing's HTML comes to the same
// 27 KB that skuz.link sends
const BROTLI_QUALITY = 4;

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'proxy-connection'
]);

const endToEnd = (headers) =>
  Object.fromEntries(
    Object.entries(headers).filter(([name]) => !HOP_BY_HOP.has(name))
  );

const accepts = (encoding, acceptEncoding = '') =>
  acceptEncoding.split(',').some((part) => {
    const [name, ...params] = part.split(';').map((piece) => piece.trim());
    const quality = params.find((param) => param.startsWith('q='));
    return (
      name.toLowerCase() === encoding &&
      (!quality || Number(quality.slice(2)) > 0)
    );
  });

const chooseEncoding = (req, upstream) => {
  const { headers, statusCode } = upstream;
  const skip =
    req.method === 'HEAD' ||
    statusCode === 204 ||
    statusCode === 304 ||
    headers['content-encoding'] ||
    /no-transform/i.test(headers['cache-control'] ?? '') ||
    !isCompressible(headers['content-type'] ?? '');
  if (skip) return undefined;

  return ['br', 'gzip'].find((encoding) =>
    accepts(encoding, req.headers['accept-encoding'])
  );
};

const encoder = (encoding) =>
  encoding === 'br'
    ? createBrotliCompress({
        params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY }
      })
    : createGzip();

const compressedHeaders = (headers, encoding) => {
  const compressed = {
    ...headers,
    'content-encoding': encoding,
    vary: headers.vary ? `${headers.vary}, Accept-Encoding` : 'Accept-Encoding'
  };
  delete compressed['content-length'];
  // a compressed body is no longer byte for byte the one the tag names
  if (compressed.etag?.startsWith('"'))
    compressed.etag = `W/${compressed.etag}`;
  return compressed;
};

// Only the path and query of a request go on to the Worker. A request line in
// absolute form, such as `GET http://example.com/ HTTP/1.1`, keeps its path
// and loses its host, so the proxy never reaches past the Worker.
const workerPath = (url) => {
  const { pathname, search } = new URL(url ?? '/', 'http://worker.invalid');
  return `${pathname}${search}`;
};

export function startCompressProxy({ host, port, upstreamPort }) {
  const agent = new Agent({ keepAlive: true });
  const sockets = new Set();

  const server = createServer((req, res) => {
    const forward = request(
      {
        host,
        port: upstreamPort,
        method: req.method,
        path: workerPath(req.url),
        agent,
        headers: { ...endToEnd(req.headers), 'accept-encoding': 'identity' }
      },
      (upstream) => {
        const headers = endToEnd(upstream.headers);
        const encoding = chooseEncoding(req, upstream);
        if (!encoding) {
          res.writeHead(upstream.statusCode, headers);
          pipeline(upstream, res, () => {});
          return;
        }
        res.writeHead(
          upstream.statusCode,
          compressedHeaders(headers, encoding)
        );
        pipeline(upstream, encoder(encoding), res, () => {});
      }
    );

    forward.on('error', (error) => {
      // a body already on its way can only be cut off
      if (res.headersSent) {
        res.destroy(error);
        return;
      }
      res.writeHead(502, { 'content-type': 'text/plain' });
      res.end(`The Worker didn't answer: ${error.message}`);
    });
    req.pipe(forward);
  });

  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });

  const close = () =>
    new Promise((done) => {
      server.close(() => done());
      for (const socket of sockets) socket.destroy();
      agent.destroy();
    });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve({ close }));
  });
}

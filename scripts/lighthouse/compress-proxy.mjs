import { Agent, createServer, request } from 'node:http';
import { pipeline } from 'node:stream';
import { constants, createBrotliCompress, createGzip } from 'node:zlib';

const CLOUDFLARE_COMPRESSED_TYPES = [
  /^text\//i,
  /^application\/(?:javascript|x-javascript|json|xml|wasm)/i,
  /^application\/[\w.-]+\+(?:json|xml)/i,
  /^image\/(?:svg\+xml|x-icon|vnd\.microsoft\.icon)/i,
  /^font\/(?:ttf|otf)/i
];

const isCompressible = (type) =>
  CLOUDFLARE_COMPRESSED_TYPES.some((pattern) => pattern.test(type));

// why: Cloudflare doesn't publish its Brotli quality; at 4 the landing's HTML comes to the 27 KB skuz.link sends
const CLOUDFLARE_BROTLI_QUALITY = 4;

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
        params: { [constants.BROTLI_PARAM_QUALITY]: CLOUDFLARE_BROTLI_QUALITY }
      })
    : createGzip();

const weakenStrongEtag = (etag) => (etag?.startsWith('"') ? `W/${etag}` : etag);

const compressedHeaders = (headers, encoding) => {
  const compressed = {
    ...headers,
    'content-encoding': encoding,
    vary: headers.vary ? `${headers.vary}, Accept-Encoding` : 'Accept-Encoding'
  };
  delete compressed['content-length'];
  if (compressed.etag) compressed.etag = weakenStrongEtag(compressed.etag);
  return compressed;
};

// why: Node passes an absolute-form request line like `GET http://example.com/` on with its host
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

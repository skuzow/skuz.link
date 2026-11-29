// Sits in front of `wrangler dev` and serves its responses the way
// Cloudflare's edge does:
// - Over HTTP/2. wrangler only speaks HTTP/1.1, and Lighthouse's simulated
//   phone then queues the landing's 47 requests on 6 connections: mobile
//   Performance drops from 91 to 83 on the same build.
// - Compressed with Brotli, else gzip. wrangler compresses too, but picks gzip
//   for Chrome, and the landing's HTML then arrives at 40 KB instead of 27 KB.
// Chrome speaks HTTP/2 only over TLS, so the proxy serves HTTPS with a
// throwaway certificate. Requests keep their Host header, so the Worker sees
// the address Lighthouse opened.
import { createSecureServer } from 'node:http2';
import { Agent, request } from 'node:https';
import { pipeline } from 'node:stream';
import { constants, createBrotliCompress, createGzip } from 'node:zlib';

// the content types Cloudflare compresses:
// https://developers.cloudflare.com/speed/optimization/content/compression/
const COMPRESSIBLE =
  /^(?:text\/|application\/(?:javascript|x-javascript|json|xml|wasm|[\w.-]+\+(?:json|xml))|image\/(?:svg\+xml|x-icon|vnd\.microsoft\.icon)|font\/(?:ttf|otf))/i;

// production's Brotli: at this quality the landing's HTML comes to the same
// 26.7 KB that skuz.link sends
const BROTLI_QUALITY = 4;

// headers about one connection, which each side sets for itself, and
// HTTP/2's pseudo-headers, which HTTP/1.1 has no place for
const isConnectionHeader = (name) =>
  name.startsWith(':') ||
  [
    'connection',
    'keep-alive',
    'transfer-encoding',
    'upgrade',
    'proxy-connection',
    'http2-settings'
  ].includes(name);

const withoutConnectionHeaders = (headers) =>
  Object.fromEntries(
    Object.entries(headers).filter(([name]) => !isConnectionHeader(name))
  );

const accepts = (acceptEncoding = '', encoding) =>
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
    !COMPRESSIBLE.test(headers['content-type'] ?? '');
  if (skip) return undefined;

  return ['br', 'gzip'].find((encoding) =>
    accepts(req.headers['accept-encoding'], encoding)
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

// `upstreamPort` serves HTTPS with the same throwaway certificate
export function startEdgeProxy({ host, port, upstreamPort, key, cert }) {
  const agent = new Agent({ keepAlive: true, rejectUnauthorized: false });
  const sockets = new Set();

  const server = createSecureServer(
    { key, cert, allowHTTP1: true },
    (req, res) => {
      const forward = request(
        {
          host,
          port: upstreamPort,
          method: req.method,
          path: req.url,
          agent,
          headers: {
            ...withoutConnectionHeaders(req.headers),
            host: req.headers[':authority'] ?? req.headers.host,
            'accept-encoding': 'identity'
          }
        },
        (upstream) => {
          const headers = withoutConnectionHeaders(upstream.headers);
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
        // a body already on its way, maybe compressed, can only be cut off
        if (res.headersSent) {
          res.destroy(error);
          return;
        }
        res.writeHead(502, { 'content-type': 'text/plain' });
        res.end(`The Worker didn't answer: ${error.message}`);
      });
      req.pipe(forward);
    }
  );

  server.on('secureConnection', (socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () =>
      resolve({
        close: () =>
          new Promise((done) => {
            server.close(() => done());
            for (const socket of sockets) socket.destroy();
            agent.destroy();
          })
      })
    );
  });
}

import { get as httpGet } from 'node:http';
import { get as httpsGet } from 'node:https';

// GETs a URL and counts its bytes as they arrive, which fetch() would
// decompress and hide. `selfSigned` trusts the local site's throwaway
// certificate.
export const fetchRaw = (
  url,
  { headers = {}, selfSigned = false, timeout = 30_000 } = {}
) =>
  new Promise((resolve, reject) => {
    const get = url.startsWith('https:') ? httpsGet : httpGet;
    const req = get(
      url,
      { headers, timeout, rejectUnauthorized: !selfSigned },
      (res) => {
        let bytes = 0;
        res.on('data', (chunk) => {
          bytes += chunk.length;
        });
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            location: res.headers.location,
            encoding: res.headers['content-encoding'],
            bytes
          })
        );
        res.on('error', reject);
      }
    );
    req.on('timeout', () =>
      req.destroy(new Error(`${url} didn't answer within ${timeout / 1000} s`))
    );
    req.on('error', reject);
  });

export const config = {
  api: {
    bodyParser: false, // мы будем сами читать тело, когда нужно
  },
};

// Читает тело запроса в буфер, только если оно есть
async function readBody(req) {
  // Для методов, которые не передают тело, сразу возвращаем пустой буфер
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return Buffer.alloc(0);
  }
  // Если нет заголовка content-length или transfer-encoding, тоже считаем, что тела нет
  const hasBody = req.headers['content-length'] || req.headers['transfer-encoding'];
  if (!hasBody) {
    return Buffer.alloc(0);
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  const { target } = req.query;
  if (!target) {
    res.status(400).send('Missing "target" query parameter');
    return;
  }

  // CORS-заголовки
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, PROPFIND, OPTIONS, DELETE, MKCOL');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Depth, Accept');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Собираем заголовки, исключая служебные
  const requestHeaders = {};
  for (const [key, value] of Object.entries(req.headers)) {
    const lower = key.toLowerCase();
    if (lower !== 'host' && lower !== 'referer' && lower !== 'content-length' && lower !== 'transfer-encoding') {
      requestHeaders[lower] = value;
    }
  }

  try {
    const bodyBuffer = await readBody(req);
    const fetchOptions = {
      method: req.method,
      headers: requestHeaders,
    };
    if (bodyBuffer.length > 0) {
      fetchOptions.body = bodyBuffer;
    }

    const response = await fetch(target, fetchOptions);
    const responseBody = await response.text();

    const responseHeaders = {};
    response.headers.forEach((value, name) => {
      responseHeaders[name] = value;
    });
    responseHeaders['access-control-allow-origin'] = '*';
    responseHeaders['access-control-allow-methods'] = 'GET, PUT, PROPFIND, OPTIONS, DELETE, MKCOL';
    responseHeaders['access-control-allow-headers'] = 'Authorization, Content-Type, Depth, Accept';

    res.writeHead(response.status, responseHeaders);
    res.end(responseBody);
  } catch (error) {
    console.error('Proxy error:', error);
    res.status(502).send('Proxy error: ' + error.message);
  }
}

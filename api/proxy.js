export const config = {
  api: {
    bodyParser: false, // отключаем встроенный парсер
  },
};

// Читает тело запроса (ReadableStream) и возвращает Buffer
async function readBody(req) {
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

  // CORS-заголовки (разрешаем всё необходимое для WebDAV)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, PROPFIND, OPTIONS, DELETE, MKCOL');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Depth, Accept');
  res.setHeader('Access-Control-Max-Age', '86400');

  // Preflight (OPTIONS)
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Собираем заголовки для запроса к целевому серверу (исключая служебные)
  const requestHeaders = {};
  for (const [key, value] of Object.entries(req.headers)) {
    const lower = key.toLowerCase();
    if (lower !== 'host' && lower !== 'referer' && lower !== 'content-length' && lower !== 'transfer-encoding') {
      requestHeaders[lower] = value;
    }
  }

  try {
    // Читаем тело запроса, если оно есть (для PUT, PROPFIND и т.д.)
    const bodyBuffer = await readBody(req);
    const fetchOptions = {
      method: req.method,
      headers: requestHeaders,
    };
    if (bodyBuffer.length > 0) {
      fetchOptions.body = bodyBuffer;
    }

    // Отправляем запрос к целевому WebDAV-серверу
    const response = await fetch(target, fetchOptions);

    // Читаем ответ как текст
    const responseBody = await response.text();

    // Собираем заголовки ответа от WebDAV, добавляя CORS
    const responseHeaders = {};
    response.headers.forEach((value, name) => {
      responseHeaders[name] = value;
    });
    responseHeaders['access-control-allow-origin'] = '*';
    responseHeaders['access-control-allow-methods'] = 'GET, PUT, PROPFIND, OPTIONS, DELETE, MKCOL';
    responseHeaders['access-control-allow-headers'] = 'Authorization, Content-Type, Depth, Accept';

    // Отправляем ответ обратно браузеру
    res.writeHead(response.status, responseHeaders);
    res.end(responseBody);
  } catch (error) {
    console.error('Proxy error:', error);
    res.status(502).send('Proxy error: ' + error.message);
  }
}

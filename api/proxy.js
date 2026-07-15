// Отключаем автоматический парсинг тела, чтобы корректно передавать любые данные
export const config = {
    api: {
        bodyParser: false,
    },
};

export default async function handler(req, res) {
    const { target } = req.query;
    if (!target) {
        return res.status(400).send('Missing "target" query parameter');
    }

    // Настройка CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, PROPFIND, OPTIONS, DELETE, MKCOL');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Depth, Accept');
    res.setHeader('Access-Control-Max-Age', '86400');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    // Копируем заголовки, исключая служебные
    const headers = {};
    for (const [key, value] of Object.entries(req.headers)) {
        const lower = key.toLowerCase();
        if (lower !== 'host' && lower !== 'referer' && lower !== 'content-length' && lower !== 'transfer-encoding') {
            headers[lower] = value;
        }
    }

    try {
        const fetchOptions = {
            method: req.method,
            headers: headers,
        };

        // Передаём тело запроса, если оно есть (для PUT, PROPFIND и т.д.)
        if (req.method !== 'GET' && req.method !== 'HEAD' && req.body) {
            fetchOptions.body = req.body; // это Buffer
        }

        const response = await fetch(target, fetchOptions);
        const body = await response.text();

        // Собираем заголовки ответа
        const responseHeaders = {};
        response.headers.forEach((value, name) => {
            responseHeaders[name] = value;
        });
        // Добавляем CORS-заголовки
        responseHeaders['access-control-allow-origin'] = '*';
        responseHeaders['access-control-allow-methods'] = 'GET, PUT, PROPFIND, OPTIONS, DELETE, MKCOL';
        responseHeaders['access-control-allow-headers'] = 'Authorization, Content-Type, Depth, Accept';

        res.writeHead(response.status, responseHeaders);
        res.end(body);
    } catch (error) {
        res.status(502).send('Proxy error: ' + error.message);
    }
}

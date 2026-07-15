export default async function handler(req, res) {
    const { target } = req.query;
    if (!target) return res.status(400).send('Missing target');

    // CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, PROPFIND, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Depth');

    if (req.method === 'OPTIONS') return res.status(200).end();

    try {
        const fetch = (await import('node-fetch')).default;
        const headers = {};
        for (const [k, v] of Object.entries(req.headers)) {
            const lower = k.toLowerCase();
            if (lower !== 'host' && lower !== 'referer') headers[lower] = v;
        }

        const response = await fetch(target, {
            method: req.method,
            headers,
            body: req.method === 'PUT' ? req.body : undefined,
        });

        const data = await response.text();
        res.status(response.status).send(data);
    } catch (e) {
        res.status(502).send(e.message);
    }
}

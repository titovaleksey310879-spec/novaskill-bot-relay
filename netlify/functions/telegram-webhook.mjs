export default async (req) => {
  if (req.method === 'GET') {
    return new Response(JSON.stringify({ ok: true, service: 'novaskill-bot-relay' }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }

  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  // Verify Telegram webhook secret token header (blocks forged third-party POSTs)
  const expectedSecret = Netlify.env.get('TELEGRAM_WEBHOOK_SECRET');
  if (expectedSecret) {
    const receivedSecret = req.headers.get('x-telegram-bot-api-secret-token') || '';
    if (receivedSecret !== expectedSecret) {
      return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  // Enforce payload size guard & valid JSON before forwarding
  const body = await req.text();
  if (!body || body.length > 65536) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid payload size' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    JSON.parse(body);
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const gasUrl = Netlify.env.get('GAS_WEBAPP_URL');
  if (gasUrl) {
    try {
      await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        redirect: 'follow'
      });
    } catch (err) {
      console.error('GAS forward error:', err);
    }
  }

  // Always return HTTP 200 OK to Telegram (eliminates GAS 302 retry loops)
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff'
    }
  });
};

export const config = {
  path: '/api/telegram-webhook'
};

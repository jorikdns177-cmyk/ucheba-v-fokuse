// Run once with the production bot token after deploying /api/telegram.
import { appUrl, telegram, webhookSecret, welcomePhoto } from '../api/telegram.mjs';

async function setup() {
  if (!process.env.TELEGRAM_BOT_TOKEN) throw new Error('Missing bot token');
  const bot = await telegram('getMe');
  if (bot.result?.username?.toLowerCase() !== 'ucheba_fokus_bot') throw new Error('Wrong bot');
  const url = appUrl + 'api/telegram';
  const current = await telegram('getWebhookInfo');
  if (!current.ok) throw new Error('Cannot read webhook');
  if (current.result.url && current.result.url !== url) throw new Error('Another webhook is active');
  console.log('Telegram webhook before setup:', current.result.url ? 'matching' : 'unset');

  // Verify that the live handler accepts the secret without contacting any chat.
  const secret = webhookSecret();
  const probe = await fetch(url, {
    method: 'POST', redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret },
    body: JSON.stringify({ update_id: 0 })
  });
  if (probe.status !== 204) throw new Error('Live handler check failed');
  const photo = await fetch(welcomePhoto, { method: 'HEAD' });
  if (!photo.ok || !photo.headers.get('content-type')?.startsWith('image/jpeg')) {
    throw new Error('Welcome photo unavailable');
  }
  const saved = await telegram('setWebhook', { url, secret_token: secret, allowed_updates: ['message'] });
  if (!saved.ok) throw new Error('Webhook registration failed');
  const check = await telegram('getWebhookInfo');
  if (!check.ok || check.result.url !== url || !check.result.allowed_updates?.includes('message')) {
    throw new Error('Webhook verification failed');
  }
  console.log('Verified @Ucheba_fokus_bot: live handler, welcome photo and message webhook');
}

setup().catch(error => {
  // Never log a request URL or the Telegram token.
  console.error(error.constructor === Error ? error.message : 'Telegram setup request failed');
  process.exitCode = 1;
});

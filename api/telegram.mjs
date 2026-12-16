import { createHmac, timingSafeEqual } from 'node:crypto';

export const appUrl = 'https://ucheba-v-fokuse.vercel.app/';
export const welcomePhoto = appUrl + 'assets/telegram-welcome.jpg';
const welcome = `Добро пожаловать в <b>«Учёбу в фокусе»</b> 🎯

Твой персональный помощник в подготовке к ЕГЭ по <b>русскому языку и профильной математике</b>.

Здесь ты можешь

📚 Изучать теорию и разбирать сложные темы.
📝 Решать тесты по выбранным заданиям.
📸 Проверять свои решения по фотографии с помощью ИИ.
✍️ Получать подробный разбор итогового сочинения.
📊 Отслеживать прогресс и работать над ошибками.
⭐ Сохранять важные материалы в избранное.

Занимайся в своём темпе, учись на ошибках и становись на шаг ближе к заветным 100 баллам.

<b>Твоя цель — высокий балл. Наша — помочь тебе его достичь.</b> 💜

Жми на кнопку ниже и погнали готовиться! 👇`;

export function webhookSecret() {
  return createHmac('sha256', process.env.TELEGRAM_BOT_TOKEN)
    .update('ucheba-v-fokuse:telegram-webhook:v1').digest('hex');
}

export async function telegram(method, body = {}) {
  const response = await fetch('https://api.telegram.org/bot' + process.env.TELEGRAM_BOT_TOKEN + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000)
  });
  return response.json();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!process.env.TELEGRAM_BOT_TOKEN) return res.status(503).end();
  const secret = req.headers['x-telegram-bot-api-secret-token'];
  if (typeof secret !== 'string' || !/^[a-f0-9]{64}$/.test(secret) ||
      !timingSafeEqual(Buffer.from(secret), Buffer.from(webhookSecret()))) {
    return res.status(403).end();
  }

  const message = req.body?.message;
  if (message?.chat?.type !== 'private' || !Number.isSafeInteger(message.chat.id) ||
      !/^\/start(?:@Ucheba_fokus_bot)?(?:\s|$)/i.test(message.text || '')) {
    return res.status(204).end();
  }
  const options = {
    chat_id: message.chat.id,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [[{ text: '🚀 Начать подготовку', web_app: { url: appUrl } }]]
    }
  };
  try {
    let result = await telegram('sendPhoto', { ...options, photo: welcomePhoto, caption: welcome });
    if (result.error_code === 400) {
      result = await telegram('sendMessage', { ...options, text: welcome });
    }
    // A user who blocked the bot cannot receive a retry.
    return res.status(result.ok || result.error_code === 403 ? 204 : 502).end();
  } catch {
    return res.status(502).end();
  }
}

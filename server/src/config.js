const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env');

if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');

  content.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }

    const separatorIndex = trimmed.indexOf('=');

    if (separatorIndex === -1) {
      return;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  });
}

function readSecretValue(value, filePathValue) {
  const inlineValue = String(value || '').trim();
  const maybeFilePath = String(filePathValue || '').trim();

  if (inlineValue) {
    return inlineValue.replace(/\\n/g, '\n');
  }

  if (!maybeFilePath) {
    return '';
  }

  const resolvedPath = path.isAbsolute(maybeFilePath)
    ? maybeFilePath
    : path.join(__dirname, '..', maybeFilePath);

  // 防止路径遍历：确保解析后的路径在项目目录内
  const projectRoot = path.resolve(__dirname, '..');
  if (!path.resolve(resolvedPath).startsWith(projectRoot + path.sep)) {
    return '';
  }

  if (!fs.existsSync(resolvedPath)) {
    return '';
  }

  return fs.readFileSync(resolvedPath, 'utf8');
}

const siteBaseUrl = String(
  process.env.SITE_BASE_URL || process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
).replace(/\/$/, '');

const config = {
  port: process.env.PORT || 3000,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  adminOrigin: process.env.ADMIN_ORIGIN || 'http://localhost:5174',
  mysql: {
    host: process.env.MYSQL_HOST || '',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || '',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || '',
  },
  redisUrl: process.env.REDIS_URL || '',
  sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS || 60 * 60 * 24),
  contentModeration: {
    forumBlockedKeywords: process.env.FORUM_BLOCKED_KEYWORDS || '',
    forumMaxUrls: Number(process.env.FORUM_MAX_URLS || 5),
    forumMaxRepeatedChars: Number(process.env.FORUM_MAX_REPEATED_CHARS || 20),
  },
  payment: {
    siteBaseUrl,
    orderExpireMinutes: Math.max(5, Number(process.env.PAYMENT_ORDER_EXPIRE_MINUTES || 30)),
    wechat: {
      appId: process.env.WECHAT_PAY_APP_ID || '',
      mchId: process.env.WECHAT_PAY_MCH_ID || '',
      serialNo: process.env.WECHAT_PAY_SERIAL_NO || '',
      privateKey: readSecretValue(
        process.env.WECHAT_PAY_PRIVATE_KEY,
        process.env.WECHAT_PAY_PRIVATE_KEY_PATH,
      ),
      platformPublicKey: readSecretValue(
        process.env.WECHAT_PAY_PLATFORM_PUBLIC_KEY,
        process.env.WECHAT_PAY_PLATFORM_PUBLIC_KEY_PATH,
      ),
      platformSerialNo: process.env.WECHAT_PAY_PLATFORM_SERIAL_NO || '',
      apiV3Key: process.env.WECHAT_PAY_API_V3_KEY || '',
      notifyUrl: process.env.WECHAT_PAY_NOTIFY_URL || `${siteBaseUrl}/api/payments/wechat/notify`,
    },
    alipay: {
      appId: process.env.ALIPAY_APP_ID || '',
      gateway: process.env.ALIPAY_GATEWAY || 'https://openapi.alipay.com/gateway.do',
      merchantPrivateKey: readSecretValue(
        process.env.ALIPAY_PRIVATE_KEY,
        process.env.ALIPAY_PRIVATE_KEY_PATH,
      ),
      alipayPublicKey: readSecretValue(
        process.env.ALIPAY_PUBLIC_KEY,
        process.env.ALIPAY_PUBLIC_KEY_PATH,
      ),
      sellerId: process.env.ALIPAY_SELLER_ID || '',
      notifyUrl: process.env.ALIPAY_NOTIFY_URL || `${siteBaseUrl}/api/payments/alipay/notify`,
      returnUrl: process.env.ALIPAY_RETURN_URL || siteBaseUrl,
    },
  },
};

module.exports = { config };

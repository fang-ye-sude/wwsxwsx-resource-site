const crypto = require('crypto');

function normalizeMoney(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return 0;
  }

  return Math.max(0, Math.round(amount * 100) / 100);
}

function normalizePem(value) {
  return String(value || '').trim().replace(/\\n/g, '\n');
}

function signWithRsaSha256(content, privateKey) {
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(content, 'utf8');
  signer.end();
  return signer.sign(normalizePem(privateKey), 'base64');
}

function verifyWithRsaSha256(content, signature, publicKey) {
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(content, 'utf8');
  verifier.end();
  return verifier.verify(normalizePem(publicKey), signature, 'base64');
}

function formatDateTime(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function buildSignedParamString(params) {
  return Object.keys(params)
    .filter((key) => key !== 'sign' && key !== 'sign_type' && params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
}

function buildUrlWithParams(baseUrl, params) {
  const url = new URL(baseUrl);

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  });

  return url.toString();
}

function parseJsonSafely(value, fallbackValue = null) {
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallbackValue;
  }
}

function createPaymentGateway(config) {
  const paymentConfig = config?.payment || {};
  const wechatConfig = paymentConfig.wechat || {};
  const alipayConfig = paymentConfig.alipay || {};

  function ensureWechatReady() {
    if (
      !wechatConfig.appId ||
      !wechatConfig.mchId ||
      !wechatConfig.serialNo ||
      !wechatConfig.privateKey ||
      !wechatConfig.apiV3Key ||
      !wechatConfig.notifyUrl
    ) {
      const error = new Error('微信支付配置不完整，请检查商户号、应用ID、商户私钥、证书序列号和回调地址');
      error.status = 500;
      throw error;
    }
  }

  function ensureWechatNotifyReady() {
    ensureWechatReady();

    if (!wechatConfig.platformPublicKey) {
      const error = new Error('微信支付平台公钥未配置，无法校验支付回调');
      error.status = 500;
      throw error;
    }
  }

  function ensureAlipayReady() {
    if (
      !alipayConfig.appId ||
      !alipayConfig.gateway ||
      !alipayConfig.merchantPrivateKey ||
      !alipayConfig.alipayPublicKey ||
      !alipayConfig.notifyUrl
    ) {
      const error = new Error('支付宝配置不完整，请检查应用ID、网关、应用私钥、支付宝公钥和回调地址');
      error.status = 500;
      throw error;
    }
  }

  async function createWeChatNativeOrder({ orderNo, amount, subject }) {
    ensureWechatReady();

    const requestBody = JSON.stringify({
      appid: wechatConfig.appId,
      mchid: wechatConfig.mchId,
      description: subject,
      out_trade_no: orderNo,
      notify_url: wechatConfig.notifyUrl,
      amount: {
        total: Math.round(normalizeMoney(amount) * 100),
        currency: 'CNY',
      },
    });

    const nonce = crypto.randomBytes(16).toString('hex');
    const timestamp = String(Math.floor(Date.now() / 1000));
    const requestPath = '/v3/pay/transactions/native';
    const signContent = `POST\n${requestPath}\n${timestamp}\n${nonce}\n${requestBody}\n`;
    const signature = signWithRsaSha256(signContent, wechatConfig.privateKey);

    const response = await fetch(`https://api.mch.weixin.qq.com${requestPath}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'codex-payment-server/1.0',
        Authorization:
          `WECHATPAY2-SHA256-RSA2048 mchid="${wechatConfig.mchId}",` +
          `nonce_str="${nonce}",signature="${signature}",timestamp="${timestamp}",serial_no="${wechatConfig.serialNo}"`,
      },
      body: requestBody,
    });

    const responseText = await response.text();
    const responsePayload = parseJsonSafely(responseText, {});

    if (!response.ok) {
      const error = new Error(
        responsePayload?.message ||
          responsePayload?.detail ||
          `微信支付下单失败（HTTP ${response.status}）`,
      );
      error.status = 502;
      throw error;
    }

    return {
      channel: 'wechat',
      mode: 'qrcode',
      qr_code_url: responsePayload.code_url || '',
      provider_payload: responsePayload,
    };
  }

  function decryptWeChatResource(resource) {
    const apiV3Key = String(wechatConfig.apiV3Key || '');

    if (Buffer.byteLength(apiV3Key, 'utf8') !== 32) {
      const error = new Error('微信支付 APIv3 Key 必须为 32 字节');
      error.status = 500;
      throw error;
    }

    const ciphertextBuffer = Buffer.from(resource.ciphertext || '', 'base64');
    const nonceBuffer = Buffer.from(resource.nonce || '', 'utf8');
    const associatedDataBuffer = Buffer.from(resource.associated_data || '', 'utf8');
    const authTag = ciphertextBuffer.subarray(ciphertextBuffer.length - 16);
    const encrypted = ciphertextBuffer.subarray(0, ciphertextBuffer.length - 16);

    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(apiV3Key, 'utf8'), nonceBuffer, { authTagLength: 16 });
    if (associatedDataBuffer.length) {
      decipher.setAAD(associatedDataBuffer);
    }
    decipher.setAuthTag(authTag);

    const plainText = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    return parseJsonSafely(plainText, {});
  }

  function verifyWeChatNotification({ headers, rawBody }) {
    ensureWechatNotifyReady();

    const timestamp = headers['wechatpay-timestamp'];
    const nonce = headers['wechatpay-nonce'];
    const signature = headers['wechatpay-signature'];
    const serial = headers['wechatpay-serial'];

    if (!timestamp || !nonce || !signature) {
      const error = new Error('微信支付回调缺少签名头');
      error.status = 400;
      throw error;
    }

    if (wechatConfig.platformSerialNo && serial && serial !== wechatConfig.platformSerialNo) {
      const error = new Error('微信支付平台证书序列号不匹配');
      error.status = 400;
      throw error;
    }

    const signContent = `${timestamp}\n${nonce}\n${rawBody}\n`;
    const verified = verifyWithRsaSha256(signContent, signature, wechatConfig.platformPublicKey);

    if (!verified) {
      const error = new Error('微信支付回调验签失败');
      error.status = 400;
      throw error;
    }

    const payload = parseJsonSafely(rawBody, {});

    if (!payload?.resource) {
      const error = new Error('微信支付回调缺少资源体');
      error.status = 400;
      throw error;
    }

    return decryptWeChatResource(payload.resource);
  }

  function createAlipayPageOrder({ orderNo, amount, subject, description }) {
    ensureAlipayReady();

    const params = {
      app_id: alipayConfig.appId,
      method: 'alipay.trade.page.pay',
      format: 'JSON',
      charset: 'utf-8',
      sign_type: 'RSA2',
      timestamp: formatDateTime(new Date()),
      version: '1.0',
      notify_url: alipayConfig.notifyUrl,
      return_url: alipayConfig.returnUrl,
      biz_content: JSON.stringify({
        out_trade_no: orderNo,
        product_code: 'FAST_INSTANT_TRADE_PAY',
        total_amount: normalizeMoney(amount).toFixed(2),
        subject,
        body: description || subject,
      }),
    };

    const signContent = buildSignedParamString(params);
    const sign = signWithRsaSha256(signContent, alipayConfig.merchantPrivateKey);

    return {
      channel: 'alipay',
      mode: 'redirect',
      payment_url: buildUrlWithParams(alipayConfig.gateway, {
        ...params,
        sign,
      }),
      provider_payload: params,
    };
  }

  function verifyAlipayNotification(payload) {
    ensureAlipayReady();

    const signature = payload?.sign;

    if (!signature) {
      const error = new Error('支付宝回调缺少签名');
      error.status = 400;
      throw error;
    }

    const params = { ...payload };
    delete params.sign;
    delete params.sign_type;

    const signContent = buildSignedParamString(params);
    const verified = verifyWithRsaSha256(signContent, signature, alipayConfig.alipayPublicKey);

    if (!verified) {
      const error = new Error('支付宝回调验签失败');
      error.status = 400;
      throw error;
    }

    if (alipayConfig.appId && payload.app_id && payload.app_id !== alipayConfig.appId) {
      const error = new Error('支付宝回调应用ID不匹配');
      error.status = 400;
      throw error;
    }

    if (alipayConfig.sellerId && payload.seller_id && payload.seller_id !== alipayConfig.sellerId) {
      const error = new Error('支付宝回调商家账号不匹配');
      error.status = 400;
      throw error;
    }

    return payload;
  }

  return {
    createWeChatNativeOrder,
    verifyWeChatNotification,
    createAlipayPageOrder,
    verifyAlipayNotification,
  };
}

module.exports = { createPaymentGateway };

const express = require('express');

function readUserToken(req) {
  const header = req.headers.authorization || '';

  if (header.startsWith('Bearer ')) {
    return header.slice(7);
  }

  return req.cookies.user_session || '';
}

module.exports = function createPaymentsRouter(services) {
  const router = express.Router();

  router.post('/membership/orders', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const { planId, channel } = req.body || {};
      const data = await services.store.createMembershipPaymentOrder(token, planId, channel);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/articles/:slug/orders', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const { channel } = req.body || {};
      const data = await services.store.createArticlePaymentOrder(token, req.params.slug, channel);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/remote-help/orders', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const { slug, channel } = req.body || {};
      const data = await services.store.createRemoteHelpPaymentOrder(token, slug, channel);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/orders/:orderNo', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.getPaymentOrderStatus(token, req.params.orderNo);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/wechat/notify', async (req, res) => {
    try {
      const rawBody = req.rawBody || (req.body ? (typeof req.body === 'string' ? req.body : JSON.stringify(req.body)) : '');
      console.log('[WX_CB] Content-Type=' + (req.headers['content-type'] || 'none')
        + ' rawLen=' + rawBody.length
        + ' hasWechatpayTimestamp=' + !!req.headers['wechatpay-timestamp']
        + ' raw=' + rawBody.substring(0, 200));
      await services.store.handleWeChatPaymentNotification(req.headers, rawBody);
      res.json({
        code: 'SUCCESS',
        message: '成功',
      });
    } catch (error) {
      console.error('WeChat payment notify failed:', error);
      res.status(200).json({
        code: 'FAIL',
        message: error?.message || '处理失败',
      });
    }
  });

  router.post('/alipay/notify', async (req, res) => {
    try {
      await services.store.handleAlipayPaymentNotification(req.body || {});
      res.type('text/plain').send('success');
    } catch (error) {
      console.error('Alipay payment notify failed:', error);
      res.type('text/plain').status(200).send('failure');
    }
  });

  return router;
};

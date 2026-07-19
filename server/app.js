const express = require('express');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const path = require('path');
const crypto = require('crypto');

// Simple in-memory rate limiter
const rateLimitStore = new Map();
function rateLimiter(maxRequests = 20, windowMs = 60 * 1000) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress;
    const now = Date.now();
    const key = `${ip}:${req.path}`;
    const record = rateLimitStore.get(key);

    if (record && now - record.start < windowMs) {
      if (record.count >= maxRequests) {
        return res.status(429).json({
          ok: false,
          message: '请求过于频繁，请稍后再试',
        });
      }
      record.count++;
    } else {
      rateLimitStore.set(key, { start: now, count: 1 });
    }

    // Clean old entries every 5 minutes
    if (Math.random() < 0.01) {
      for (const [k, v] of rateLimitStore) {
        if (now - v.start > windowMs * 2) rateLimitStore.delete(k);
      }
    }
    next();
  };
}

// CSRF token generator
function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const host = req.headers.host;
  // Check origin first, fallback to referer
  const sourceUrl = origin || (referer ? new URL(referer).host : null);
  if (sourceUrl && !sourceUrl.endsWith(host)) {
    return res.status(403).json({ ok: false, message: '非法的跨站请求' });
  }
  next();
}

const { config } = require('./src/config');
const { createAppServices } = require('./src/lib/services');
const createPublicRouter = require('./src/routes/public');
const createAuthRouter = require('./src/routes/auth');
const createAdminRouter = require('./src/routes/admin');
const createPaymentsRouter = require('./src/routes/payments');

const app = express();
const services = createAppServices(config);

app.locals.services = services;

app.use(logger('dev'));
app.use(express.json({
  limit: '2mb',
  verify(req, res, buf) {
    req.rawBody = buf.toString();
  },
}));
// Capture raw XML body for WeChat APIv2 callbacks
app.use(express.text({
  type: ['text/xml', 'application/xml'],
  verify(req, res, buf) {
    req.rawBody = buf.toString();
  },
}));
app.use(express.urlencoded({
  extended: true,
  verify(req, res, buf) {
    req.rawBody = buf.toString();
  },
}));
app.use(cookieParser());
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Rate limiting on auth endpoints
app.use('/api/auth/login', rateLimiter(5, 60 * 1000));
app.use('/api/auth/user/login', rateLimiter(10, 60 * 1000));
app.use('/api/auth/user/register', rateLimiter(3, 60 * 1000));
app.use('/api/payments', rateLimiter(20, 60 * 1000));

// CSRF protection for state-changing requests
app.use(csrfProtection);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowOrigins = [config.frontendOrigin, config.adminOrigin, 'http://127.0.0.1:5173', 'http://127.0.0.1:5174'];

  if (!origin || allowOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || config.frontendOrigin);
  }

  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  return next();
});

app.use('/api', createPublicRouter(services));
app.use('/api/auth', createAuthRouter(services));
app.use('/api/admin', createAdminRouter(services));
app.use('/api/payments', createPaymentsRouter(services));

app.get('/api/health', async (req, res) => {
  const health = await services.store.getHealth();

  res.json({
    ok: true,
    data: health,
  });
});

app.use((req, res) => {
  res.status(404).json({
    ok: false,
    message: '未找到对应接口',
  });
});

app.use((error, req, res, next) => {
  const status = error && error.status ? error.status : 500;

  if (status >= 500) {
    console.error(error);
  }

  // 对 5xx 错误和未标记 status 的错误，不暴露内部信息
  const message = (status < 500 && error && error.message)
    ? error.message
    : '服务器内部错误';

  res.status(status).json({
    ok: false,
    message,
  });
});

module.exports = app;

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadDir = path.join(__dirname, '../../public/uploads/users');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const userAvatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dateDir = new Date().toISOString().split('T')[0].replace(/-/g, '/');
    const targetDir = path.join(uploadDir, dateDir);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    cb(null, targetDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const hash = crypto.randomBytes(8).toString('hex');
    cb(null, `${Date.now()}-${hash}${ext}`);
  },
});

const userAvatarUpload = multer({
  storage: userAvatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error('仅支持 JPG/PNG/GIF/WEBP 格式图片'));
  },
});

function readToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return req.cookies.admin_session || '';
}

function readUserToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return req.cookies.user_session || '';
}

module.exports = function createAuthRouter(services) {
  const router = express.Router();
  const isSecure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';

  async function requirePublicUser(req, res, next) {
    try {
      const token = readUserToken(req);
      const profile = await services.store.getSession(token);

      if (!profile || profile.role === 'admin') {
        return res.status(401).json({
          ok: false,
          message: '请先登录',
        });
      }

      req.userToken = token;
      req.userProfile = profile;
      return next();
    } catch (error) {
      return next(error);
    }
  }

  router.post('/login', async (req, res, next) => {
    try {
      const { username, password } = req.body || {};

      if (!username || !password) {
        return res.status(400).json({
          ok: false,
          message: '请输入用户名和密码',
        });
      }

      const result = await services.store.login(username, password);

      if (!result) {
        return res.status(401).json({
          ok: false,
          message: '账号或密码错误',
        });
      }

      res.cookie('admin_session', result.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecure,
        maxAge: 1000 * 60 * 60 * 24,
      });

      return res.json({
        ok: true,
        data: result.profile,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/logout', async (req, res, next) => {
    try {
      const token = readToken(req);
      await services.store.logout(token);
      res.clearCookie('admin_session');
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/profile', async (req, res, next) => {
    try {
      const token = readToken(req);
      const profile = await services.store.getSession(token);

      if (!profile || profile.role !== 'admin') {
        return res.status(401).json({
          ok: false,
          message: '未登录',
        });
      }

      return res.json({
        ok: true,
        data: profile,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/user/register', async (req, res, next) => {
    try {
      const result = await services.store.registerPublicUser(req.body || {});

      res.cookie('user_session', result.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecure,
        maxAge: 1000 * 60 * 60 * 24 * 7,
      });

      return res.json({
        ok: true,
        data: result.profile,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/user/plans', async (req, res, next) => {
    try {
      const data = await services.store.getMembershipPlans();
      return res.json({
        ok: true,
        data,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/user/login', async (req, res, next) => {
    try {
      const { username, password } = req.body || {};

      if (!username || !password) {
        return res.status(400).json({
          ok: false,
          message: '请输入用户名和密码',
        });
      }

      const result = await services.store.loginPublicUser(username, password);

      if (!result) {
        return res.status(401).json({
          ok: false,
          message: '账号或密码错误',
        });
      }

      res.cookie('user_session', result.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecure,
        maxAge: 1000 * 60 * 60 * 24 * 7,
      });

      return res.json({
        ok: true,
        data: result.profile,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/user/logout', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      await services.store.logout(token);
      res.clearCookie('user_session');
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/user/profile', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const profile = await services.store.getSession(token);

      if (!profile) {
        return res.status(401).json({
          ok: false,
          message: '未登录',
        });
      }

      return res.json({
        ok: true,
        data: profile,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/user/profile', requirePublicUser, async (req, res, next) => {
    try {
      const data = await services.store.updatePublicUserProfile(req.userToken, {
        nickname: req.body?.nickname,
        avatar_url: req.body?.avatar_url,
      });

      return res.json({
        ok: true,
        data,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/user/password', requirePublicUser, async (req, res, next) => {
    try {
      const data = await services.store.updatePublicUserPassword(req.userToken, {
        current_password: req.body?.current_password ?? req.body?.currentPassword,
        new_password: req.body?.new_password ?? req.body?.newPassword,
      });

      return res.json({
        ok: true,
        data,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/user/avatar', requirePublicUser, userAvatarUpload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          ok: false,
          message: '请选择要上传的图片',
        });
      }

      const relativePath = req.file.path
        .replace(path.join(__dirname, '../../public'), '')
        .replace(/\\/g, '/');

      const profile = await services.store.updatePublicUserProfile(req.userToken, {
        avatar_url: relativePath,
      });

      return res.json({
        ok: true,
        data: {
          url: relativePath,
          profile,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/user/center', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.getUserCenter(token);
      return res.json({
        ok: true,
        data,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/user/membership', async (req, res) => {
    return res.status(410).json({
      ok: false,
      message: '会员开通已切换为真实支付，请调用支付下单接口完成开通',
    });
  });

  return router;
};

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadDir = path.join(__dirname, '../../public/uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dateDir = new Date().toISOString().split('T')[0].replace(/-/g, '/');
    const targetDir = path.join(uploadDir, dateDir);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    cb(null, targetDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const hash = crypto.randomBytes(8).toString('hex');
    cb(null, `${Date.now()}-${hash}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const allowedExts = /\.(jpe?g|png|gif|webp)$/i;
    const extValid = allowedExts.test(path.extname(file.originalname).toLowerCase());
    const mimeValid = allowedMimes.includes(file.mimetype);
    if (extValid && mimeValid) {
      cb(null, true);
    } else {
      cb(new Error('仅支持图片格式（jpg, png, gif, webp），不支持SVG'));
    }
  },
});

function readToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return req.cookies.admin_session || '';
}

module.exports = function createAdminRouter(services) {
  const router = express.Router();

  router.use(async (req, res, next) => {
    try {
      const token = readToken(req);
      const profile = await services.store.getSession(token);

      if (!profile || profile.role !== 'admin') {
        return res.status(401).json({
          ok: false,
          message: '请先登录后台',
        });
      }

      req.profile = profile;
      return next();
    } catch (error) {
      return next(error);
    }
  });

  router.get('/dashboard', async (req, res, next) => {
    try {
      const data = await services.store.getDashboard();
      const metricLabels = ['文章总数', '分类总数', '启用公告', '用户总数'];
      const normalizedMetrics = (data?.metrics || []).map((item, index) => ({
        ...item,
        label: metricLabels[index] || String(item?.label || '统计项'),
      }));

      res.json({
        ok: true,
        data: {
          ...data,
          metrics: normalizedMetrics,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/articles', async (req, res, next) => {
    try {
      const data = await services.store.getAdminArticles({
        search: req.query.search,
        category: req.query.category,
        sort: req.query.sort,
        page: req.query.page,
        limit: req.query.limit,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/articles', async (req, res, next) => {
    try {
      const data = await services.store.createArticle(req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/articles/:id', async (req, res, next) => {
    try {
      const data = await services.store.updateArticle(req.params.id, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/articles/:id', async (req, res, next) => {
    try {
      await services.store.deleteArticle(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/categories', async (req, res, next) => {
    try {
      const data = await services.store.getCategories();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/categories-flat', async (req, res, next) => {
    try {
      const data = await services.store.getCategoriesFlat();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/categories', async (req, res, next) => {
    try {
      const data = await services.store.createCategory(req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/categories/:id', async (req, res, next) => {
    try {
      const data = await services.store.updateCategory(req.params.id, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/categories/:id', async (req, res, next) => {
    try {
      await services.store.deleteCategory(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/announcements', async (req, res, next) => {
    try {
      const data = await services.store.getAnnouncements({
        page: req.query.page,
        limit: req.query.limit,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/announcements', async (req, res, next) => {
    try {
      const data = await services.store.saveAnnouncement(req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/announcements/:id', async (req, res, next) => {
    try {
      const data = await services.store.saveAnnouncement(req.body || {}, req.params.id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/announcements/:id', async (req, res, next) => {
    try {
      await services.store.deleteAnnouncement(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/users', async (req, res, next) => {
    try {
      const data = await services.store.getUsers({
        search: req.query.search,
        role: req.query.role,
        status: req.query.status,
        page: req.query.page,
        limit: req.query.limit,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/remote-help-orders', async (req, res, next) => {
    try {
      const data = await services.store.getAdminRemoteHelpOrders({
        page: req.query.page,
        limit: req.query.limit,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/remote-help-orders/:id/status', async (req, res, next) => {
    try {
      const data = await services.store.updateRemoteHelpRequestStatus(req.params.id, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/revenue-overview', async (req, res, next) => {
    try {
      const data = await services.store.getRevenueOverview({
        page: req.query.page,
        limit: req.query.limit,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/revenue-overview/fulfill', async (req, res, next) => {
    try {
      const { orderNo } = req.body || {};
      if (!orderNo) return res.status(400).json({ ok: false, message: '缺少订单号' });
      const result = await services.store.manualFulfillOrder(orderNo);
      res.json({ ok: true, data: result });
    } catch (error) {
      next(error);
    }
  });

  router.get('/revenue-overview/orders', async (req, res, next) => {
    try {
      const data = await services.store.getRevenueOverview({
        page: req.query.page,
        limit: req.query.limit,
      });
      res.json({ ok: true, data: { rows: data.recent_orders || [], total: data.recent_orders_total || 0, page: data.recent_orders_page || 1 } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/follow-records', async (req, res, next) => {
    try {
      const data = await services.store.getAdminFollowRecords();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/private-messages', async (req, res, next) => {
    try {
      const data = await services.store.getAdminPrivateMessages();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/private-messages/:id/status', async (req, res, next) => {
    try {
      const data = await services.store.updatePrivateMessageStatus(req.params.id, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/users', async (req, res, next) => {
    try {
      const data = await services.store.createUser(req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/users/:id', async (req, res, next) => {
    try {
      const data = await services.store.updateUser(req.params.id, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/users/:id', async (req, res, next) => {
    try {
      if (Number(req.params.id) === Number(req.profile.id)) {
        return res.status(400).json({
          ok: false,
          message: '不能删除当前登录的管理员账号',
        });
      }
      await services.store.deleteUser(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/membership-plans', async (req, res, next) => {
    try {
      const data = await services.store.getMembershipPlans();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/membership-plans', async (req, res, next) => {
    try {
      const data = await services.store.saveMembershipPlan(req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/membership-plans/:id', async (req, res, next) => {
    try {
      const data = await services.store.saveMembershipPlan(req.body || {}, req.params.id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/membership-plans/:id', async (req, res, next) => {
    try {
      await services.store.deleteMembershipPlan(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/settings', async (req, res, next) => {
    try {
      const data = await services.store.getSettingsMap();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/settings', async (req, res, next) => {
    try {
      const data = await services.store.updateSettings(req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ ok: false, message: '请选择文件' });
    }
    const relativePath = req.file.path.replace(path.join(__dirname, '../../public'), '').replace(/\\/g, '/');
    res.json({
      ok: true,
      url: relativePath,
      filename: req.file.filename,
      size: req.file.size,
    });
  });

  router.get('/forum-categories', async (req, res, next) => {
    try {
      const data = await services.store.getForumCategories();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/forum-categories', async (req, res, next) => {
    try {
      const data = await services.store.saveForumCategory(req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/forum-categories/:id', async (req, res, next) => {
    try {
      const data = await services.store.saveForumCategory(req.body || {}, req.params.id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/forum-categories/:id', async (req, res, next) => {
    try {
      await services.store.deleteForumCategory(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/forum-threads', async (req, res, next) => {
    try {
      const data = await services.store.getForumThreads({
        categorySlug: req.query.category,
        sort: req.query.sort,
        includeAll: true,
        page: req.query.page,
        limit: req.query.limit,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/forum-threads/:id', async (req, res, next) => {
    try {
      const data = await services.store.updateForumThread(req.params.id, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/forum-threads/:id', async (req, res, next) => {
    try {
      await services.store.deleteForumThread(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/forum-posts', async (req, res, next) => {
    try {
      const data = await services.store.getForumPosts({
        threadId: req.query.thread_id,
        includeAll: true,
        page: req.query.page,
        limit: req.query.limit,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.put('/forum-posts/:id', async (req, res, next) => {
    try {
      const data = await services.store.updateForumPost(req.params.id, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/forum-posts/:id', async (req, res, next) => {
    try {
      await services.store.deleteForumPost(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  return router;
};

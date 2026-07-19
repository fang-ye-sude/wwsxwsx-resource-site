const express = require('express');

function readUserToken(req) {
  const header = req.headers.authorization || '';

  if (header.startsWith('Bearer ')) {
    return header.slice(7);
  }

  return req.cookies.user_session || '';
}

module.exports = function createPublicRouter(services) {
  const router = express.Router();

  router.get('/public/home', async (req, res, next) => {
    try {
      const data = await services.store.getHomeData();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/categories', async (req, res, next) => {
    try {
      const data = await services.store.getCategories();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/articles', async (req, res, next) => {
    try {
      const data = await services.store.getArticles({
        search: req.query.search,
        category: req.query.category,
        tag: req.query.tag,
        sort: req.query.sort,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/articles/:slug', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.getArticleBySlug(req.params.slug, { token });

      if (!data) {
        return res.status(404).json({
          ok: false,
          message: '内容不存在或已下线',
        });
      }

      return res.json({ ok: true, data });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/public/articles/:slug/external-link/purchase', async (req, res) => {
    return res.status(410).json({
      ok: false,
      message: '文章购买已切换为真实支付，请调用支付下单接口完成购买',
    });
  });

  router.get('/public/articles/:slug/external-link', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.getArticleExternalLink(token, req.params.slug);
      return res.json({ ok: true, data });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/public/community', async (req, res, next) => {
    try {
      const data = await services.store.getCommunity();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/announcements', async (req, res, next) => {
    try {
      const data = await services.store.getAnnouncements({ activeOnly: true });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/announcements/unread', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.getUnreadAnnouncements(token);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/announcements/read', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
      const data = await services.store.markAnnouncementsRead(token, ids);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/notifications', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.getUserNotifications(token, {
        limit: req.query.limit,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/notifications/read', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
      const data = await services.store.markUserNotificationsRead(token, ids);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/articles/:slug/comments', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const session = token ? await services.store.getSession(token) : null;
      const userId = session?.id || null;
      const data = await services.store.getArticleComments(req.params.slug, userId);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/articles/:slug/comments', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const { content, parent_id } = req.body || {};
      const data = await services.store.createArticleComment(token, req.params.slug, content, parent_id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/public/comments/:id', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.deleteArticleComment(token, req.params.id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/articles/:slug/like', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const session = token ? await services.store.getSession(token) : null;
      const userId = session?.id || null;
      const data = await services.store.getArticleLikeStatus(req.params.slug, userId);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/articles/:slug/like', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.toggleArticleLike(token, req.params.slug);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/comments/:id/like', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.toggleCommentLike(token, req.params.id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/users/:id/follow', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.toggleUserFollow(token, req.params.id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/users/:id/messages', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.createPrivateMessage(token, req.params.id, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/remote-help/requests', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.submitRemoteHelpRequest(token, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/forum/categories', async (req, res, next) => {
    try {
      const data = await services.store.getForumCategories();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/forum/categories', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.createPublicForumCategory(token, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/forum/threads', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const session = token ? await services.store.getSession(token) : null;
      const data = await services.store.getForumThreads({
        categorySlug: req.query.category,
        sort: req.query.sort,
        userId: session?.id || null,
      });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/public/forum/threads/:id', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const session = token ? await services.store.getSession(token) : null;
      const data = await services.store.getForumThread(req.params.id, { userId: session?.id || null });
      if (!data) {
        return res.status(404).json({ ok: false, message: '帖子不存在' });
      }
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/forum/threads', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.createForumThread(token, req.body || {});
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/forum/threads/:id/posts', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.createForumPost(token, req.params.id, req.body?.content);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/forum/threads/:id/like', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.toggleForumThreadLike(token, req.params.id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/public/forum/posts/:id/like', async (req, res, next) => {
    try {
      const token = readUserToken(req);
      const data = await services.store.toggleForumPostLike(token, req.params.id);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  });

  return router;
};

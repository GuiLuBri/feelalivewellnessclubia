const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function (app) {
  const target = process.env.REACT_APP_AUTH_API_URL;
  if (!target) return;

  let url;
  try {
    url = new URL(target);
  } catch {
    return;
  }

  const targetOrigin = `${url.protocol}//${url.host}`;
  const targetPath = url.pathname;
  const targetSearch = url.search || '';

  app.use(
    '/apps-script',
    createProxyMiddleware({
      target: targetOrigin,
      changeOrigin: true,
      secure: true,
      pathRewrite: (path) => {
        const rewritten = path.replace(/^\/apps-script/, targetPath);

        if (!targetSearch) return rewritten;

        const separator = rewritten.includes('?') ? '&' : '?';
        return `${rewritten}${separator}${targetSearch.replace(/^\?/, '')}`;
      },
    })
  );
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isAppPath =
      url.pathname === "/app" ||
      (url.pathname.startsWith("/app/") && !/\.[^/]+$/.test(url.pathname));
    if (isAppPath) {
      // App routes (React Router) are served by the app's own index.html.
      url.pathname = "/app/";
      return env.ASSETS.fetch(new Request(url.toString(), request));
    }
    return env.ASSETS.fetch(request);
  },
};

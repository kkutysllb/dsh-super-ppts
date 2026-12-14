// Runs under the real DSH Electron runtime (ELECTRON_RUN_AS_NODE=1).
// Registers this plugin's routes on the installed DSH WebServer and asks the
// WebServer's own admission code how each route is classified without a Peer.
const path = require('path');
const { pathToFileURL } = require('url');
const nm = path.dirname(process.env.DSH_INSTALL_DIR);
(async () => {
  const cordis = await import(pathToFileURL(path.join(nm, 'cordis/lib/index.js')).href);
  const web = await import(pathToFileURL(path.join(nm, 'dsh-host-webserver/lib/index.js')).href);
  const routesModule = await import(pathToFileURL(path.join(process.env.PPTS_ROOT, 'lib/routes.js')).href);
  const ctx = new cordis.Context();
  const server = new web.WebServer(ctx, { host: '127.0.0.1', port: 0, compression: 'none' });
  const specs = [];
  const fakeCtx = {
    webServer: {
      host: '127.0.0.1',
      register(route) { specs.push(route); return server.register(route); },
    },
    effect(fn) { return fn(); },
    get(name) { return name === 'webStartup' ? { trustedHosts: [] } : undefined; },
  };
  const dispose = routesModule.registerPptsRoutes(fakeCtx, { uploadLimitBytes: 1024 });
  try {
    const results = specs.map(route => ({
      path: route.path,
      auth: route.auth,
      admission: server.authorize({}, route.auth),
    }));
    process.stdout.write('__PPTS_AUTH_RESULT__' + JSON.stringify({ count: specs.length, results }) + '\n');
  } finally { dispose(); }
})().catch(error => { console.error(error && error.stack || error); process.exit(1); });

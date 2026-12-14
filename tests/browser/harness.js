(function () {
  var React = window.React;
  var ReactDOM = window.ReactDOM;
  var loaded = null;
  window.__ModuleLoader__ = {
    load: function (mod) {
      window.__clientRegistration = mod;
      loaded = mod.factory(function (name) {
        if (name === 'react') return React;
        throw new Error('unexpected require: ' + name);
      });
      window.__clientExports = loaded;
    },
  };
  var script = document.createElement('script');
  script.src = '/client.js';
  script.onload = function () { window.__clientReady = true; };
  script.onerror = function () { window.__clientError = 'failed to load /client.js'; };
  document.head.appendChild(script);

  function clean() {
    if (window.__root) { try { window.__root.unmount(); } catch (e) {} window.__root = null; }
    var rootEl = document.getElementById('root');
    rootEl.innerHTML = '';
    window.__root = ReactDOM.createRoot(rootEl);
  }

  function renderDetail(job, options) {
    options = options || {};
    clean();
    var apiCalls = [];
    window.__apiCalls = apiCalls;
    window.__sendCalls = [];
    window.__currentJob = job;
    function defaultApi(method, body) {
      apiCalls.push({ method: method, body: body });
      if (typeof window.__apiResponder === 'function') {
        var custom = window.__apiResponder(method, body);
        if (custom !== undefined) return Promise.resolve(custom);
      }
      if (method === 'jobs.get') return Promise.resolve(window.__currentJob || job);
      if (method === 'contracts.get') return Promise.resolve({ contract: window.__contract || { status: 'missing', levels: [] } });
      if (method === 'contracts.set') {
        var nextContract = { status: 'free', mode: 'free', levels: [] };
        window.__contract = nextContract;
        return Promise.resolve({ contract: nextContract, invalidated: 1 });
      }
      if (method === 'workorders.retry') return Promise.resolve(window.__currentJob || job);
      if (method === 'workorders.claim') return Promise.resolve(window.__currentJob || job);
      if (method === 'repairs.reset') return Promise.resolve(window.__repairsResetJob || window.__currentJob || job);
      return Promise.resolve(window.__currentJob || job);
    }
    var t = function (key) { return key; };
    var opts = {
      sendToSession: function (text) { window.__sendCalls.push(text); return Promise.resolve('submitted'); },
      job: job,
      onUpdated: function (next) {
        window.__updated = next;
        window.__currentJob = next;
        render(next);
        if (typeof options.onUpdated === 'function') options.onUpdated(next);
      },
      onBack: function () {},
    };
    if (options.useRealApi) delete opts.api;
    else opts.api = defaultApi;
    var Comp = window.__clientExports.__testHooks.makeJobDetailView(t, opts);
    var instance = React.createElement(Comp, { job: job });
    window.__root.render(instance);
    function render(nextJob) { window.__root.render(React.createElement(Comp, { job: nextJob })); }
  }

  window.__harness = {
    renderDetail: renderDetail,
    unmount: clean,
  };
})();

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

  function renderPicker(builtin, user) {
    clean();
    var Comp = window.__clientExports.__testHooks.makeTemplatePicker(
      window.__harness.t,
      {
        builtin: builtin || [],
        user: user || [],
        onPick: function (choice) { window.__picked = choice; },
        onClose: function () { window.__pickerClosed = true; },
      },
    )
    window.__root.render(React.createElement(Comp, null));
  }

  /** v2.3.1：renderPicker 扩展——第三参 userPacks、第四参 picker opts 透传。 */
  function renderPickerEx(builtin, user, packs, extraOpts) {
    clean();
    var Comp = window.__clientExports.__testHooks.makeTemplatePicker(
      window.__harness.t,
      Object.assign(
        {
          builtin: builtin || [],
          user: user || [],
          userPacks: packs || [],
          onPick: function (choice) { window.__picked = choice; },
          onClose: function () { window.__pickerClosed = true; },
        },
        extraOpts || {},
      ),
    )
    window.__root.render(React.createElement(Comp, null));
  }

  /** v2.3.1：设置页桥——fetch 拦截并记录到 window.__apiCalls，templates.list 走 window.__templatesList。 */
  function renderSettings(initialData) {
    clean();
    var apiCalls = [];
    window.__apiCalls = apiCalls;
    function reply(value) {
      return Promise.resolve({
        status: 200,
        text: function () { return Promise.resolve(JSON.stringify({ ok: true, value: value })); },
      });
    }
    window.fetch = function (url, init) {
      var method = String(url).split('/api/')[1] || String(url);
      var body = {};
      try { body = init && init.body ? JSON.parse(init.body) : {}; } catch (e) { body = {}; }
      apiCalls.push({ method: method, body: body });
      var custom = typeof window.__apiResponder === 'function' ? window.__apiResponder(method, body) : undefined;
      if (custom !== undefined) return reply(custom);
      if (method === 'templates.list') {
        return reply(window.__templatesList || initialData
          || { templates: [], builtinTemplates: [], defaultTemplate: null, prefs: {} });
      }
      if (method === 'packs.get' || method === 'packs.patch' || method === 'packs.copyBuiltin' || method === 'packs.fromTemplate') {
        return reply({ review: window.__packReview || {}, packs: [] });
      }
      if (method === 'packs.verify') {
        return reply({ verify: window.__verifyResult || { ok: true, status: 'PASS', fatalCount: 0, warningCount: 0 } });
      }
      return reply({});
    };
    var Comp = window.__clientExports.__testHooks.makeStatefulComponent(window.__harness.t);
    window.__root.render(React.createElement(Comp, null));
  }

  /** v2.3.1：审校视图桥——api 注入式记录（packs.patch/verify 走 window.__packReview / __verifyResult）。 */
  function renderReview(review) {
    clean();
    var apiCalls = [];
    window.__apiCalls = apiCalls;
    window.__reviewClosed = false;
    var Comp = window.__clientExports.__testHooks.makePackReviewView(window.__harness.t, {
      review: review,
      api: function (method, body) {
        apiCalls.push({ method: method, body: body });
        var custom = typeof window.__apiResponder === 'function' ? window.__apiResponder(method, body) : undefined;
        if (custom !== undefined) return Promise.resolve(custom);
        if (method === 'packs.patch') return Promise.resolve({ review: window.__patchedReview || review });
        if (method === 'packs.verify') {
          return Promise.resolve({ verify: window.__verifyResult || { ok: true, status: 'PASS', fatalCount: 0, warningCount: 0 } });
        }
        return Promise.resolve({});
      },
      onClose: function () { window.__reviewClosed = true; },
    });
    window.__root.render(React.createElement(Comp, { review: review }));
  }

  function renderNewTask() {
    clean();
    window.__createdInputs = [];
    var Comp = window.__clientExports.__testHooks.makeNewTaskView(
      window.__harness.t,
      {
        bridges: {
          createTask: function (input) {
            window.__createdInputs.push(input);
            return Promise.resolve({ task: { id: 't-test', title: input && input.title }, phase: 'waiting-launch' });
          },
        },
      },
    )
    window.__root.render(React.createElement(Comp, null));
  }

  window.__harness = {
    renderDetail: renderDetail,
    renderPicker: renderPicker,
    renderPickerEx: renderPickerEx,
    renderSettings: renderSettings,
    renderReview: renderReview,
    renderNewTask: renderNewTask,
    unmount: clean,
  };

  /** 与 client.js 的 t(key, params) 同形：键原样回显，{x} 插值由本地 fill 模拟。 */
  window.__harness.t = function (key, params) {
    var text = String(key)
    return String(text).replace(/\{(\w+)\}/g, function (m, k) {
      return params && Object.prototype.hasOwnProperty.call(params, k) ? String(params[k]) : m
    })
  }
})();

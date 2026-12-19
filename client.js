window.__ModuleLoader__.load({
  id: '@local/echelon',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState } = React;

    const NS = 'echelon';
    const PANEL_ID = 'echelon';
    const STATE_URL = '/api/echelon/state';
    const CHAT_URL = '/api/echelon/chat';
    const SELF_TEST_URL = '/api/echelon/self-test';

    const LANGUAGES = {
      en: {
        'panel.label': 'Echelon',
        'page.title': 'Echelon',
        'page.subtitle': 'M0 integration check: storage, the commander session, and one custom tool call.',
        'page.badge': 'M0',
        'page.refresh': 'Refresh',
        'page.retry': 'Retry',
        'page.loading': 'Loading M0 status…',
        'page.loadError': 'M0 status is unavailable',
        'page.refreshError': 'Could not refresh M0 status. Showing the last known state.',
        'page.footnote': 'M0 integration milestone. Task trees, blind review, and retrospective are not implemented yet.',
        'error.network': 'The Echelon Host API could not be reached.',
        'error.unauthorized': 'Not authorized.',
        'error.unknown': 'Something went wrong.',
        'error.invalidBody': 'The request was invalid.',
        'error.invalidMessage': 'The message was invalid.',
        'error.invalidMessageId': 'The message identifier was invalid.',
        'error.messageTooLong': 'The message is too long.',
        'error.serviceClosed': 'The M0 service is unavailable.',
        'error.modelDefaultMissing': 'No default model is configured.',
        'error.commanderTurnFailed': 'The Commander could not complete the turn',
        'error.emptyReply': 'The Commander returned no text.',
        'error.invalidResponse': 'The Host returned an invalid response.',
        'error.http': 'The Host request failed',
        'checks.title': 'Integration checks',
        'checks.stale': 'Last known',
        'check.api.label': 'Host API',
        'check.api.ok': 'Reachable',
        'check.api.fail': 'Unreachable',
        'check.storage.label': 'Storage domain',
        'check.storage.ok': 'Open',
        'check.storage.boots': 'boots',
        'check.commander.label': 'Commander session',
        'check.commander.ok': 'Ready',
        'check.fail': 'Not ready',
        'check.commander.session': 'session',
        'check.commander.model': 'model',
        'check.commander.created': 'created',
        'check.commander.resumed': 'resumed',
        'check.tool.label': 'Custom tool',
        'check.tool.ok': 'Verified',
        'check.tool.fail': 'Not verified',
        'check.tool.pending': 'Pending',
        'selfTest.title': 'Last M0 self-test',
        'selfTest.empty': 'No self-test has run yet.',
        'selfTest.running': 'Self-test in progress…',
        'selfTest.runningButton': 'Self-test running…',
        'selfTest.ok': 'Passed',
        'selfTest.fail': 'Failed',
        'selfTest.source': 'Source',
        'selfTest.source.auto': 'Automatic',
        'selfTest.source.manual': 'Manual',
        'selfTest.tools': 'Tools used',
        'selfTest.noTools': 'None',
        'selfTest.reply': 'Reply',
        'selfTest.error': 'Error',
        'selfTest.errorNotCalled': 'The echelon_ping tool was not called.',
        'selfTest.errorToolFailed': 'The echelon_ping tool returned an error.',
        'selfTest.errorNoText': 'The Commander returned no assistant text.',
        'selfTest.errorNoPong': 'The reply did not include the tool output.',
        'selfTest.usage': 'Tokens',
        'selfTest.usageInput': 'input',
        'selfTest.usageOutput': 'output',
        'selfTest.usageTotal': 'total',
        'selfTest.run': 'Run Commander self-test',
        'chat.title': 'Conversation with the Commander',
        'chat.subtitle': 'A temporary M0 self-test surface; not the final protagonist-facing chat.',
        'chat.empty': 'No messages yet. Say hello, or run the Commander self-test.',
        'chat.protagonist': 'Protagonist',
        'chat.commander': 'Commander',
        'chat.thinking': 'The Commander is thinking…',
        'chat.inputPlaceholder': 'Write to the Commander…',
        'chat.inputAria': 'Message to the Commander',
        'chat.send': 'Send',
        'chat.sending': 'Sending…',
        'chat.hint': 'Enter sends · Shift+Enter adds a new line.',
        'chat.tools': 'Tools',
        'chat.tokens': 'tokens',
        'debug.title': 'Raw M0 state',
      },
      zh: {
        'panel.label': 'Echelon',
        'page.title': 'Echelon',
        'page.subtitle': 'M0 接入验证：存储域、指挥官会话与一次自定义工具调用。',
        'page.badge': 'M0',
        'page.refresh': '刷新',
        'page.retry': '重试',
        'page.loading': '正在加载 M0 状态…',
        'page.loadError': '无法读取 M0 状态',
        'page.refreshError': '刷新 M0 状态失败，当前显示上一次成功获取的状态。',
        'page.footnote': 'M0 接入里程碑；任务树、盲审、复盘尚未实现。',
        'error.network': '无法连接 Echelon Host API。',
        'error.unauthorized': '未获授权。',
        'error.unknown': '发生未知错误。',
        'error.invalidBody': '请求内容无效。',
        'error.invalidMessage': '消息内容无效。',
        'error.invalidMessageId': '消息标识无效。',
        'error.messageTooLong': '消息过长。',
        'error.serviceClosed': 'M0 服务当前不可用。',
        'error.modelDefaultMissing': '尚未配置默认模型。',
        'error.commanderTurnFailed': '指挥官本轮执行失败',
        'error.emptyReply': '指挥官没有返回文本。',
        'error.invalidResponse': 'Host 返回了无效响应。',
        'error.http': 'Host 请求失败',
        'checks.title': '接入检查',
        'checks.stale': '上次状态',
        'check.api.label': 'Host API',
        'check.api.ok': '可访问',
        'check.api.fail': '不可访问',
        'check.storage.label': '存储域',
        'check.storage.ok': '已打开',
        'check.storage.boots': '启动次数',
        'check.commander.label': '指挥官会话',
        'check.commander.ok': '就绪',
        'check.fail': '未就绪',
        'check.commander.session': '会话',
        'check.commander.model': '模型',
        'check.commander.created': '新建',
        'check.commander.resumed': '恢复',
        'check.tool.label': '自定义工具',
        'check.tool.ok': '已验证',
        'check.tool.fail': '未验证',
        'check.tool.pending': '等待中',
        'selfTest.title': '最近一次 M0 自检',
        'selfTest.empty': '尚未运行自检。',
        'selfTest.running': '自检进行中…',
        'selfTest.runningButton': '自检运行中…',
        'selfTest.ok': '通过',
        'selfTest.fail': '失败',
        'selfTest.source': '来源',
        'selfTest.source.auto': '自动',
        'selfTest.source.manual': '手动',
        'selfTest.tools': '使用的工具',
        'selfTest.noTools': '无',
        'selfTest.reply': '回复',
        'selfTest.error': '错误',
        'selfTest.errorNotCalled': '未调用 echelon_ping 工具。',
        'selfTest.errorToolFailed': 'echelon_ping 工具返回了错误。',
        'selfTest.errorNoText': '指挥官没有返回助手文本。',
        'selfTest.errorNoPong': '回复中没有包含工具输出。',
        'selfTest.usage': 'Token',
        'selfTest.usageInput': '输入',
        'selfTest.usageOutput': '输出',
        'selfTest.usageTotal': '合计',
        'selfTest.run': '运行指挥官自检',
        'chat.title': '与指挥官对话',
        'chat.subtitle': 'M0 临时验证界面，不是最终面向主人公的对话界面。',
        'chat.empty': '还没有消息。可以先问好，或运行指挥官自检。',
        'chat.protagonist': '主人公',
        'chat.commander': '指挥官',
        'chat.thinking': '指挥官思考中…',
        'chat.inputPlaceholder': '给指挥官发消息…',
        'chat.inputAria': '给指挥官的消息',
        'chat.send': '发送',
        'chat.sending': '发送中…',
        'chat.hint': 'Enter 发送 · Shift+Enter 换行。',
        'chat.tools': '工具',
        'chat.tokens': 'Token',
        'debug.title': 'M0 原始状态',
      },
    };

    function fallbackT(key) {
      return LANGUAGES.en[key] ?? key;
    }

    function requestError(code, message, status = 0) {
      const error = new Error(message);
      error.name = 'EchelonRequestError';
      error.code = code;
      error.status = status;
      return error;
    }

    async function requestJson(url, options = {}) {
      let response;
      try {
        response = await fetch(url, {
          credentials: 'same-origin',
          cache: 'no-store',
          ...options,
        });
      } catch (error) {
        if (options.signal?.aborted) throw error;
        throw requestError('network', 'The Echelon Host API could not be reached.');
      }
      let body = null;
      let bodyParseError = null;
      try {
        body = await response.json();
      } catch (error) {
        bodyParseError = error;
      }
      if (!response.ok) {
        const code = body && typeof body === 'object' && body.error && typeof body.error.code === 'string'
          ? body.error.code
          : 'http-error';
        const message = body && typeof body === 'object' && body.error && typeof body.error.message === 'string'
          ? body.error.message
          : `HTTP ${response.status}`;
        throw requestError(code, message, response.status);
      }
      if (bodyParseError !== null) {
        throw requestError('invalid-response', `HTTP ${response.status} returned an invalid JSON response.`, response.status);
      }
      if (body === null || typeof body !== 'object') {
        throw requestError('invalid-response', 'The Host returned an unexpected response.', response.status);
      }
      return body;
    }

    function getJson(url, options = {}) {
      return requestJson(url, {
        ...options,
        headers: { accept: 'application/json', ...(options.headers ?? {}) },
      });
    }

    function postJson(url, body) {
      return requestJson(url, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
        },
        body: JSON.stringify(body ?? {}),
      });
    }

    function createClientMessageId() {
      const cryptoObject = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
      if (cryptoObject !== undefined && typeof cryptoObject.randomUUID === 'function') {
        return cryptoObject.randomUUID();
      }
      return `protagonist-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    }

    function errorText(error, t) {
      if (error && error.code === 'network') return t('error.network');
      if (error && (error.status === 401 || error.status === 403)) return t('error.unauthorized');
      if (error && typeof error.code === 'string') {
        switch (error.code) {
          case 'invalid-body':
            return t('error.invalidBody');
          case 'invalid-message':
            return t('error.invalidMessage');
          case 'invalid-message-id':
            return t('error.invalidMessageId');
          case 'message-too-long':
            return t('error.messageTooLong');
          case 'service-closed':
            return t('error.serviceClosed');
          case 'model-default-missing':
            return t('error.modelDefaultMissing');
          case 'empty-reply':
            return t('error.emptyReply');
          case 'invalid-response':
            return t('error.invalidResponse');
          case 'http-error':
            return typeof error.status === 'number' && error.status > 0
              ? `${t('error.http')} (HTTP ${error.status})`
              : t('error.http');
          case 'commander-turn-failed': {
            const detail = typeof error.message === 'string' ? error.message : '';
            return detail.length > 0 ? `${t('error.commanderTurnFailed')}: ${detail}` : t('error.commanderTurnFailed');
          }
          default:
            break;
        }
      }
      if (error && typeof error.message === 'string' && error.message.length > 0) return error.message;
      return t('error.unknown');
    }

    function selfTestErrorText(text, t) {
      if (typeof text !== 'string' || text.length === 0) return '';
      switch (text) {
        case 'echelon_ping was not called':
          return t('selfTest.errorNotCalled');
        case 'echelon_ping returned an error':
          return t('selfTest.errorToolFailed');
        case 'The Commander returned no assistant text':
          return t('selfTest.errorNoText');
        case 'The assistant reply did not include the tool output':
          return t('selfTest.errorNoPong');
        default:
          return text;
      }
    }

    function shortId(value) {
      if (typeof value !== 'string' || value.length === 0) return '—';
      if (value.length <= 18) return value;
      return `${value.slice(0, 8)}…${value.slice(-4)}`;
    }

    function formatModel(model) {
      if (model === null || model === undefined) return '';
      const parts = [model.provider, model.model].filter(part => typeof part === 'string' && part.length > 0);
      if (parts.length === 0) return '';
      const effort = typeof model.reasoningEffort === 'string' && model.reasoningEffort.length > 0
        ? ` (${model.reasoningEffort})`
        : '';
      return `${parts.join(' / ')}${effort}`;
    }

    function formatTime(at) {
      if (typeof at !== 'number' || !Number.isFinite(at)) return '';
      try {
        return new Date(at).toLocaleString();
      } catch {
        return '';
      }
    }

    function EchelonGlyph({ size = 18 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        fill: 'none',
        xmlns: 'http://www.w3.org/2000/svg',
        'aria-hidden': true,
      },
      h('path', {
        d: 'M7.5 18.5 18 8l10.5 10.5',
        stroke: 'currentColor',
        strokeWidth: 2.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M11 22.5 18 15.5l7 7',
        stroke: 'currentColor',
        strokeWidth: 2.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        opacity: 0.86,
      }),
      h('path', {
        d: 'M14.5 26.5 18 23l3.5 3.5',
        stroke: 'currentColor',
        strokeWidth: 2.2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        opacity: 0.7,
      }));
    }

    function RefreshGlyph({ size = 14 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        xmlns: 'http://www.w3.org/2000/svg',
        'aria-hidden': true,
      },
      h('path', {
        d: 'M20 11a8 8 0 1 0-2.3 5.7M20 4.5V11h-6.5',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }));
    }

    function PanelIcon(props) {
      return h(EchelonGlyph, { size: typeof props?.size === 'number' ? props.size : 18 });
    }

    function CheckRow({ tone, label, state, detail }) {
      return h('div', { className: 'dsh-ec-check', 'data-tone': tone },
        h('span', { className: 'dsh-ec-dot', 'data-tone': tone, 'aria-hidden': true }),
        h('div', { className: 'dsh-ec-check-main' },
          h('div', { className: 'dsh-ec-check-line' },
            h('span', { className: 'dsh-ec-check-label' }, label),
            h('span', { className: 'dsh-ec-check-state' }, state)),
          detail === null || detail === undefined
            ? null
            : h('div', { className: 'dsh-ec-check-detail' }, detail)));
    }

    function StatusChip({ tone, children }) {
      return h('span', { className: 'dsh-ec-chip', 'data-tone': tone }, children);
    }

    function InlineCode({ children, title }) {
      return h('code', { className: 'dsh-ec-code', title }, children);
    }

    function MessageRow({ message, t, pending = false }) {
      const isProtagonist = message.role === 'protagonist';
      const roleLabel = t(isProtagonist ? 'chat.protagonist' : 'chat.commander');
      const toolNames = Array.isArray(message.toolNames) ? message.toolNames : [];
      const totalTokens = message.usage && typeof message.usage.totalTokens === 'number'
        ? message.usage.totalTokens
        : undefined;
      return h('div', {
        className: 'dsh-ec-message',
        'data-role': message.role,
        'data-pending': pending ? 'true' : undefined,
      },
      h('div', { className: 'dsh-ec-message-meta' },
        h('span', { className: 'dsh-ec-message-role' }, roleLabel),
        h('span', { className: 'dsh-ec-message-time' }, formatTime(message.at))),
      h('div', { className: 'dsh-ec-bubble' }, message.text),
      !isProtagonist && toolNames.length > 0
        ? h('div', { className: 'dsh-ec-message-meta' },
          h('span', { className: 'dsh-ec-message-role' }, `${t('chat.tools')}:`),
          toolNames.map(name => h('span', { key: name, className: 'dsh-ec-tool' }, name)))
        : null,
      !isProtagonist && totalTokens !== undefined
        ? h('div', { className: 'dsh-ec-message-meta' },
          h('span', { className: 'dsh-ec-message-role' }, `${t('chat.tokens')}: ${totalTokens}`))
        : null);
    }

    function LoadingState({ t, error, onRetry, busy = false }) {
      if (error) {
        return h('div', { className: 'dsh-ec-state', role: 'alert' },
          h('div', { className: 'dsh-ec-state-title' }, t('page.loadError')),
          h('p', { className: 'dsh-ec-state-body' }, errorText(error, t)),
          h('button', {
            type: 'button',
            className: 'dsh-ec-btn dsh-ec-btn-primary',
            onClick: onRetry,
            disabled: busy,
            'aria-busy': busy ? 'true' : undefined,
          },
          busy ? h('span', { className: 'dsh-ec-spinner', 'aria-hidden': true }) : null,
          busy ? t('page.loading') : t('page.retry')));
      }
      return h('div', { className: 'dsh-ec-state', role: 'status' },
        h('span', { className: 'dsh-ec-spinner', 'aria-hidden': true }),
        h('div', { className: 'dsh-ec-state-title' }, t('page.loading')));
    }

    function EchelonPage(props) {
      const t = typeof props?.t === 'function' ? props.t : fallbackT;
      const [snapshot, setSnapshot] = useState(null);
      const [loading, setLoading] = useState(true);
      const [loadError, setLoadError] = useState(null);
      const [refreshing, setRefreshing] = useState(false);
      const [draft, setDraft] = useState('');
      const [sending, setSending] = useState(false);
      const [sendError, setSendError] = useState(null);
      const [pendingMessage, setPendingMessage] = useState(null);
      const [testing, setTesting] = useState(false);
      const [testError, setTestError] = useState(null);
      const messageListRef = useRef(null);
      const requestSeqRef = useRef(0);

      const refresh = useCallback(async (silent = false) => {
        const seq = ++requestSeqRef.current;
        if (!silent) setRefreshing(true);
        try {
          const next = await getJson(STATE_URL);
          if (seq !== requestSeqRef.current) return null;
          setSnapshot(next);
          setLoadError(null);
          return next;
        } catch (error) {
          if (seq === requestSeqRef.current) setLoadError(error);
          return null;
        } finally {
          if (!silent) setRefreshing(false);
        }
      }, []);

      useEffect(() => {
        const controller = new AbortController();
        let active = true;
        const seq = ++requestSeqRef.current;
        setLoading(true);
        getJson(STATE_URL, { signal: controller.signal })
          .then((next) => {
            if (!active || seq !== requestSeqRef.current) return;
            setSnapshot(next);
            setLoadError(null);
          })
          .catch((error) => {
            if (!active || controller.signal.aborted || seq !== requestSeqRef.current) return;
            setLoadError(error);
          })
          .finally(() => {
            if (active) setLoading(false);
          });
        return () => {
          active = false;
          controller.abort();
        };
      }, []);

      const selfTest = snapshot?.selfTest ?? null;
      const lastSelfTest = selfTest?.last ?? null;
      const selfTestInProgress = selfTest?.inProgress === true;
      const selfTestRunning = selfTestInProgress || testing;

      useEffect(() => {
        if (!selfTestInProgress) return undefined;
        const timer = setInterval(() => {
          void refresh(true);
        }, 1500);
        return () => clearInterval(timer);
      }, [selfTestInProgress, refresh]);

      const messages = Array.isArray(snapshot?.messages) ? snapshot.messages : [];

      useEffect(() => {
        const node = messageListRef.current;
        if (node !== null) node.scrollTop = node.scrollHeight;
      }, [messages.length, pendingMessage, sending]);

      const sendMessage = useCallback(async () => {
        const text = draft.trim();
        if (text.length === 0 || sending || testing) return;
        setSendError(null);
        setSending(true);
        setDraft('');
        const protagonistId = createClientMessageId();
        setPendingMessage({ id: protagonistId, role: 'protagonist', text, at: Date.now() });
        try {
          await postJson(CHAT_URL, { text, id: protagonistId });
          await refresh(true);
          setPendingMessage(null);
        } catch (error) {
          setSendError(error);
          setPendingMessage(null);
          setDraft(current => current || text);
          await refresh(true);
        } finally {
          setSending(false);
        }
      }, [draft, sending, testing, refresh]);

      const runSelfTest = useCallback(async () => {
        if (testing || sending || selfTestInProgress) return;
        setTesting(true);
        setTestError(null);
        try {
          await postJson(SELF_TEST_URL, {});
          await refresh(true);
        } catch (error) {
          setTestError(error);
        } finally {
          setTesting(false);
        }
      }, [testing, sending, selfTestInProgress, refresh]);

      const handleComposerKeyDown = useCallback((event) => {
        if (event.key !== 'Enter' || event.shiftKey) return;
        if (event.nativeEvent?.isComposing === true) return;
        event.preventDefault();
        void sendMessage();
      }, [sendMessage]);

      const onRefresh = useCallback(() => {
        void refresh();
      }, [refresh]);

      const storage = snapshot?.storage ?? null;
      const commander = snapshot?.commander ?? null;
      const maxChatChars = snapshot?.limits
        && typeof snapshot.limits.maxChatChars === 'number'
        && snapshot.limits.maxChatChars > 0
        ? snapshot.limits.maxChatChars
        : 12000;
      const toolTone = selfTestRunning ? 'pending' : lastSelfTest?.ok === true ? 'ok' : 'fail';
      const toolState = selfTestRunning
        ? t('check.tool.pending')
        : lastSelfTest?.ok === true
          ? t('check.tool.ok')
          : t('check.tool.fail');
      const apiTone = loadError === null ? 'ok' : 'fail';
      const apiState = loadError === null ? t('check.api.ok') : t('check.api.fail');
      const selfTestLiveText = selfTestRunning
        ? t('selfTest.running')
        : lastSelfTest === null
          ? t('selfTest.empty')
          : lastSelfTest.ok === true ? t('selfTest.ok') : t('selfTest.fail');

      const header = h('header', { className: 'dsh-ec-head' },
        h('div', { className: 'dsh-ec-heading' },
          h('div', { className: 'dsh-ec-brandmark' }, h(EchelonGlyph, { size: 24 })),
          h('div', { className: 'dsh-ec-heading-text' },
            h('div', { className: 'dsh-ec-title-row' },
              h('h1', { className: 'dsh-ec-title' }, t('page.title')),
              h(StatusChip, { tone: 'brand' }, t('page.badge'))),
            h('p', { className: 'dsh-ec-subtitle' }, t('page.subtitle')))),
        h('div', { className: 'dsh-ec-head-actions' },
          h('button', {
            type: 'button',
            className: 'dsh-ec-btn dsh-ec-btn-icon',
            title: t('page.refresh'),
            'aria-label': t('page.refresh'),
            disabled: loading || refreshing,
            onClick: onRefresh,
          }, h('span', { className: (loading || refreshing) ? 'dsh-ec-spin' : undefined }, h(RefreshGlyph, { size: 15 })))));

      if (loading && snapshot === null) {
        return h('div', { className: 'dsh-ec-page' },
          h('style', null, CSS),
          header,
          h('main', { className: 'dsh-ec-main' }, h(LoadingState, { t })));
      }

      if (loadError !== null && snapshot === null) {
        return h('div', { className: 'dsh-ec-page' },
          h('style', null, CSS),
          header,
          h('main', { className: 'dsh-ec-main' },
            h(LoadingState, { t, error: loadError, onRetry: onRefresh, busy: refreshing })));
      }

      const checks = h('section', { className: 'dsh-ec-card dsh-ec-card-pad' },
        h('div', { className: 'dsh-ec-card-head' },
          h('h2', { className: 'dsh-ec-card-title' }, t('checks.title')),
          loadError !== null ? h(StatusChip, { tone: 'pending' }, t('checks.stale')) : null),
        h('div', { className: 'dsh-ec-checks' },
          h(CheckRow, {
            key: 'api',
            tone: apiTone,
            label: t('check.api.label'),
            state: apiState,
            detail: h(InlineCode, null, STATE_URL),
          }),
          h(CheckRow, {
            key: 'storage',
            tone: storage?.ok === true ? 'ok' : 'fail',
            label: t('check.storage.label'),
            state: storage?.ok === true ? t('check.storage.ok') : t('check.fail'),
            detail: storage === null
              ? null
              : h('span', null,
                h(InlineCode, null, storage.domain),
                ` v${storage.version} · ${t('check.storage.boots')} ${storage.bootCount}`),
          }),
          h(CheckRow, {
            key: 'commander',
            tone: commander?.ok === true ? 'ok' : 'fail',
            label: t('check.commander.label'),
            state: commander?.ok === true ? t('check.commander.ok') : t('check.fail'),
            detail: commander?.ok === true
              ? h('span', null,
                `${t(commander.createdFrom === 'resumed' ? 'check.commander.resumed' : 'check.commander.created')} · `,
                h(InlineCode, { title: commander.sessionId }, `${t('check.commander.session')} ${shortId(commander.sessionId)}`),
                commander.model === null || commander.model === undefined
                  ? null
                  : ` · ${t('check.commander.model')} ${formatModel(commander.model)}`)
              : (commander?.error ?? null),
          }),
          h(CheckRow, {
            key: 'tool',
            tone: toolTone,
            label: t('check.tool.label'),
            state: toolState,
            detail: lastSelfTest === null
              ? null
              : h('span', null,
                `${t('selfTest.tools')}: `,
                Array.isArray(lastSelfTest.toolNames) && lastSelfTest.toolNames.length > 0
                  ? lastSelfTest.toolNames.map(name => h('span', { key: name, className: 'dsh-ec-tool' }, name))
                  : t('selfTest.noTools')),
          })));

      const selfTestCard = h('section', { className: 'dsh-ec-card dsh-ec-card-pad' },
        h('div', { className: 'dsh-ec-card-head' },
          h('h2', { className: 'dsh-ec-card-title' }, t('selfTest.title')),
          h('button', {
            type: 'button',
            className: 'dsh-ec-btn dsh-ec-btn-primary',
            disabled: testing || sending || selfTestInProgress,
            onClick: () => void runSelfTest(),
          }, selfTestRunning ? t('selfTest.runningButton') : t('selfTest.run'))),
        selfTestRunning
          ? h('div', { className: 'dsh-ec-inline-note' },
            h('span', { className: 'dsh-ec-spinner', 'aria-hidden': true }),
            h('span', null, t('selfTest.running')))
          : null,
        lastSelfTest === null
          ? (selfTestRunning ? null : h('p', { className: 'dsh-ec-muted-text' }, t('selfTest.empty')))
          : h('div', { className: 'dsh-ec-selftest' },
            h('div', { className: 'dsh-ec-card-meta' },
              h(StatusChip, {
                tone: lastSelfTest.ok === true ? 'ok' : 'fail',
              }, lastSelfTest.ok === true ? t('selfTest.ok') : t('selfTest.fail')),
              h('span', { className: 'dsh-ec-muted-text' },
                `${t('selfTest.source')}: ${t(`selfTest.source.${lastSelfTest.source}`)}`),
              h('span', { className: 'dsh-ec-muted-text' }, formatTime(lastSelfTest.at))),
            lastSelfTest.error !== null && lastSelfTest.error !== undefined
              ? h('div', { className: 'dsh-ec-notice', 'data-tone': 'error', role: 'alert' },
                h('strong', null, `${t('selfTest.error')}: `),
                selfTestErrorText(lastSelfTest.error, t))
              : null,
            lastSelfTest.reply && lastSelfTest.reply.length > 0
              ? h('div', { className: 'dsh-ec-field' },
                h('div', { className: 'dsh-ec-field-label' }, t('selfTest.reply')),
                h('div', { className: 'dsh-ec-reply' }, lastSelfTest.reply))
              : null,
            lastSelfTest.usage
              ? h('div', { className: 'dsh-ec-usage' },
                h('span', { className: 'dsh-ec-field-label' }, t('selfTest.usage')),
                h('span', null, `${t('selfTest.usageInput')} ${lastSelfTest.usage.inputTokens}`),
                h('span', null, `${t('selfTest.usageOutput')} ${lastSelfTest.usage.outputTokens}`),
                h('span', null, `${t('selfTest.usageTotal')} ${lastSelfTest.usage.totalTokens}`))
              : null),
        testError !== null
          ? h('div', { className: 'dsh-ec-notice', 'data-tone': 'error', role: 'alert' }, errorText(testError, t))
          : null);

      const realMessages = messages.map(message => h(MessageRow, {
        key: message.id,
        message,
        t,
      }));
      const messageItems = [...realMessages];
      const pendingAlreadyStored = pendingMessage !== null
        && messages.some(message => message.id === pendingMessage.id);
      if (pendingMessage !== null && !pendingAlreadyStored) {
        messageItems.push(h(MessageRow, {
          key: pendingMessage.id,
          message: pendingMessage,
          t,
          pending: true,
        }));
      }
      if (sending) {
        messageItems.push(h('div', { key: '__thinking__', className: 'dsh-ec-thinking' },
          h('span', { className: 'dsh-ec-spinner', 'aria-hidden': true }),
          h('span', null, t('chat.thinking'))));
      }
      const showEmpty = messageItems.length === 0;

      const chatCard = h('section', { className: 'dsh-ec-card dsh-ec-chat' },
        h('div', { className: 'dsh-ec-chat-head' },
          h('h2', { className: 'dsh-ec-card-title' }, t('chat.title')),
          h('p', { className: 'dsh-ec-chat-subtitle' }, t('chat.subtitle'))),
        h('div', { className: 'dsh-ec-chat-body' },
          h('div', {
            className: 'dsh-ec-messages',
            ref: messageListRef,
            'aria-live': 'polite',
          },
          showEmpty
            ? h('div', { className: 'dsh-ec-empty' }, t('chat.empty'))
            : messageItems),
          h('form', {
            className: 'dsh-ec-composer',
            onSubmit: (event) => {
              event.preventDefault();
              void sendMessage();
            },
          },
          h('textarea', {
            className: 'dsh-ec-input',
            value: draft,
            onChange: event => setDraft(event.target.value),
            onKeyDown: handleComposerKeyDown,
            placeholder: t('chat.inputPlaceholder'),
            'aria-label': t('chat.inputAria'),
            rows: 2,
            maxLength: maxChatChars,
          }),
          h('div', { className: 'dsh-ec-composer-foot' },
            h('div', { className: 'dsh-ec-composer-meta' },
              h('span', { className: 'dsh-ec-hint' }, t('chat.hint')),
              h('span', { className: 'dsh-ec-count' },
                `${draft.length.toLocaleString()} / ${maxChatChars.toLocaleString()}`)),
            h('button', {
              type: 'submit',
              className: 'dsh-ec-btn dsh-ec-btn-primary',
              disabled: sending || testing || draft.trim().length === 0,
            }, sending ? t('chat.sending') : t('chat.send')))),
          sendError !== null
            ? h('div', { className: 'dsh-ec-notice', 'data-tone': 'error', role: 'alert' }, errorText(sendError, t))
            : null));

      return h('div', { className: 'dsh-ec-page' },
        h('style', null, CSS),
        h('div', {
          className: 'dsh-ec-sr-only',
          role: 'status',
          'aria-live': 'polite',
        }, selfTestLiveText),
        header,
        h('main', { className: 'dsh-ec-main' },
          loadError !== null && snapshot !== null
            ? h('div', { className: 'dsh-ec-banner', role: 'alert' },
              h('span', null, t('page.refreshError')),
              h('strong', null, errorText(loadError, t)))
            : null,
          h('div', { className: 'dsh-ec-grid' },
            h('div', { className: 'dsh-ec-side' }, checks, selfTestCard),
            chatCard),
          h('details', { className: 'dsh-ec-debug' },
            h('summary', { className: 'dsh-ec-debug-summary' }, t('debug.title')),
            h('pre', { className: 'dsh-ec-debug-pre' }, JSON.stringify(snapshot, null, 2))),
          h('p', { className: 'dsh-ec-footnote' }, t('page.footnote'))));
    }

    const CSS = `
      .dsh-ec-page {
        --ec-bg: var(--dsw-alias-bg-base);
        --ec-panel: var(--dsw-alias-bg-layer-1);
        --ec-raised: var(--dsw-alias-bg-layer-2);
        --ec-border: var(--dsw-alias-border-l1);
        --ec-border-strong: var(--dsw-alias-border-l2);
        --ec-text: var(--dsw-alias-label-primary);
        --ec-muted: var(--dsw-alias-label-secondary);
        --ec-brand: var(--dsw-alias-brand-primary);
        --ec-success: var(--dsw-alias-state-success-primary);
        --ec-warn: var(--dsw-alias-state-warn-primary);
        --ec-error: var(--dsw-alias-state-error-primary);
        --ec-hover: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        min-height: 0;
        min-width: 0;
        flex: 1 1 auto;
        align-self: stretch;
        container-type: inline-size;
        color: var(--ec-text);
        background: var(--ec-bg);
        font-family: inherit;
        font-size: 13px;
        line-height: 19px;
      }
      .dsh-ec-page, .dsh-ec-page * { box-sizing: border-box; }
      .dsh-ec-sr-only {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
      }
      .dsh-ec-page button { font: inherit; color: inherit; }
      .dsh-ec-page button:focus-visible,
      .dsh-ec-page textarea:focus-visible,
      .dsh-ec-page summary:focus-visible { outline: 2px solid var(--ec-brand); outline-offset: 2px; }
      .dsh-ec-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px 20px;
        flex-wrap: wrap;
        flex: none;
        min-width: 0;
        padding: 20px clamp(16px, 2.4vw, 28px) 14px;
        border-bottom: 1px solid var(--ec-border);
      }
      html[data-platform="darwin"] .dsh-ec-head { padding-top: calc(20px + var(--dsh-frame-top-clearance, 0px)); }
      .dsh-ec-heading { display: flex; align-items: center; gap: 11px; min-width: 0; flex: 1 1 320px; }
      .dsh-ec-brandmark {
        width: 38px; height: 38px; flex: none; display: grid; place-items: center;
        border-radius: 11px; color: var(--ec-brand);
        background: color-mix(in srgb, var(--ec-brand) 13%, transparent);
        border: 1px solid color-mix(in srgb, var(--ec-brand) 22%, transparent);
      }
      .dsh-ec-heading-text { min-width: 0; }
      .dsh-ec-title-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
      .dsh-ec-title { margin: 0; font-size: 18px; line-height: 24px; font-weight: 600; letter-spacing: -0.01em; }
      .dsh-ec-subtitle { margin: 2px 0 0; font-size: 12px; line-height: 17px; color: var(--ec-muted); }
      .dsh-ec-head-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-left: auto; }
      .dsh-ec-main { flex: 1 1 auto; min-height: 0; min-width: 0; overflow-y: auto; padding: 18px clamp(14px, 2.2vw, 26px) 28px; }
      .dsh-ec-grid {
        display: grid;
        grid-template-columns: minmax(260px, 350px) minmax(0, 1fr);
        align-items: start;
        gap: 16px;
        width: 100%;
        max-width: 1240px;
        margin: 0 auto;
      }
      .dsh-ec-side { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
      .dsh-ec-card {
        min-width: 0;
        border: 1px solid var(--ec-border);
        border-radius: 14px;
        background: var(--ec-panel);
      }
      .dsh-ec-card-pad { padding: 16px; }
      .dsh-ec-card-title { margin: 0; font-size: 13px; line-height: 19px; font-weight: 600; color: var(--ec-text); }
      .dsh-ec-card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
      .dsh-ec-card-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 12px 0 10px; }
      .dsh-ec-chip {
        display: inline-flex; align-items: center; height: 20px; padding: 0 8px;
        border: 1px solid var(--ec-border-strong); border-radius: 999px;
        color: var(--ec-muted); background: transparent;
        font-size: 11px; line-height: 16px; font-weight: 600; white-space: nowrap;
      }
      .dsh-ec-chip[data-tone="ok"] {
        color: var(--ec-success);
        border-color: color-mix(in srgb, var(--ec-success) 40%, var(--ec-border));
        background: color-mix(in srgb, var(--ec-success) 10%, transparent);
      }
      .dsh-ec-chip[data-tone="fail"], .dsh-ec-chip[data-tone="error"] {
        color: var(--ec-error);
        border-color: color-mix(in srgb, var(--ec-error) 40%, var(--ec-border));
        background: color-mix(in srgb, var(--ec-error) 10%, transparent);
      }
      .dsh-ec-chip[data-tone="pending"] {
        color: var(--ec-warn);
        border-color: color-mix(in srgb, var(--ec-warn) 40%, var(--ec-border));
        background: color-mix(in srgb, var(--ec-warn) 10%, transparent);
      }
      .dsh-ec-chip[data-tone="brand"] {
        color: var(--ec-brand);
        border-color: color-mix(in srgb, var(--ec-brand) 40%, var(--ec-border));
        background: color-mix(in srgb, var(--ec-brand) 10%, transparent);
      }
      .dsh-ec-checks { display: flex; flex-direction: column; margin-top: 10px; }
      .dsh-ec-check { display: flex; align-items: flex-start; gap: 9px; padding: 10px 0; border-top: 1px solid var(--ec-border); min-width: 0; }
      .dsh-ec-check:first-child { border-top: 0; padding-top: 0; }
      .dsh-ec-check:last-child { padding-bottom: 0; }
      .dsh-ec-dot { width: 8px; height: 8px; flex: none; margin-top: 5px; border-radius: 50%; background: var(--ec-muted); }
      .dsh-ec-dot[data-tone="ok"] { background: var(--ec-success); }
      .dsh-ec-dot[data-tone="fail"] { background: var(--ec-error); }
      .dsh-ec-dot[data-tone="pending"] { background: var(--ec-warn); }
      .dsh-ec-check-main { min-width: 0; flex: 1 1 auto; }
      .dsh-ec-check-line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; }
      .dsh-ec-check-label { font-weight: 600; color: var(--ec-text); }
      .dsh-ec-check-state { color: var(--ec-muted); font-size: 12px; white-space: nowrap; }
      .dsh-ec-check[data-tone="ok"] .dsh-ec-check-state { color: var(--ec-success); }
      .dsh-ec-check[data-tone="fail"] .dsh-ec-check-state { color: var(--ec-error); }
      .dsh-ec-check[data-tone="pending"] .dsh-ec-check-state { color: var(--ec-warn); }
      .dsh-ec-check-detail { margin-top: 3px; color: var(--ec-muted); font-size: 11.5px; line-height: 17px; overflow-wrap: anywhere; }
      .dsh-ec-warn[data-tone="warn"] { color: var(--ec-warn); }
      .dsh-ec-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        flex: none; height: 32px; padding: 0 10px;
        border: 1px solid var(--ec-border); border-radius: 9px;
        background: var(--ec-raised); color: var(--ec-text);
        font-size: 12.5px; line-height: 18px; font-weight: 500; white-space: nowrap; cursor: pointer;
      }
      .dsh-ec-btn:hover:not(:disabled) { background: var(--ec-hover); border-color: var(--ec-border-strong); }
      .dsh-ec-btn:disabled { opacity: 0.48; cursor: default; }
      .dsh-ec-btn-icon { width: 28px; height: 28px; padding: 0; color: var(--ec-muted); }
      .dsh-ec-btn .dsh-ec-spinner { width: 12px; height: 12px; }
      .dsh-ec-btn-primary {
        color: var(--ec-brand);
        border-color: color-mix(in srgb, var(--ec-brand) 48%, var(--ec-border));
        background: color-mix(in srgb, var(--ec-brand) 12%, transparent);
      }
      .dsh-ec-btn-primary:hover:not(:disabled) {
        background: color-mix(in srgb, var(--ec-brand) 18%, transparent);
        border-color: var(--ec-brand);
      }
      .dsh-ec-spin { display: inline-grid; place-items: center; animation: dsh-ec-rotate 0.9s linear infinite; }
      .dsh-ec-spinner {
        display: inline-block; width: 14px; height: 14px; flex: none;
        border: 2px solid color-mix(in srgb, var(--ec-brand) 30%, transparent);
        border-top-color: var(--ec-brand); border-radius: 50%;
        animation: dsh-ec-rotate 0.9s linear infinite;
      }
      .dsh-ec-inline-note {
        display: flex; align-items: center; gap: 7px; margin-top: 10px;
        color: var(--ec-muted); font-size: 12px; line-height: 17px;
      }
      .dsh-ec-muted-text { margin: 0; color: var(--ec-muted); font-size: 12px; line-height: 18px; }
      .dsh-ec-selftest { margin-top: 10px; display: flex; flex-direction: column; gap: 9px; min-width: 0; }
      .dsh-ec-field { min-width: 0; }
      .dsh-ec-field-label { margin: 0 0 4px; color: var(--ec-muted); font-size: 11px; line-height: 16px; font-weight: 600; }
      .dsh-ec-reply {
        padding: 8px 10px; border: 1px solid var(--ec-border); border-radius: 9px;
        background: var(--ec-raised); color: var(--ec-text);
        white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12px; line-height: 18px;
      }
      .dsh-ec-usage { display: flex; flex-wrap: wrap; gap: 4px 10px; color: var(--ec-muted); font-size: 11.5px; line-height: 17px; }
      .dsh-ec-usage .dsh-ec-field-label { margin: 0; }
      .dsh-ec-tool {
        display: inline-flex; align-items: center; margin-right: 5px; padding: 0 6px;
        border: 1px solid var(--ec-border); border-radius: 5px;
        background: var(--ec-raised); color: var(--ec-text);
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; line-height: 17px;
      }
      .dsh-ec-code {
        padding: 0 4px; border-radius: 4px; background: var(--ec-raised); color: var(--ec-text);
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px;
      }
      .dsh-ec-notice {
        padding: 8px 10px; border: 1px solid var(--ec-border); border-radius: 9px;
        background: var(--ec-raised); color: var(--ec-text); font-size: 11.5px; line-height: 17px;
        overflow-wrap: anywhere;
      }
      .dsh-ec-notice[data-tone="error"] {
        color: var(--ec-error);
        border-color: color-mix(in srgb, var(--ec-error) 32%, var(--ec-border));
        background: color-mix(in srgb, var(--ec-error) 7%, transparent);
      }
      .dsh-ec-banner {
        display: flex; flex-wrap: wrap; gap: 4px 8px; max-width: 1240px; margin: 0 auto 12px;
        padding: 8px 12px; border-radius: 9px;
        color: var(--ec-error);
        border: 1px solid color-mix(in srgb, var(--ec-error) 32%, var(--ec-border));
        background: color-mix(in srgb, var(--ec-error) 7%, transparent);
        font-size: 12px; line-height: 18px;
      }
      .dsh-ec-chat { display: flex; flex-direction: column; min-width: 0; overflow: hidden; }
      .dsh-ec-chat-head { padding: 16px 16px 12px; border-bottom: 1px solid var(--ec-border); }
      .dsh-ec-chat-subtitle { margin: 3px 0 0; color: var(--ec-muted); font-size: 11.5px; line-height: 17px; }
      .dsh-ec-chat-body { display: flex; flex-direction: column; gap: 12px; padding: 14px 16px 16px; min-width: 0; }
      .dsh-ec-messages {
        display: flex; flex-direction: column; align-items: stretch; gap: 10px;
        min-height: 180px; max-height: min(52vh, 620px); overflow-y: auto;
        padding: 2px 2px 2px 0; scrollbar-width: thin;
      }
      .dsh-ec-empty { margin: auto; padding: 28px 16px; text-align: center; color: var(--ec-muted); font-size: 12px; line-height: 19px; }
      .dsh-ec-message { display: flex; flex-direction: column; gap: 3px; max-width: 92%; min-width: 0; }
      .dsh-ec-message[data-role="protagonist"] { align-self: flex-end; align-items: flex-end; }
      .dsh-ec-message[data-role="commander"] { align-self: flex-start; align-items: flex-start; }
      .dsh-ec-message[data-pending="true"] .dsh-ec-bubble { opacity: 0.62; }
      .dsh-ec-message-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; color: var(--ec-muted); font-size: 10.5px; line-height: 15px; }
      .dsh-ec-message-role { font-weight: 600; color: var(--ec-muted); }
      .dsh-ec-bubble {
        max-width: 100%; padding: 8px 11px; border: 1px solid var(--ec-border); border-radius: 12px;
        background: var(--ec-raised); color: var(--ec-text);
        white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12.5px; line-height: 19px;
      }
      .dsh-ec-message[data-role="protagonist"] .dsh-ec-bubble {
        border-color: color-mix(in srgb, var(--ec-brand) 28%, var(--ec-border));
        background: color-mix(in srgb, var(--ec-brand) 11%, var(--ec-raised));
      }
      .dsh-ec-thinking { display: flex; align-items: center; gap: 7px; align-self: flex-start; color: var(--ec-muted); font-size: 12px; line-height: 17px; padding: 2px 2px 0; }
      .dsh-ec-composer { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
      .dsh-ec-input {
        width: 100%; min-height: 54px; max-height: 160px; resize: vertical;
        padding: 9px 11px; border: 1px solid var(--ec-border); border-radius: 10px;
        background: var(--ec-raised); color: var(--ec-text);
        font: inherit; font-size: 12.5px; line-height: 19px;
      }
      .dsh-ec-input::placeholder { color: var(--ec-muted); opacity: 0.8; }
      .dsh-ec-composer-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
      .dsh-ec-composer-meta { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .dsh-ec-hint { color: var(--ec-muted); font-size: 11px; line-height: 16px; }
      .dsh-ec-count { color: var(--ec-muted); font-size: 11px; line-height: 16px; font-variant-numeric: tabular-nums; }
      .dsh-ec-state {
        flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 10px; padding: 36px 24px; text-align: center; color: var(--ec-text);
      }
      .dsh-ec-state-title { margin: 2px 0 0; font-size: 15px; font-weight: 600; line-height: 22px; }
      .dsh-ec-state-body { margin: 0; max-width: 440px; color: var(--ec-muted); font-size: 12.5px; line-height: 19px; overflow-wrap: anywhere; }
      .dsh-ec-debug { width: 100%; max-width: 1240px; margin: 16px auto 0; }
      .dsh-ec-debug-summary { cursor: pointer; color: var(--ec-muted); font-size: 11.5px; line-height: 17px; }
      .dsh-ec-debug-pre {
        margin: 8px 0 0; padding: 12px; max-height: 360px; overflow: auto;
        border: 1px solid var(--ec-border); border-radius: 9px;
        background: var(--ec-panel); color: var(--ec-muted);
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; line-height: 16px;
        white-space: pre-wrap; overflow-wrap: anywhere;
      }
      .dsh-ec-footnote { max-width: 1240px; margin: 14px auto 0; color: var(--ec-muted); font-size: 11px; line-height: 16px; }
      @container (max-width: 880px) {
        .dsh-ec-grid { grid-template-columns: minmax(0, 1fr); }
        .dsh-ec-messages { max-height: 44vh; }
      }
      @media (prefers-reduced-motion: reduce) {
        .dsh-ec-spin, .dsh-ec-spinner { animation: none; }
      }
      @keyframes dsh-ec-rotate { to { transform: rotate(360deg); } }
    `;

    function apply(ctx) {
      ctx.effect(
        () => ctx.locale.register(NS, { en: LANGUAGES.en, zh: LANGUAGES.zh }),
        'echelon: dictionaries');
      const t = ctx.locale.bind(NS);
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 32,
        label: () => t('panel.label'),
        locale: NS,
      }, PanelIcon));
      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, EchelonPage));
    }

    return {
      inject: ['slots', 'locale'],
      apply,
    };
  },
});

// ============================================================================
// yuzuki-Memory LLM client.
// Keeps model/API transport logic outside of the UI layer.
// ============================================================================
(function () {
    'use strict';

    const YuzukiMemory = window.YuzukiMemory = window.YuzukiMemory || {};
    const SETTINGS_CACHE_TTL = 30000;
    const AGENT_EMPTY_RESPONSE_MAX_RETRIES = 2;
    const AGENT_EMPTY_RESPONSE_RETRY_BASE_MS = 1000;
    const AGENT_TRANSPORT_ERROR_MAX_RETRIES = 2;
    const AGENT_TRANSPORT_ERROR_RETRY_BASE_MS = 750;
    const OPENCODE_GO_PROVIDER = 'opencode_go';
    const OPENCODE_GO_BASE_URL = 'https://opencode.ai/zen/go/v1';
    const OPENCODE_SESSION_SALT_STORAGE_KEY = 'yzm_memory_opencode_session_salt';
    const TAVERN_OPENROUTER_WEBSITE_MODEL = 'OR_Website';
    const TAVERN_MODEL_BINDINGS = Object.freeze({
        openai: { setting: 'openai_model', elementIds: ['model_openai_select', 'model_openai'] },
        claude: { setting: 'claude_model', elementIds: ['model_claude_select', 'model_claude'] },
        makersuite: { setting: 'google_model', elementIds: ['model_google_select'] },
        vertexai: { setting: 'vertexai_model', elementIds: ['model_vertexai_select'] },
        openrouter: { setting: 'openrouter_model', elementIds: ['model_openrouter_select', 'model_openrouter'] },
        ai21: { setting: 'ai21_model', elementIds: ['model_ai21_select'] },
        mistralai: { setting: 'mistralai_model', elementIds: ['model_mistralai_select'] },
        custom: { setting: 'custom_model', elementIds: ['custom_model_id', 'custom_model', 'model_custom_select'] },
        cohere: { setting: 'cohere_model', elementIds: ['model_cohere_select'] },
        perplexity: { setting: 'perplexity_model', elementIds: ['model_perplexity_select'] },
        groq: { setting: 'groq_model', elementIds: ['model_groq_select'] },
        siliconflow: { setting: 'siliconflow_model', elementIds: ['model_siliconflow_select'] },
        minimax: { setting: 'minimax_model', elementIds: ['model_minimax_select'] },
        electronhub: { setting: 'electronhub_model', elementIds: ['model_electronhub_select'] },
        chutes: { setting: 'chutes_model', elementIds: ['model_chutes_select'] },
        nanogpt: { setting: 'nanogpt_model', elementIds: ['model_nanogpt_select'] },
        deepseek: { setting: 'deepseek_model', elementIds: ['model_deepseek_select'] },
        aimlapi: { setting: 'aimlapi_model', elementIds: ['model_aimlapi_select'] },
        xai: { setting: 'xai_model', elementIds: ['model_xai_select'] },
        pollinations: { setting: 'pollinations_model', elementIds: ['model_pollinations_select'] },
        cometapi: { setting: 'cometapi_model', elementIds: ['model_cometapi_select'] },
        moonshot: { setting: 'moonshot_model', elementIds: ['model_moonshot_select'] },
        fireworks: { setting: 'fireworks_model', elementIds: ['model_fireworks_select'] },
        azure_openai: { setting: 'azure_openai_model', elementIds: ['azure_openai_model'] },
        zai: { setting: 'zai_model', elementIds: ['model_zai_select'] },
        workers_ai: { setting: 'workers_ai_model', elementIds: ['model_workers_ai_select'] },
    });
    const TAVERN_PROXY_SUPPORTED_SOURCES = new Set([
        'claude',
        'openai',
        'mistralai',
        'makersuite',
        'vertexai',
        'deepseek',
        'xai',
        'zai',
        'moonshot',
    ]);
    const FORBIDDEN_CUSTOM_HEADERS = new Set([
        'connection',
        'content-length',
        'cookie',
        'host',
        'proxy-authenticate',
        'proxy-authorization',
        'set-cookie',
        'transfer-encoding',
    ]);
    const PROVIDERS = {
        proxy_only: {
            label: '自定义（兼容 OpenAI）',
            placeholderUrl: '例如: http://127.0.0.1:8889/v1',
            placeholderModel: '例如: gemini-2.5-pro',
            defaultMaxTokens: 50000,
        },
        [OPENCODE_GO_PROVIDER]: {
            label: 'OpenCode Go',
            placeholderUrl: OPENCODE_GO_BASE_URL,
            placeholderModel: '例如: deepseek-v4-flash',
            defaultUrl: OPENCODE_GO_BASE_URL,
            defaultMaxTokens: 50000,
        },
        openai: {
            label: 'OpenAI',
            placeholderUrl: '例如: https://api.openai.com/v1',
            placeholderModel: '例如: gpt-4o',
            defaultMaxTokens: 50000,
        },
        gemini: {
            label: 'Google Gemini',
            placeholderUrl: '例如: https://generativelanguage.googleapis.com/v1beta',
            placeholderModel: '例如: gemini-1.5-flash',
            defaultMaxTokens: 50000,
        },
        claude: {
            label: 'Claude',
            placeholderUrl: '例如: https://api.anthropic.com/v1/messages',
            placeholderModel: '例如: claude-3-5-sonnet-20241022',
            defaultMaxTokens: 50000,
        },
        deepseek: {
            label: 'DeepSeek',
            placeholderUrl: '例如: https://api.deepseek.com/v1',
            placeholderModel: '例如: deepseek-chat',
            defaultMaxTokens: 8192,
        },
        siliconflow: {
            label: 'SiliconFlow',
            placeholderUrl: '例如: https://api.siliconflow.cn/v1',
            placeholderModel: '例如: deepseek-ai/DeepSeek-V3',
            defaultMaxTokens: 8192,
        },
        local: {
            label: '本地反代（内网）',
            placeholderUrl: '例如: http://127.0.0.1:7860/v1',
            placeholderModel: '例如: gpt-3.5-turbo',
            defaultMaxTokens: 50000,
        },
        compatible: {
            label: '兼容中转/代理',
            placeholderUrl: '例如: https://api.xxx.com/v1',
            placeholderModel: '例如: gpt-4o, deepseek-chat',
            defaultMaxTokens: 50000,
        },
    };
    const GEMINI_SAFETY_SETTINGS = [
        { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
        { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
        { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
        { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
        { category: 'HARM_CATEGORY_CIVIC_INTEGRITY', threshold: 'BLOCK_NONE' },
    ];
    let cachedCsrfToken = '';
    let csrfTokenCacheTime = 0;
    let cachedTavernSettings = null;
    let tavernSettingsCacheTime = 0;
    let cachedOpenCodeSessionSalt = '';

    function formatError(error, fallback = '未知错误') {
        if (error === undefined || error === null) return fallback;
        if (typeof error === 'string') return error || fallback;
        const message = String(error.message || '').trim();
        const status = error.status || error.statusCode || '';
        const statusText = String(error.statusText || '').trim();
        return [message, status || statusText ? `status=${status || '?'}${statusText ? ` ${statusText}` : ''}` : '']
            .filter(Boolean)
            .join(' | ') || fallback;
    }

    function createUpstreamError(status, body = '', statusText = '') {
        const text = String(body || '').trim();
        const head = [`HTTP ${status || '?'}`, statusText].filter(Boolean).join(' ');
        return [head, text].filter(Boolean).join('\n');
    }

    function formatAttemptDiagnostics(attempts = []) {
        return attempts
            .map(({ label, result, fallback }) => {
                const detail = String(result?.diagnostics || result?.error || fallback || '请求失败').trim();
                return detail ? `[${label}]\n${detail}` : '';
            })
            .filter(Boolean)
            .join('\n\n');
    }

    function finalizeFailedAttempt(finalResult, attempts = [], overrides = {}) {
        const fallback = String(overrides.fallback || '请求失败');
        const result = finalResult && typeof finalResult === 'object'
            ? finalResult
            : { success: false, error: fallback };
        const diagnostics = formatAttemptDiagnostics(attempts);
        return {
            ...result,
            ...overrides,
            success: false,
            error: String(result.error || fallback),
            ...(diagnostics ? { diagnostics } : {}),
        };
    }

    function stripThinking(text = '') {
        return String(text || '')
            .replace(/<(think|thinking|reasoning)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
            .replace(/^[\s\S]*?<\/(?:think|thinking|reasoning)\s*>/i, '').trim();
    }

    function requestReasoning(settings = {}) {
        return (getLiveTavernChatCompletionSettings()?.show_thoughts
            ?? settings.oai_settings?.show_thoughts ?? settings.show_thoughts) === true;
    }

    function appendTokenTruncationMarker(text = '', source = 'API') {
        const base = String(text || '');
        if (!base || base.includes('finish_reason=length') || base.includes('达到最大 Token 限制')) return base;
        return `${base}\n\n[上游返回 finish_reason=length，已输出已接收内容；来源=${source}]`;
    }

    function isTokenLimitFinishReason(value = '') {
        return ['LENGTH', 'MAX_TOKENS', 'MAX_TOKEN'].includes(String(value || '').trim().toUpperCase());
    }

    async function getCsrfToken(forceRefresh = false) {
        if (!forceRefresh && typeof window.getRequestHeaders === 'function') {
            const headers = window.getRequestHeaders() || {};
            if (headers['X-CSRF-Token']) return headers['X-CSRF-Token'];
            if (headers['x-csrf-token']) return headers['x-csrf-token'];
        }

        const now = Date.now();
        if (!forceRefresh && cachedCsrfToken && now - csrfTokenCacheTime < 60000) return cachedCsrfToken;
        const response = await fetch(`/csrf-token?_=${now}`, { credentials: 'include', cache: 'no-store' });
        const data = await response.json();
        cachedCsrfToken = String(data?.token || '');
        csrfTokenCacheTime = now;
        return cachedCsrfToken;
    }

    async function getJsonHeaders(options = {}) {
        const forceRefresh = options.forceRefresh === true;
        const headers = {};
        if (!forceRefresh && typeof window.getRequestHeaders === 'function') {
            Object.assign(headers, window.getRequestHeaders() || {});
        }
        headers['Content-Type'] = headers['Content-Type'] || headers['content-type'] || 'application/json';
        headers['X-Yuzuki-Memory-Internal-API'] = '1';
        if (!headers['X-CSRF-Token'] && !headers['x-csrf-token']) {
            const csrfToken = await getCsrfToken(forceRefresh);
            if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        }
        return headers;
    }

    function isUnauthorized(status, body = '') {
        return status === 401 || (status === 400 && /unauthori[sz]ed|csrf|forbidden|invalid token/i.test(String(body || '')));
    }

    async function getTavernSettings(options = {}) {
        const now = Date.now();
        if (!options.forceRefresh && cachedTavernSettings && now - tavernSettingsCacheTime < SETTINGS_CACHE_TTL) {
            return cachedTavernSettings;
        }

        const response = await fetch('/api/settings/get', {
            method: 'POST',
            headers: await getJsonHeaders(options),
            credentials: 'include',
            body: JSON.stringify({}),
        });
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(createUpstreamError(response.status, text, response.statusText));
        }

        const data = await response.json();
        const settings = typeof data?.settings === 'string'
            ? JSON.parse(data.settings || '{}')
            : (data?.settings || data || {});
        cachedTavernSettings = settings;
        tavernSettingsCacheTime = now;
        return settings;
    }

    function numberFromCandidates(candidates, fallback) {
        for (const value of candidates) {
            const parsed = Number.parseFloat(value);
            if (Number.isFinite(parsed)) return parsed;
        }
        return fallback;
    }

    function intFromCandidates(candidates, fallback) {
        for (const value of candidates) {
            const parsed = Number.parseInt(value, 10);
            if (Number.isFinite(parsed) && parsed > 0) return parsed;
        }
        return fallback;
    }

    function optionalNumberFromCandidates(candidates) {
        for (const value of candidates) {
            const parsed = Number.parseFloat(value);
            if (Number.isFinite(parsed)) return parsed;
        }
        return undefined;
    }

    function processApiUrl(url, provider, forModelFetch = false) {
        if (!url) return '';
        let cleaned = String(url || '').trim().replace(/\/+$/, '');
        if (!cleaned) return '';

        if (provider === 'proxy_only' && !isOfficialOpenCodeGoUrl(cleaned)) {
            return cleaned;
        }

        cleaned = cleaned.replace(/0\.0\.0\.0/g, '127.0.0.1');
        if (isOfficialOpenCodeGoUrl(cleaned)) {
            try {
                const openCodeUrl = new URL(cleaned);
                if (openCodeUrl.pathname.replace(/\/+$/, '').toLowerCase() === '/zen/go') {
                    openCodeUrl.pathname = `${openCodeUrl.pathname.replace(/\/+$/, '')}/v1`;
                    cleaned = openCodeUrl.href.replace(/\/+$/, '');
                }
            } catch (_error) {}
        }

        if (provider !== 'gemini' && provider !== 'claude' && provider !== 'local') {
            const parts = cleaned.split('/');
            const isRootDomain = parts.length <= 3;
            if (!cleaned.includes('/v1') && !cleaned.includes('/chat') && !cleaned.includes('/models') && isRootDomain) {
                cleaned += '/v1';
            }
        }

        if (forModelFetch && cleaned.endsWith('/chat/completions')) {
            cleaned = cleaned.replace(/\/chat\/completions\/?$/, '');
        }
        return cleaned;
    }

    function createAuthHeader(apiKey = '') {
        const key = String(apiKey || '').trim();
        if (!key) return '';
        return key.startsWith('Bearer ') ? key : `Bearer ${key}`;
    }

    function findHeaderKey(headers, targetName) {
        const normalizedTarget = String(targetName || '').trim().toLowerCase();
        return Object.keys(headers || {}).find((key) => key.toLowerCase() === normalizedTarget) || '';
    }

    function setHeader(headers, name, value, overwrite = true) {
        const existingKey = findHeaderKey(headers, name);
        if (existingKey && !overwrite) return;
        headers[existingKey || name] = String(value);
    }

    function parseCustomHeaders(rawHeaders = '') {
        if (rawHeaders === undefined || rawHeaders === null || rawHeaders === '') return {};
        let parsed = rawHeaders;
        if (typeof rawHeaders === 'string') {
            const source = rawHeaders.trim();
            if (!source) return {};
            try {
                parsed = JSON.parse(source);
            } catch (error) {
                throw new Error(`自定义请求头 JSON 格式错误：${error.message || '无法解析'}`);
            }
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('自定义请求头必须是 JSON 对象。');
        }

        const entries = Object.entries(parsed);
        if (entries.length > 50) throw new Error('自定义请求头最多允许 50 项。');
        const headers = {};
        entries.forEach(([rawName, rawValue]) => {
            const name = String(rawName || '').trim();
            const normalizedName = name.toLowerCase();
            if (!name || !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
                throw new Error(`请求头名称无效：${name || '（空）'}`);
            }
            if (FORBIDDEN_CUSTOM_HEADERS.has(normalizedName)) {
                throw new Error(`不允许自定义请求头：${name}`);
            }
            if (typeof rawValue !== 'string') {
                throw new Error(`请求头 ${name} 的值必须是字符串。`);
            }
            if (/\r|\n/.test(rawValue)) {
                throw new Error(`请求头 ${name} 的值不能包含换行符。`);
            }
            if (rawValue.length > 4096) {
                throw new Error(`请求头 ${name} 的值过长。`);
            }
            setHeader(headers, name, rawValue);
        });
        return headers;
    }

    function validateCustomHeaders(rawHeaders = '') {
        try {
            const headers = parseCustomHeaders(rawHeaders);
            return {
                success: true,
                headers,
                normalized: Object.keys(headers).length ? JSON.stringify(headers, null, 2) : '',
            };
        } catch (error) {
            return { success: false, headers: {}, normalized: '', error: formatError(error, '自定义请求头无效') };
        }
    }

    function validateExtraBody(rawBody = '') {
        try {
            const source = typeof rawBody === 'string' ? rawBody.trim() : JSON.stringify(rawBody ?? {});
            if (source.length > 16384) throw new Error('额外请求参数最多允许 16 KB。');
            const body = source ? JSON.parse(source, (key, value) => {
                if (['__proto__', 'constructor', 'prototype'].includes(key)) {
                    throw new Error('额外请求参数包含禁止使用的属性。');
                }
                return value;
            }) : {};
            if (!body || typeof body !== 'object' || Array.isArray(body)) {
                throw new Error('额外请求参数必须是 JSON 对象。');
            }
            const reserved = ['model', 'messages', 'stream', 'stream_options', 'tools', 'tool_choice', 'function_call', 'functions'];
            if (reserved.some((key) => Object.prototype.hasOwnProperty.call(body, key))) {
                throw new Error('请勿在额外请求参数中覆盖模型、消息、流式模式或工具配置。');
            }
            return {
                success: true,
                body,
                normalized: Object.keys(body).length ? JSON.stringify(body, null, 2) : '',
            };
        } catch (error) {
            return {
                success: false,
                body: {},
                normalized: '',
                error: error instanceof SyntaxError
                    ? '额外请求参数 JSON 格式无效。'
                    : formatError(error, '额外请求参数无效'),
            };
        }
    }

    function isOfficialOpenCodeGoUrl(apiUrl = '') {
        try {
            const url = new URL(String(apiUrl || '').trim());
            const path = url.pathname.replace(/\/+$/, '').toLowerCase();
            return url.protocol === 'https:'
                && url.hostname.toLowerCase() === 'opencode.ai'
                && (path === '/zen/go' || path.startsWith('/zen/go/'));
        } catch (_error) {
            return false;
        }
    }

    function isUnsupportedOpenCodeEndpoint(apiUrl = '') {
        if (!isOfficialOpenCodeGoUrl(apiUrl)) return false;
        try {
            return /\/(?:responses|messages)\/?$/i.test(new URL(apiUrl).pathname);
        } catch (_error) {
            return false;
        }
    }

    function isSupportedOpenCodeGoBaseUrl(apiUrl = '') {
        if (!isOfficialOpenCodeGoUrl(apiUrl)) return false;
        try {
            const path = new URL(apiUrl).pathname.replace(/\/+$/, '').toLowerCase();
            return path === '/zen/go/v1' || path === '/zen/go/v1/chat/completions';
        } catch (_error) {
            return false;
        }
    }

    function createRandomHex(byteLength = 16) {
        const bytes = new Uint8Array(byteLength);
        const cryptoApi = window.crypto || globalThis.crypto;
        if (typeof cryptoApi?.getRandomValues === 'function') {
            cryptoApi.getRandomValues(bytes);
        } else {
            for (let index = 0; index < bytes.length; index += 1) {
                bytes[index] = Math.floor(Math.random() * 256);
            }
        }
        return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
    }

    function getOpenCodeSessionSalt() {
        if (cachedOpenCodeSessionSalt) return cachedOpenCodeSessionSalt;
        try {
            const stored = String(localStorage.getItem(OPENCODE_SESSION_SALT_STORAGE_KEY) || '').trim();
            if (/^[a-f0-9]{32,128}$/i.test(stored)) {
                cachedOpenCodeSessionSalt = stored.toLowerCase();
                return cachedOpenCodeSessionSalt;
            }
        } catch (_error) {}

        cachedOpenCodeSessionSalt = createRandomHex(24);
        try {
            localStorage.setItem(OPENCODE_SESSION_SALT_STORAGE_KEY, cachedOpenCodeSessionSalt);
        } catch (_error) {}
        return cachedOpenCodeSessionSalt;
    }

    function hashOpaqueSession(value = '') {
        const source = String(value || '');
        let h1 = 1779033703;
        let h2 = 3144134277;
        let h3 = 1013904242;
        let h4 = 2773480762;
        for (let index = 0; index < source.length; index += 1) {
            const code = source.charCodeAt(index);
            h1 = Math.imul(h1 ^ code, 597399067);
            h2 = Math.imul(h2 ^ code, 2869860233);
            h3 = Math.imul(h3 ^ code, 951274213);
            h4 = Math.imul(h4 ^ code, 2716044179);
        }
        h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
        h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
        h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
        h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
        h1 ^= h2 ^ h3 ^ h4;
        h2 ^= h1;
        h3 ^= h1;
        h4 ^= h1;
        const hex = [h1, h2, h3, h4]
            .map((part) => (part >>> 0).toString(16).padStart(8, '0'))
            .join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }

    function getOpenCodeSessionId() {
        const sessionIdentity = String(YuzukiMemory.Storage?.getCurrentSessionId?.() || 'no-active-chat').trim() || 'no-active-chat';
        return hashOpaqueSession(`${getOpenCodeSessionSalt()}\u0000${sessionIdentity}`);
    }

    function isCommandCodeUrl(apiUrl) {
        try {
            const url = new URL(apiUrl);
            return url.origin === 'https://api.commandcode.ai'
                && ['/provider/v1', '/provider/v1/chat/completions'].includes(url.pathname.replace(/\/+$/, ''));
        } catch {
            return false;
        }
    }

    function getCommandCodeSessionId() {
        return hashOpaqueSession('commandcode:' + getOpenCodeSessionId());
    }

    function resolveUpstreamHeaders(config = {}, options = {}) {
        const headers = { 'Content-Type': 'application/json' };
        const authHeader = createAuthHeader(config.apiKey);
        if (options.includeAuth !== false && authHeader && !shouldUseGeminiNative(config)) {
            setHeader(headers, 'Authorization', authHeader);
        }
        Object.entries(config.customHeaders || {}).forEach(([name, value]) => setHeader(headers, name, value));
        if (options.includeSession !== false && isCommandCodeUrl(config.apiUrl || config.reverseProxy) && !findHeaderKey(headers, 'CommandCode-Session-Id')) {
            setHeader(headers, 'CommandCode-Session-Id', getCommandCodeSessionId());
        }
        if (isOfficialOpenCodeGoUrl(config.apiUrl || config.reverseProxy) && !findHeaderKey(headers, 'x-opencode-session')) {
            setHeader(headers, 'x-opencode-session', getOpenCodeSessionId());
        }
        return headers;
    }

    function stripChatCompletionsPath(apiUrl = '') {
        return String(apiUrl || '').trim().replace(/\/chat\/completions\/?$/i, '').replace(/\/+$/, '');
    }

    function hasHeaderText(rawHeaders = '', headerName = '') {
        const source = String(rawHeaders || '').trim();
        if (!source) return false;
        const parsed = validateCustomHeaders(source);
        if (parsed.success) return !!findHeaderKey(parsed.headers, headerName);
        const escapedName = String(headerName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(?:^|[\\r\\n{,])\\s*["']?${escapedName}["']?\\s*:`, 'i').test(source);
    }

    function resolveTavernCustomHeaderText(config = {}) {
        const source = String(config.customIncludeHeaders || '').trim();
        if (isCommandCodeUrl(config.reverseProxy)) {
            if (hasHeaderText(source, 'CommandCode-Session-Id')) return source;
            const parsed = validateCustomHeaders(source);
            if (parsed.success) return JSON.stringify({ ...parsed.headers, 'CommandCode-Session-Id': getCommandCodeSessionId() });
            return [source, 'CommandCode-Session-Id: ' + getCommandCodeSessionId()].filter(Boolean).join('\n');
        }
        if (!isOfficialOpenCodeGoUrl(config.reverseProxy)) return source;
        if (hasHeaderText(source, 'x-opencode-session')) return source;
        const sessionHeader = `x-opencode-session: ${getOpenCodeSessionId()}`;
        return source ? `${source}\n${sessionHeader}` : sessionHeader;
    }

    function isGeminiProvider(configOrProvider) {
        const provider = typeof configOrProvider === 'string'
            ? configOrProvider
            : configOrProvider?.provider;
        return provider === 'gemini';
    }

    function shouldUseGeminiNative(configOrProvider) {
        const provider = typeof configOrProvider === 'string'
            ? configOrProvider
            : (configOrProvider?.provider || configOrProvider?.source);
        if (provider !== 'gemini') return false;
        const apiUrl = typeof configOrProvider === 'string'
            ? ''
            : String(configOrProvider?.apiUrl || configOrProvider?.baseUrl || configOrProvider?.reverseProxy || '');
        if (/\/openai(?:\/|$|[?#])/i.test(apiUrl)) return false;
        try {
            if (new URL(apiUrl).hostname.toLowerCase() === 'generativelanguage.googleapis.com') return true;
        } catch (_error) {}
        return !/\/v1(?:\/|$|[?#])/i.test(apiUrl);
    }

    function resolveGeminiGenerateUrl(apiUrl, model, apiKey = '') {
        const source = String(apiUrl || '').trim();
        if (!source) return '';
        const modelId = String(model || '').trim().replace(/^models\//i, '');
        try {
            const url = new URL(source);
            let path = url.pathname.replace(/\/+$/, '');
            if (!/:generateContent$/i.test(path)) {
                if (/\/models\/[^/]+$/i.test(path)) {
                    path += ':generateContent';
                } else if (/\/models$/i.test(path)) {
                    path += `/${encodeURIComponent(modelId)}:generateContent`;
                } else {
                    path += `/models/${encodeURIComponent(modelId)}:generateContent`;
                }
            }
            url.pathname = path;
            if (apiKey && !url.searchParams.has('key') && !url.searchParams.has('goog_api_key')) {
                url.searchParams.set('key', apiKey);
            }
            return url.href;
        } catch (_error) {
            let directUrl = source.replace(/\/+$/, '');
            if (!directUrl.includes(':generateContent')) {
                directUrl += `/models/${encodeURIComponent(modelId)}:generateContent`;
            }
            if (apiKey && !directUrl.includes('key=') && !directUrl.includes('goog_api_key=')) {
                directUrl += `${directUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(apiKey)}`;
            }
            return directUrl;
        }
    }

    function normalizeCustomConfig(rawConfig = {}) {
        const provider = String(rawConfig.provider || '').trim();
        const customHeadersResult = validateCustomHeaders(rawConfig.customHeaders ?? rawConfig.headers ?? '');
        const extraBodyResult = validateExtraBody(rawConfig.extraBody);
        const apiUrl = processApiUrl(rawConfig.baseUrl || rawConfig.apiUrl || '', provider);
        const extraBody = { ...extraBodyResult.body };
        const thinkingEnabled = rawConfig.thinkingEnabled !== false;
        if (provider === 'deepseek') {
            extraBody.thinking = { type: thinkingEnabled ? 'enabled' : 'disabled' };
        }
        const nativeProvider = provider === 'claude' || shouldUseGeminiNative({ provider, apiUrl });
        return {
            provider,
            apiUrl,
            apiKey: String(rawConfig.apiKey || '').trim(),
            model: String(rawConfig.model || '').trim(),
            maxTokens: intFromCandidates([rawConfig.maxTokens, rawConfig.max_tokens], getProviderDefaultMaxTokens(provider)),
            temperature: numberFromCandidates([rawConfig.temperature], 1),
            stream: rawConfig.stream !== false,
            thinkingEnabled,
            extraBody,
            extraBodyError: !extraBodyResult.success
                ? extraBodyResult.error
                : nativeProvider && Object.keys(extraBodyResult.body).length
                    ? '额外请求参数仅支持 OpenAI 兼容接口；原生 Claude/Gemini 接口不透传。'
                    : '',
            customHeaders: customHeadersResult.headers,
            customHeadersError: customHeadersResult.success ? '' : customHeadersResult.error,
        };
    }

    function getProviderMeta(provider) {
        return PROVIDERS[provider] || null;
    }

    function getProviderOptions() {
        return Object.entries(PROVIDERS).map(([value, meta]) => ({ value, label: meta.label, ...meta }));
    }

    function getProviderDefaultMaxTokens(provider) {
        return PROVIDERS[provider]?.defaultMaxTokens || 50000;
    }

    function resolveCustomProxyPayload(config, messages, options = {}) {
        const provider = config.provider;
        const model = config.model;
        const apiUrl = config.apiUrl;
        const stream = options.stream ?? config.stream;

        if (shouldUseGeminiNative(config)) {
            return {
                chat_completion_source: 'makersuite',
                reverse_proxy: apiUrl,
                custom_url: apiUrl,
                proxy_password: config.apiKey,
                model,
                messages,
                temperature: config.temperature,
                max_tokens: config.maxTokens,
                maxOutputTokens: config.maxTokens,
                stream,
                safety_settings: GEMINI_SAFETY_SETTINGS,
                safetySettings: GEMINI_SAFETY_SETTINGS,
            };
        }

        let source = 'openai';
        if (provider === 'claude') source = 'claude';
        if (provider === 'proxy_only' || provider === 'local') source = 'custom';
        const supportsCustomOpenAiProxy = provider !== 'claude' && !shouldUseGeminiNative(config);
        if (supportsCustomOpenAiProxy && (isOfficialOpenCodeGoUrl(apiUrl) || isCommandCodeUrl(apiUrl)
            || Object.keys(config.customHeaders || {}).length
            || Object.keys(config.extraBody || {}).length)) {
            source = 'custom';
        }

        let reverseProxy = source === 'custom' ? stripChatCompletionsPath(apiUrl) : apiUrl;
        if (source === 'openai' && reverseProxy.endsWith('/chat/completions')) {
            reverseProxy = reverseProxy.replace(/\/chat\/completions\/?$/, '');
        }

        const payload = {
            chat_completion_source: source,
            reverse_proxy: reverseProxy,
            custom_url: source === 'custom' ? reverseProxy : apiUrl,
            proxy_password: config.apiKey,
            model,
            messages,
            temperature: config.temperature,
            max_tokens: config.maxTokens,
            stream,
            mode: 'chat',
            instruction_mode: 'chat',
        };

        if (source === 'custom') {
            payload.custom_include_headers = JSON.stringify(resolveUpstreamHeaders(config));
            if (Object.keys(config.extraBody || {}).length) {
                payload.custom_include_body = JSON.stringify(config.extraBody);
            }
        }

        if (model.toLowerCase().includes('gemini')) {
            payload.gemini_safety_settings = GEMINI_SAFETY_SETTINGS;
            payload.safety_settings = GEMINI_SAFETY_SETTINGS;
            payload.safetySettings = GEMINI_SAFETY_SETTINGS;
        }

        return payload;
    }

    function getDocumentValue(elementIds = []) {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return '';
        for (const elementId of elementIds) {
            const value = String(document.getElementById(elementId)?.value || '').trim();
            if (value) return value;
        }
        return '';
    }

    function getDocumentFieldValue(elementIds = []) {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return undefined;
        let found = false;
        for (const elementId of elementIds) {
            const element = document.getElementById(elementId);
            if (!element) continue;
            found = true;
            const value = String(element.value ?? '').trim();
            if (value) return value;
        }
        return found ? '' : undefined;
    }

    function getLiveTavernChatCompletionSettings() {
        try {
            const context = typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function'
                ? SillyTavern.getContext()
                : window.SillyTavern?.getContext?.();
            return context?.chatCompletionSettings && typeof context.chatCompletionSettings === 'object'
                ? context.chatCompletionSettings
                : null;
        } catch (_error) {
            return null;
        }
    }

    function resolveTavernSetting(oai, key, elementIds = [key], fallback = '') {
        const documentValue = getDocumentFieldValue(elementIds);
        if (documentValue !== undefined) return documentValue;
        return String(oai?.[key] ?? fallback).trim();
    }

    function resolveTavernModel(oai, source) {
        const binding = TAVERN_MODEL_BINDINGS[source];
        if (!binding) return '';
        const model = getDocumentValue(binding.elementIds) || String(oai?.[binding.setting] || '').trim();
        if (source === 'openrouter' && model === TAVERN_OPENROUTER_WEBSITE_MODEL) return '';
        return model;
    }

    function resolveTavernConfig(settings = {}, options = {}) {
        const savedOai = settings.oai_settings || settings || {};
        const liveOai = getLiveTavernChatCompletionSettings();
        const oai = liveOai ? { ...savedOai, ...liveOai } : savedOai;
        const source = resolveTavernSetting(oai, 'chat_completion_source', ['chat_completion_source'], 'custom') || 'custom';
        const model = resolveTavernModel(oai, source);
        let reverseProxy = '';
        let apiKey = '';
        let customIncludeHeaders = '';

        if (source === 'custom') {
            reverseProxy = resolveTavernSetting(oai, 'custom_url', ['custom_api_url_text', 'custom_url']);
            apiKey = oai.custom_key || '';
            customIncludeHeaders = resolveTavernSetting(oai, 'custom_include_headers', ['custom_include_headers']);
        } else if (TAVERN_PROXY_SUPPORTED_SOURCES.has(source)) {
            reverseProxy = resolveTavernSetting(oai, 'reverse_proxy', ['openai_reverse_proxy']);
            if (reverseProxy) {
                apiKey = resolveTavernSetting(oai, 'proxy_password', ['openai_proxy_access_key']);
            }
        }

        const vertexaiAuthMode = source === 'vertexai'
            ? (resolveTavernSetting(oai, 'vertexai_auth_mode', ['vertexai_auth_mode'], 'express') || 'express')
            : '';
        const vertexaiRegion = source === 'vertexai'
            ? (resolveTavernSetting(oai, 'vertexai_region', ['vertexai_region'], 'us-central1') || 'us-central1')
            : '';
        const vertexaiExpressProjectId = source === 'vertexai'
            ? resolveTavernSetting(oai, 'vertexai_express_project_id', ['vertexai_express_project_id'])
            : '';

        const maxTokens = intFromCandidates([
            options.maxTokens,
            options.max_tokens,
            document.getElementById('openai_max_tokens')?.value,
            oai.openai_max_tokens,
            document.getElementById('amount_gen')?.value,
            settings.amount_gen,
        ], 8192);
        const temperature = numberFromCandidates([
            options.temperature,
            document.getElementById('temp_openai')?.value,
            oai.temp_openai,
            document.getElementById('temp')?.value,
            settings.temp,
        ], 1);
        const frequencyPenalty = optionalNumberFromCandidates([
            document.getElementById('freq_pen_openai')?.value,
            oai.freq_pen_openai,
        ]);
        const presencePenalty = optionalNumberFromCandidates([
            document.getElementById('pres_pen_openai')?.value,
            oai.pres_pen_openai,
        ]);
        const topP = optionalNumberFromCandidates([
            document.getElementById('top_p_openai')?.value,
            oai.top_p_openai,
        ]);

        return {
            source,
            model,
            reverseProxy,
            apiKey,
            customIncludeHeaders,
            maxTokens,
            temperature,
            frequencyPenalty,
            presencePenalty,
            topP,
            vertexaiAuthMode,
            vertexaiRegion,
            vertexaiExpressProjectId,
        };
    }

    function applyTavernSourceConfig(payload, config) {
        if (config.source === 'vertexai') {
            payload.vertexai_auth_mode = config.vertexaiAuthMode;
            payload.vertexai_region = config.vertexaiRegion;
            payload.vertexai_express_project_id = config.vertexaiExpressProjectId;
        }
        return payload;
    }

    function normalizeMessages(messages) {
        const sourceMessages = Array.isArray(messages) ? messages : [{ role: 'user', content: String(messages || '') }];
        return sourceMessages
            .map((message) => {
                const role = ['system', 'assistant', 'user'].includes(message?.role) ? message.role : 'user';
                const content = typeof message?.content === 'string' ? message.content.trim() : String(message?.content || '').trim();
                return content ? { role, content } : null;
            })
            .filter(Boolean);
    }

    function normalizeAgentMessages(messages) {
        const sourceMessages = Array.isArray(messages) ? messages : [];
        return sourceMessages.map((message) => {
            const role = String(message?.role || '').trim().toLowerCase();
            if (role === 'tool') {
                const toolCallId = String(message?.tool_call_id || '').trim();
                if (!toolCallId) return null;
                return {
                    role: 'tool',
                    tool_call_id: toolCallId,
                    content: typeof message?.content === 'string' ? message.content : JSON.stringify(message?.content ?? ''),
                };
            }
            if (!['system', 'assistant', 'user'].includes(role)) return null;
            const toolCalls = role === 'assistant' && Array.isArray(message?.tool_calls)
                ? message.tool_calls
                : [];
            const content = normalizeStreamTextValue(message?.content);
            if (!content.trim() && !toolCalls.length) return null;
            return {
                role,
                content,
                ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
            };
        }).filter(Boolean);
    }

    function normalizeAgentToolCall(rawCall, index = 0) {
        const source = rawCall && typeof rawCall === 'object' ? rawCall : {};
        const functionSource = source.function || source.functionCall || source;
        const name = String(functionSource?.name || source.name || '').trim();
        if (!name) return null;
        const rawArguments = functionSource?.arguments ?? functionSource?.args ?? source.input ?? {};
        const args = typeof rawArguments === 'string' ? rawArguments : JSON.stringify(rawArguments || {});
        return {
            id: String(source.id || source.tool_call_id || `yzm_story_tool_${Date.now()}_${index}`),
            type: 'function',
            function: { name, arguments: args || '{}' },
        };
    }

    function parseAgentResponsePayload(rawData) {
        let data = rawData;
        if (typeof data === 'string') {
            const text = data.trim();
            if (!text) throw new Error('Agent API 返回内容为空');
            try {
                data = JSON.parse(text);
            } catch (_error) {
                return { success: true, message: { role: 'assistant', content: text }, text, toolCalls: [] };
            }
        }
        if (!data || typeof data !== 'object') throw new Error('Agent API 返回格式异常');
        if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));

        const root = data.data && typeof data.data === 'object' ? data.data : data;
        const choiceMessage = root?.choices?.[0]?.message || root?.message || null;
        const claudeBlocks = Array.isArray(root?.content) ? root.content : [];
        const geminiParts = Array.isArray(root?.candidates?.[0]?.content?.parts)
            ? root.candidates[0].content.parts
            : [];
        const rawToolCalls = Array.isArray(choiceMessage?.tool_calls)
            ? choiceMessage.tool_calls
            : [
                ...claudeBlocks.filter((block) => block?.type === 'tool_use').map((block) => ({
                    id: block.id,
                    function: { name: block.name, arguments: block.input || {} },
                })),
                ...geminiParts.filter((part) => part?.functionCall).map((part) => ({
                    id: part.functionCall.id,
                    function: part.functionCall,
                })),
            ];
        const toolCalls = rawToolCalls.map(normalizeAgentToolCall).filter(Boolean);
        const content = stripThinking([
            normalizeStreamTextValue(choiceMessage?.content),
            ...claudeBlocks.filter((block) => block?.type === 'text').map((block) => String(block.text || '')),
            ...geminiParts.map(normalizeStreamTextValue),
            normalizeStreamTextValue(root?.text || root?.output_text || root?.response || ''),
        ].filter(Boolean).join('\n').trim());
        if (!toolCalls.length && !content) throw new Error('Agent API 未返回文本或工具调用');
        const message = {
            role: 'assistant',
            content,
            ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
        };
        return { success: true, message, text: content, toolCalls };
    }

    function normalizeStreamTextValue(value) {
        if (typeof value === 'string') return value;
        if (typeof value === 'number') return String(value);
        if (Array.isArray(value)) {
            return value.map(normalizeStreamTextValue).join('');
        }
        if (value && typeof value === 'object') {
            if (value.thought === true || /^(?:thinking|redacted_thinking|reasoning|reasoning_content|reasoning_text)$/i.test(value.type)) return '';
            return normalizeStreamTextValue(value.text ?? value.content ?? '');
        }
        return '';
    }

    function extractStreamContent(chunk) {
        if (!chunk || typeof chunk !== 'object') {
            return { content: '', contentMode: 'delta', finishReason: '', terminal: false, error: '' };
        }
        const error = chunk.error?.message || (typeof chunk.error === 'string' ? chunk.error : '') || '';
        const choice = chunk.choices?.[0] || chunk.data?.choices?.[0] || null;
        const finishReason = choice?.finish_reason
            || choice?.finishReason
            || chunk.candidates?.[0]?.finishReason
            || chunk.data?.candidates?.[0]?.finishReason
            || '';
        if (['SAFETY', 'RECITATION', 'safety'].includes(finishReason)) {
            return {
                content: '',
                contentMode: 'delta',

                finishReason,
                terminal: true,
                error: `内容被安全策略拦截 (${finishReason})`,
            };
        }

        const contentCandidates = /reasoning|thinking/i.test(chunk.type || '') ? [] : [
            { value: choice?.delta?.content, mode: 'delta' },
            { value: choice?.message?.content, mode: 'snapshot' },
            { value: choice?.text, mode: 'delta' },
            { value: chunk.candidates?.[0]?.content?.parts, mode: 'delta' },
            { value: chunk.data?.candidates?.[0]?.content?.parts, mode: 'delta' },
            { value: chunk.delta, mode: 'delta' },
            { value: chunk.content_block, mode: 'delta' },
            { value: chunk.response?.output_text, mode: 'snapshot' },
        ];
        const contentEntry = contentCandidates.find((entry) => normalizeStreamTextValue(entry.value));

        const responseType = String(chunk.type || '').trim().toLowerCase();
        const terminal = !!finishReason || ['message_stop', 'response.completed', 'response.done', 'done'].includes(responseType);
        return {
            content: normalizeStreamTextValue(contentEntry?.value),
            contentMode: contentEntry?.mode || 'delta',
            finishReason,
            terminal,
            error,
        };
    }

    function parseResponsePayload(rawData) {
        let data = rawData;
        if (typeof data === 'string') {
            const rawText = data;
            if (/(?:^|\r?\n)\s*(?:event:[^\r\n]*[\r\n]+)?\s*data:\s*/m.test(rawText)) {
                const parsedStream = parseSseTextPayload(rawText);
                if (parsedStream.text) {
                    return {
                        success: true,
                        text: parsedStream.truncated ? appendTokenTruncationMarker(parsedStream.text, 'SSE 文本响应') : parsedStream.text,
                        truncated: parsedStream.truncated,
                        reasoningFallback: parsedStream.reasoningFallback,
                        streamComplete: parsedStream.streamComplete,
                        streamTermination: parsedStream.streamTermination,
                    };
                }
                throw new Error(parsedStream.parseError || 'SSE 流式响应中未解析到正文');
            }
            const plain = stripThinking(rawText);
            try {
                data = JSON.parse(rawText);
            } catch {
                if (!plain) throw new Error('API 返回内容为空');
                return { success: true, text: plain };
            }
        }
        if (!data || typeof data !== 'object') throw new Error('API 返回格式异常');
        if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));

        const finishReason = data?.choices?.[0]?.finish_reason
            || data?.data?.choices?.[0]?.finish_reason
            || data?.candidates?.[0]?.finishReason
            || '';
        if (['SAFETY', 'RECITATION', 'safety'].includes(finishReason) && !data?.candidates?.[0]?.content) {
            throw new Error(`内容被安全策略拦截 (${finishReason})`);
        }
        const content = stripThinking(
            normalizeStreamTextValue(data?.choices?.[0]?.message?.content)
            || data?.choices?.[0]?.text
            || normalizeStreamTextValue(data?.data?.choices?.[0]?.message?.content)
            || data?.data?.choices?.[0]?.text
            || normalizeStreamTextValue(data?.candidates?.[0]?.content?.parts ?? data?.data?.candidates?.[0]?.content?.parts)
            || normalizeStreamTextValue(data?.content)
            || data?.results?.[0]?.text
            || data?.text
            || data?.output_text
            || data?.response
            || ''
        );
        if (!content) throw new Error('API 返回内容为空');
        return {
            success: true,
            text: isTokenLimitFinishReason(finishReason) ? appendTokenTruncationMarker(content, '非流式响应') : content,
            truncated: isTokenLimitFinishReason(finishReason),
            reasoningFallback: false,
        };
    }

    function mergeStreamText(current = '', incoming = '', mode = 'delta') {
        const existing = String(current || '');
        const next = String(incoming || '');
        if (!next) return existing;
        if (mode !== 'snapshot' || !existing) return existing + next;
        if (existing === next || existing.endsWith(next) || existing.includes(next)) return existing;
        if (next.startsWith(existing) || next.includes(existing)) return next;

        const maxOverlap = Math.min(existing.length, next.length);
        for (let length = maxOverlap; length > 0; length -= 1) {
            if (existing.slice(-length) === next.slice(0, length)) return existing + next.slice(length);
        }
        return existing + next;
    }

    function isCompleteStreamPayload(value = '') {
        const source = String(value || '').trim();
        if (!source) return false;
        if (source === '[DONE]') return true;
        try {
            JSON.parse(source);
            return true;
        } catch {
            return false;
        }
    }

    function createSseEventParser(onPayload) {
        let lineBuffer = '';
        let eventName = '';
        let dataLines = [];

        const dispatch = () => {
            if (dataLines.length) onPayload(dataLines.join('\n'), eventName);
            eventName = '';
            dataLines = [];
        };
        const processLine = (rawLine) => {
            const line = String(rawLine || '');
            if (!line) {
                dispatch();
                return;
            }
            if (line.startsWith(':')) return;

            const separator = line.indexOf(':');
            const field = (separator >= 0 ? line.slice(0, separator) : line).trim();
            let value = separator >= 0 ? line.slice(separator + 1) : '';
            if (value.startsWith(' ')) value = value.slice(1);
            if (field === 'event') {
                if (dataLines.length) dispatch();
                eventName = value.trim();
                return;
            }
            if (field === 'data') {
                const previousPayload = dataLines.join('\n');
                if (dataLines.length && isCompleteStreamPayload(previousPayload) && /^\s*(?:\{|\[|\[DONE\])/.test(value)) {
                    dispatch();
                }
                dataLines.push(value);
                return;
            }
            if (field === 'id' || field === 'retry') return;

            const plain = line.trim();
            if (/^[{[]/.test(plain)) {
                if (dataLines.length) dispatch();
                onPayload(plain, '');
            }
        };
        const feed = (value = '', flush = false) => {
            lineBuffer += String(value || '');
            let cursor = 0;
            for (let index = 0; index < lineBuffer.length; index += 1) {
                const char = lineBuffer[index];
                if (char !== '\n' && char !== '\r') continue;
                if (char === '\r' && index === lineBuffer.length - 1 && !flush) break;
                processLine(lineBuffer.slice(cursor, index));
                if (char === '\r' && lineBuffer[index + 1] === '\n') index += 1;
                cursor = index + 1;
            }
            lineBuffer = lineBuffer.slice(cursor);
            if (flush) {
                if (lineBuffer) processLine(lineBuffer);
                lineBuffer = '';
                dispatch();
            }
        };
        return { feed };
    }

    function createStreamCollector() {
        const state = {
            fullText: '',
            events: 0,
            reasoningChars: 0,
            fields: new Map(),
            truncated: false,
            sawDone: false,
            sawTerminalEvent: false,
            finishReason: '',
            parseErrors: [],
        };
        // 仅保留已知字段名和长度，不把原始推理或聊天内容复制到错误日志。
        const measure = (name, value, reasoning = false) => {
            if (value === undefined) return;
            const length = normalizeStreamTextValue(value).length;
            state.fields.set(name, (state.fields.get(name) || 0) + length);
            if (reasoning) state.reasoningChars += length;
        };
        const appendChunk = (chunk) => {
            const root = chunk?.data ?? chunk;
            const choice = root?.choices?.[0];
            for (const key of ['delta', 'message']) {
                const part = choice?.[key];
                if (!part) continue;
                measure(key + '.content', part.content);
                for (const field of ['reasoning_content', 'reasoning', 'reasoning_details', 'thinking']) {
                    measure(key + '.' + field, part[field], true);
                }
                if (Array.isArray(part.content)) {
                    for (const block of part.content) {
                        if (block?.thought === true || /thinking|reasoning/i.test(block?.type)) {
                            measure(key + '.content.thought', block.text ?? block.thinking, true);
                        }
                    }
                }
            }
            measure('choice.text', choice?.text);
            measure('refusal', choice?.delta?.refusal ?? choice?.message?.refusal);
            const parts = root?.candidates?.[0]?.content?.parts;
            if (Array.isArray(parts)) for (const part of parts) {
                const thought = part?.thought === true;
                measure(thought ? 'parts.thought' : 'parts.text', part?.text, thought);
            }
            if (/thinking|reasoning/i.test(chunk?.type ?? '') || /thinking|reasoning/i.test(chunk?.delta?.type ?? '')) {
                measure('thinking.delta', chunk.delta?.thinking ?? chunk.delta?.text ?? chunk.delta, true);
            }
            const { content, contentMode, finishReason, terminal, error } = extractStreamContent(chunk);
            if (error) throw new Error(error);
            if (finishReason) state.finishReason = String(finishReason);
            if (isTokenLimitFinishReason(finishReason)) state.truncated = true;
            if (terminal) state.sawTerminalEvent = true;
            state.fullText = mergeStreamText(state.fullText, content, contentMode);
        };
        const accept = (payload = '', eventName = '') => {
            const jsonText = String(payload || '').trim();
            if (!jsonText) return;
            state.events++;
            const reasoningEvent = /reasoning|thinking/i.test(eventName);
            if (reasoningEvent) {
                try {
                    const event = JSON.parse(jsonText);
                    measure('reasoning.event', event?.delta ?? event?.text ?? event?.reasoning ?? event, true);
                } catch {
                    measure('reasoning.event', jsonText, true);
                }
                return;
            }
            if (jsonText === '[DONE]') {
                state.sawDone = true;
                return;
            }
            if (String(eventName || '').toLowerCase() === 'error') {
                throw new Error(jsonText);
            }
            let parsed;
            try {
                parsed = JSON.parse(jsonText);
            } catch (error) {
                if (/安全策略|内容被|unauthori|csrf|forbidden/i.test(String(error?.message || ''))) throw error;
                const fallback = extractMalformedStreamText(jsonText);
                if (fallback.content) {
                    state.fullText = mergeStreamText(state.fullText, fallback.content, 'delta');
                    return;
                }
                state.parseErrors.push(String(error?.message || '无法解析流事件'));
                return;
            }
            (Array.isArray(parsed) ? parsed : [parsed]).forEach(appendChunk);
        };
        const result = () => {
            const primaryText = stripThinking(state.fullText);

            const streamComplete = state.sawDone || state.sawTerminalEvent;
            return {
                text: primaryText,
                events: state.events,
                reasoningChars: state.reasoningChars,
                rawChars: state.fullText.length,
                memoryTag: /<Memory\b/i.test(state.fullText),
                fields: Array.from(state.fields, ([name, length]) => name + '=' + length).join('，'),
                finishReason: state.finishReason,
                truncated: state.truncated,
                reasoningFallback: false,
                streamComplete,
                streamTermination: state.sawDone ? 'done' : (state.finishReason || (state.sawTerminalEvent ? 'terminal-event' : 'eof')),
                parseError: state.parseErrors[0] || '',
            };
        };
        const isComplete = (waitForStreamEnd) => state.sawDone || (!waitForStreamEnd && state.sawTerminalEvent);
        return { accept, result, isComplete };
    }

    function parseSseTextPayload(text = '') {
        const collector = createStreamCollector();
        const parser = createSseEventParser(collector.accept);
        parser.feed(String(text || ''), true);
        return collector.result();
    }

    function extractMalformedStreamText(jsonText = '') {
        const raw = String(jsonText || '').trim();
        if (!raw || raw.includes('[DONE]')) return { content: '', reasoning: '' };

        const readJsonStringField = (field) => {
            const match = raw.match(new RegExp(`"${field}"\\s*:\\s*"([^"\\\\]*(?:\\\\.[^"\\\\]*)*)"`));
            if (!match?.[1]) return '';
            try {
                return JSON.parse(`"${match[1]}"`);
            } catch {
                return match[1];
            }
        };

        if (/"(?:reasoning[^"]*|thinking|thought)"\s*:|"(?:reasoning|thinking)"/i.test(raw)) return { content: '' };
        const content = readJsonStringField('content') || readJsonStringField('text');
        const plainText = !content && !/^[{[]/.test(raw) ? raw : '';
        return { content: content || plainText };
    }

    function formatResponseParseError(error, response, rawText) {
        const message = String(error?.message || error || '解析响应失败').trim();
        const status = response ? `HTTP ${response.status || '?'} ${response.statusText || ''}`.trim() : '';
        const body = String(rawText || '').trim();
        const preview = rawText === undefined ? '' : body ? `\n\n响应体（完整）：\n${body}` : '\n\n响应体为空。';
        return [message, status, preview].filter(Boolean).join('\n');
    }

    function isEmptyAgentResponseError(error) {
        return String(error?.message || error || '').trim() === 'Agent API 未返回文本或工具调用';
    }

    function isRetryableAgentTransportError(status, detail = '') {
        const statusCode = Number(status) || 0;
        if (statusCode && ![502, 503, 504].includes(statusCode)) return false;
        const text = String(detail?.message || detail || '').trim();
        return /(?:\bENOTFOUND\b|\bEAI_AGAIN\b|\bECONNREFUSED\b|\bECONNRESET\b|\bECONNABORTED\b|\bEPIPE\b|\bETIMEDOUT\b|\bUND_ERR_CONNECT_TIMEOUT\b|getaddrinfo|temporary failure in name resolution|fetch failed|failed to fetch|network(?: request)? failed|connection timed out|connection reset by peer|socket hang up|client network socket disconnected before secure TLS connection was established|TLS handshake (?:timeout|timed out))/i.test(text);
    }

    async function waitForAgentRetry(delayMs, signal) {
        if (signal?.aborted) return false;
        return new Promise((resolve) => {
            let settled = false;
            let timerId;
            const finish = (value) => {
                if (settled) return;
                settled = true;
                if (timerId !== undefined) window.clearTimeout?.(timerId);
                signal?.removeEventListener?.('abort', onAbort);
                resolve(value);
            };
            const onAbort = () => finish(false);
            signal?.addEventListener?.('abort', onAbort, { once: true });
            timerId = window.setTimeout(() => finish(true), Math.max(0, Number(delayMs) || 0));
        });
    }

    async function parseGenerateResponse(response, stream = false, { waitForStreamEnd = false } = {}) {
        if (response.body && stream) {
            const chunks = [];
            try {
                return await readStream(response.body, waitForStreamEnd, chunks);
            } catch (error) {
                if (error?.name === 'AbortError') throw error;
                console.warn('[yuzuki-Memory] 流式响应处理失败', error.message.split('\n').at(-1));
                return {
                    success: false,
                    status: response.status,
                    statusText: response.statusText,
                    error: formatResponseParseError(error, response),
                    rawStreamResponse: chunks.join(''),
                };
            }
        }

        const text = await response.text().catch(() => '');
        try {
            return parseResponsePayload(text);
        } catch (error) {
            throw new Error(formatResponseParseError(error, response, text));
        }
    }

    function isTavernStreamingEnabled() {
        return getLiveTavernChatCompletionSettings()?.stream_openai
            ?? document.getElementById('stream_toggle')?.checked ?? false;
    }

    async function openTavernEvents(body, observe) {
        if (!body.pipeThrough || typeof TransformStream === 'undefined') return null;
        try {
            // 使用基础解析器，避免后台任务受到酒馆平滑显示延时影响。
            const { default: EventSourceStream } = await import('/scripts/sse-stream.js');
            const events = new EventSourceStream();
            if (!events.readable || !events.writable) return null;
            // 部分中转在最后一条数据后直接断开，补齐 SSE 事件边界。
            const endBoundary = new TransformStream({
                transform(chunk, controller) {
                    observe(chunk);
                    controller.enqueue(chunk);
                },
                flush(controller) { controller.enqueue(new Uint8Array([10, 10])); },
            });
            return body.pipeThrough(endBoundary).pipeThrough(events);
        } catch (error) {
            if (body.locked) throw error;
            return null;
        }
    }

    async function readStream(body, waitForStreamEnd, chunks) {
        let bytes = 0;
        let raw = '';
        let inspectFormat = true;
        let jsonBody = false;
        const probe = new TextDecoder();
        // 仅在解析失败时把收到的响应交给批次弹窗，与日志和任务正文分开。
        const observe = chunk => {
            bytes += chunk.byteLength;
            const decoded = probe.decode(chunk, { stream: true });
            chunks.push(decoded);
            if (!inspectFormat) return;
            raw += decoded;
            if (jsonBody || !raw.trimStart()) return;
            jsonBody = /^[\[{]/.test(raw.trimStart());
            if (!jsonBody) {
                inspectFormat = false;
                raw = '';
            }
        };
        const events = await openTavernEvents(body, observe);
        const reader = (events || body).getReader();
        const decoder = new TextDecoder('utf-8');
        const collector = createStreamCollector();
        const parser = createSseEventParser(collector.accept);
        let tailTimer;
        let waitingForTail = false;
        let timedOut = false;
        const stats = result => [
            `接收 ${bytes} 字节，事件 ${result.events}，结束标记 ${result.streamTermination}`,
            `finish_reason=${result.finishReason || '无'}，尾部等待超时：${timedOut ? '是' : '否'}`,
            `推理字段累计 ${result.reasoningChars} 字符，正文过滤前 ${result.rawChars} 字符，过滤后 ${result.text.length} 字符`,
            `过滤前含 <Memory>：${result.memoryTag ? '是' : '否'}，字段累计字符数：${result.fields || '未识别'}`,
        ].join('；');
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (!events && value) observe(value);
                if (events) {
                    if (done) break;
                    const lines = value.data.split('\n');
                    if (lines.length > 1 && lines.every(isCompleteStreamPayload)) {
                        for (const line of lines) collector.accept(line, value.type);
                    } else {
                        collector.accept(value.data, value.type);
                    }
                } else if (done) {
                    const tail = `${value ? decoder.decode(value, { stream: true }) : ''}${decoder.decode()}`;
                    if (!inspectFormat) parser.feed(tail, true);
                    break;
                } else {
                    if (!inspectFormat) parser.feed(value ? decoder.decode(value, { stream: true }) : '', false);
                }
                if (!waitForStreamEnd && collector.isComplete(false) && !collector.isComplete(true)
                    && (waitingForTail || !collector.result().text)) {
                    // 空正文 stop 后仍可能有延迟分片。固定上限，不因心跳延长。
                    if (!waitingForTail) {
                        waitingForTail = true;
                        tailTimer = window.setTimeout(() => {
                            timedOut = true;
                            void reader.cancel('empty terminal event timeout').catch(() => {});
                        }, 3000);
                    }
                    continue;
                }
                if (collector.isComplete(waitForStreamEnd)) {
                    try {
                        await reader.cancel?.('stream terminal event received');
                    } catch (_error) {
                        // The response is already complete; cancellation only releases a lingering connection.
                    }
                    break;
                }
            }
            if (inspectFormat && raw.trim()) {
                const json = (raw + probe.decode()).trim();
                const records = isCompleteStreamPayload(json) ? [json] : json.split(/\r?\n/).filter(line => line.trim());
                if (!records.every(isCompleteStreamPayload)) throw new Error('收到不完整或无法解析的 JSON');
                records.forEach(record => collector.accept(record));
            }
        } catch (error) {
            if (error?.name === 'AbortError') throw error;
            throw new Error(`流式读取或解析失败：${error.message}\n${stats(collector.result())}`);
        } finally {
            chunks.push(probe.decode());
            if (tailTimer !== undefined) window.clearTimeout(tailTimer);
            reader.releaseLock();
        }
        const parsed = collector.result();
        let text = parsed.text;
        if (timedOut && text) throw new Error(`尾部正文未确认完整，已停止写入\n${stats(parsed)}`);
        if (parsed.truncated && text) text = appendTokenTruncationMarker(text, '流式响应');
        if (!text) {
            const reason = !bytes ? '未收到响应数据' : parsed.parseError ? '流式事件解析失败'
                : parsed.rawChars ? '正文经思考标签过滤和去除首尾空白后为空'
                : parsed.reasoningChars ? '收到推理数据，未提取到正文'
                : !parsed.streamComplete ? '连接结束，未收到可用正文或结束标记'
                : '响应已结束，未提取到正文';
            throw new Error(`${reason}\n${stats(parsed)}`);
        }
        return {
            success: true,
            text,
            truncated: parsed.truncated,
            reasoningFallback: parsed.reasoningFallback,
            streamComplete: parsed.streamComplete,
            streamTermination: parsed.streamTermination,
        };
    }

    async function generateWithTavern(messages, options = {}) {
        const cleanMessages = normalizeMessages(messages);
        if (!cleanMessages.length) return { success: false, error: '消息数组为空' };

        try {
            const settings = await getTavernSettings();
            const config = resolveTavernConfig(settings, options);
            const payload = {
                chat_completion_source: config.source,
                messages: cleanMessages,
                temperature: config.temperature,
                max_tokens: config.maxTokens,
                stream: options.stream !== false,
            };
            if (config.frequencyPenalty !== undefined) payload.frequency_penalty = config.frequencyPenalty;
            if (config.presencePenalty !== undefined) payload.presence_penalty = config.presencePenalty;
            if (config.topP !== undefined) payload.top_p = config.topP;
            if (config.model) payload.model = config.model;
            payload.include_reasoning = requestReasoning(settings);
            if (options.yzmMemoryTask) payload.tool_choice = 'none';
            if (config.reverseProxy) {
                payload.reverse_proxy = config.reverseProxy;
                payload.custom_url = config.reverseProxy;
            }
            if (config.apiKey) payload.proxy_password = config.apiKey;
            applyTavernSourceConfig(payload, config);
            if (config.source === 'custom') {
                const customIncludeHeaders = resolveTavernCustomHeaderText(config);
                if (customIncludeHeaders) payload.custom_include_headers = customIncludeHeaders;
            }

            const send = async (forceRefresh = false) => fetch('/api/backends/chat-completions/generate', {
                method: 'POST',
                headers: await getJsonHeaders({ forceRefresh }),
                credentials: 'include',
                yzmMemoryInternalApi: true,
                body: JSON.stringify(payload),
                signal: options.signal,
            });

            let response = await send(false);
            if (!response.ok) {
                let text = await response.text().catch(() => '');
                if (isUnauthorized(response.status, text)) {
                    response = await send(true);
                    if (!response.ok) text = await response.text().catch(() => '');
                }
                if (!response.ok) {
                    return {
                        success: false,
                        error: createUpstreamError(response.status, text, response.statusText),
                        status: response.status,
                        statusText: response.statusText,
                        upstreamBody: text,
                        config,
                    };
                }
            }

            const contentType = response.headers.get('content-type') || '';
            const result = await parseGenerateResponse(response, payload.stream === true || contentType.includes('text/event-stream'), options);
            return { ...result, config };
        } catch (error) {
            if (options.signal?.aborted || error?.name === 'AbortError') return { success: false, error: '已中断发送', aborted: true };
            return { success: false, error: formatError(error) };
        }
    }

    async function postTavernGenerate(payload, options = {}) {
        const requestPayload = { ...payload, include_reasoning: requestReasoning() };
        if (options.yzmMemoryTask) requestPayload.tool_choice = 'none';
        const send = async (forceRefresh = false) => fetch('/api/backends/chat-completions/generate', {
            method: 'POST',
            headers: await getJsonHeaders({ forceRefresh }),
            credentials: 'include',
            yzmMemoryInternalApi: true,
            body: JSON.stringify(requestPayload),
            signal: options.signal,
        });

        let response = await send(false);
        if (!response.ok) {
            let text = await response.text().catch(() => '');
            if (isUnauthorized(response.status, text)) {
                response = await send(true);
                if (!response.ok) text = await response.text().catch(() => '');
            }
            if (!response.ok) {
                return {
                    success: false,
                    error: createUpstreamError(response.status, text, response.statusText),
                    status: response.status,
                    statusText: response.statusText,
                    upstreamBody: text,
                };
            }
        }

        try {
            const contentType = response.headers.get('content-type') || '';
            const result = await parseGenerateResponse(response, requestPayload.stream === true || contentType.includes('text/event-stream'), options);
            return { ...result };
        } catch (error) {
            return {
                success: false,
                error: formatError(error, '解析响应失败'),
                status: response.status,
                statusText: response.statusText,
            };
        }
    }

    async function postTavernAgentGenerate(payload, options = {}) {
        const send = async (forceRefresh = false) => fetch('/api/backends/chat-completions/generate', {
            method: 'POST',
            headers: await getJsonHeaders({ forceRefresh }),
            credentials: 'include',
            yzmMemoryInternalApi: true,
            body: JSON.stringify({ ...payload, stream: false }),
            signal: options.signal,
        });

        const maxEmptyResponseRetries = Number.isInteger(options.emptyResponseMaxRetries)
            ? Math.max(0, Math.min(AGENT_EMPTY_RESPONSE_MAX_RETRIES, options.emptyResponseMaxRetries))
            : AGENT_EMPTY_RESPONSE_MAX_RETRIES;
        const maxTransportErrorRetries = Number.isInteger(options.transportErrorMaxRetries)
            ? Math.max(0, Math.min(AGENT_TRANSPORT_ERROR_MAX_RETRIES, options.transportErrorMaxRetries))
            : 0;
        let emptyResponseAttempt = 0;
        let transportErrorAttempt = 0;
        while (true) {
            if (options.signal?.aborted) return { success: false, error: '已中断发送', aborted: true };
            let response;
            try {
                response = await send(false);
            } catch (error) {
                if (options.signal?.aborted || error?.name === 'AbortError') {
                    return { success: false, error: '已中断发送', aborted: true };
                }
                if (isRetryableAgentTransportError(0, error) && transportErrorAttempt < maxTransportErrorRetries) {
                    const delayMs = AGENT_TRANSPORT_ERROR_RETRY_BASE_MS * (2 ** transportErrorAttempt);
                    transportErrorAttempt += 1;
                    console.warn(`[yuzuki-Memory] Agent 网络请求失败，准备重试 (${transportErrorAttempt}/${maxTransportErrorRetries})。`, error);
                    const shouldContinue = await waitForAgentRetry(delayMs, options.signal);
                    if (!shouldContinue) return { success: false, error: '已中断发送', aborted: true };
                    continue;
                }
                return { success: false, error: formatError(error) };
            }
            if (!response.ok) {
                let text = await response.text().catch(() => '');
                if (isUnauthorized(response.status, text)) {
                    try {
                        response = await send(true);
                    } catch (error) {
                        if (options.signal?.aborted || error?.name === 'AbortError') {
                            return { success: false, error: '已中断发送', aborted: true };
                        }
                        return { success: false, error: formatError(error) };
                    }
                    if (!response.ok) text = await response.text().catch(() => '');
                }
                if (!response.ok) {
                    if (isRetryableAgentTransportError(response.status, text) && transportErrorAttempt < maxTransportErrorRetries) {
                        const delayMs = AGENT_TRANSPORT_ERROR_RETRY_BASE_MS * (2 ** transportErrorAttempt);
                        transportErrorAttempt += 1;
                        console.warn(`[yuzuki-Memory] Agent 上游连接暂时失败，准备重试 (${transportErrorAttempt}/${maxTransportErrorRetries})。`, {
                            status: response.status,
                            statusText: response.statusText,
                        });
                        const shouldContinue = await waitForAgentRetry(delayMs, options.signal);
                        if (!shouldContinue) return { success: false, error: '已中断发送', aborted: true };
                        continue;
                    }
                    const retryNote = isRetryableAgentTransportError(response.status, text)
                        && maxTransportErrorRetries > 0
                        && transportErrorAttempt >= maxTransportErrorRetries
                        ? `\n\n已对临时网络错误重试 ${maxTransportErrorRetries} 次。`
                        : '';
                    return {
                        success: false,
                        error: `${createUpstreamError(response.status, text, response.statusText)}${retryNote}`,
                        status: response.status,
                        statusText: response.statusText,
                        upstreamBody: text,
                    };
                }
            }

            const text = await response.text().catch(() => '');
            try {
                return parseAgentResponsePayload(text);
            } catch (error) {
                const retryableEmptyResponse = response.status === 200
                    && isEmptyAgentResponseError(error)
                    && emptyResponseAttempt < maxEmptyResponseRetries;
                if (retryableEmptyResponse) {
                    const delayMs = AGENT_EMPTY_RESPONSE_RETRY_BASE_MS * (2 ** emptyResponseAttempt);
                    emptyResponseAttempt += 1;
                    const shouldContinue = await waitForAgentRetry(delayMs, options.signal);
                    if (!shouldContinue) return { success: false, error: '已中断发送', aborted: true };
                    continue;
                }
                const retryNote = response.status === 200
                    && isEmptyAgentResponseError(error)
                    && maxEmptyResponseRetries > 0 && emptyResponseAttempt >= maxEmptyResponseRetries
                    ? `\n\n已对空响应重试 ${maxEmptyResponseRetries} 次。`
                    : '';
                return {
                    success: false,
                    error: `${formatResponseParseError(error, response, text)}${retryNote}`,
                    status: response.status,
                    statusText: response.statusText,
                };
            }
        }
    }

    async function requestAgentWithTavern(messages, tools, options = {}) {
        const cleanMessages = normalizeAgentMessages(messages);
        if (!cleanMessages.length) return { success: false, error: 'Agent 消息数组为空' };
        const normalizedTools = Array.isArray(tools) ? tools.filter(Boolean) : [];
        try {
            const settings = await getTavernSettings();
            const config = resolveTavernConfig(settings, options);
            const payload = {
                chat_completion_source: config.source,
                messages: cleanMessages,
                temperature: config.temperature,
                max_tokens: config.maxTokens,
                stream: false,
            };
            if (normalizedTools.length) {
                payload.tools = normalizedTools;
                payload.tool_choice = options.toolChoice ?? 'auto';
            }
            if (config.frequencyPenalty !== undefined) payload.frequency_penalty = config.frequencyPenalty;
            if (config.presencePenalty !== undefined) payload.presence_penalty = config.presencePenalty;
            if (config.topP !== undefined) payload.top_p = config.topP;
            if (config.model) payload.model = config.model;
            if (config.reverseProxy) {
                payload.reverse_proxy = config.reverseProxy;
                payload.custom_url = config.reverseProxy;
            }
            if (config.apiKey) payload.proxy_password = config.apiKey;
            applyTavernSourceConfig(payload, config);
            if (config.source === 'custom') {
                const customIncludeHeaders = resolveTavernCustomHeaderText(config);
                if (customIncludeHeaders) payload.custom_include_headers = customIncludeHeaders;
            }
            const result = await postTavernAgentGenerate(payload, options);
            return { ...result, config };
        } catch (error) {
            if (options.signal?.aborted || error?.name === 'AbortError') return { success: false, error: '已中断发送', aborted: true };
            return { success: false, error: formatError(error) };
        }
    }

    async function requestAgentWithCustom(rawConfig, messages, tools, options = {}) {
        const config = normalizeCustomConfig(rawConfig);
        if (!PROVIDERS[config.provider]) return { success: false, error: '请选择 API 服务商。' };
        if (!config.apiUrl) return { success: false, error: '请填写 Base URL。' };
        if (!config.model) return { success: false, error: '请填写模型名称。' };
        if (config.extraBodyError) return { success: false, error: config.extraBodyError };
        if (config.customHeadersError) return { success: false, error: config.customHeadersError };
        if (config.provider === OPENCODE_GO_PROVIDER && !isSupportedOpenCodeGoBaseUrl(config.apiUrl)) {
            return { success: false, error: `OpenCode Go Base URL 请填写 ${OPENCODE_GO_BASE_URL}。` };
        }
        const cleanMessages = normalizeAgentMessages(messages);
        if (!cleanMessages.length) return { success: false, error: 'Agent 消息数组为空' };
        const normalizedTools = Array.isArray(tools) ? tools.filter(Boolean) : [];
        const payload = resolveCustomProxyPayload(config, cleanMessages, { ...options, stream: false });
        payload.stream = false;
        if (normalizedTools.length) {
            payload.tools = normalizedTools;
            payload.tool_choice = options.toolChoice ?? 'auto';
        }
        const result = await postTavernAgentGenerate(payload, options);
        return { ...result, config };
    }

    function resolveDirectUrl(config) {
        let directUrl = config.apiUrl.replace(/\/+$/, '');
        if (shouldUseGeminiNative(config)) {
            return resolveGeminiGenerateUrl(directUrl, config.model, config.apiKey);
        }

        if (!directUrl.endsWith('/chat/completions') && !directUrl.includes('/chat/completions')) {
            directUrl += '/chat/completions';
        }
        return directUrl;
    }

    function resolveDirectPayload(config, messages, stream) {
        const modelLower = config.model.toLowerCase();
        if (shouldUseGeminiNative(config)) {
            const systemParts = [];
            const contents = [];
            messages.forEach((message) => {
                if (message.role === 'system') {
                    systemParts.push({ text: message.content });
                    return;
                }
                const role = message.role === 'assistant' ? 'model' : 'user';
                const last = contents[contents.length - 1];
                if (last?.role === role) {
                    last.parts.push({ text: message.content });
                } else {
                    contents.push({ role, parts: [{ text: message.content }] });
                }
            });
            const payload = {
                contents,
                generationConfig: {
                    temperature: config.temperature,
                    maxOutputTokens: config.maxTokens,
                },
                safetySettings: GEMINI_SAFETY_SETTINGS,
            };
            if (systemParts.length) payload.systemInstruction = { parts: systemParts };
            return payload;
        }

        const payload = {
            model: config.model,
            messages,
            temperature: config.temperature,
            max_tokens: config.maxTokens,
            stream,
            stop: [],
        };
        if (modelLower.includes('gemini')) {
            payload.safety_settings = GEMINI_SAFETY_SETTINGS;
            payload.safetySettings = GEMINI_SAFETY_SETTINGS;
        }
        return { ...payload, ...config.extraBody };
    }

    async function postDirectGenerate(config, messages, options = {}) {
        const stream = options.stream ?? config.stream;
        const directUrl = resolveDirectUrl(config);
        const headers = resolveUpstreamHeaders(config);

        const response = await fetch(directUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify(resolveDirectPayload(config, messages, stream)),
            signal: options.signal,
            yzmMemoryInternalApi: options.yzmMemoryInternalApi === true,
        });
        const contentType = response.headers.get('content-type') || '';
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            return {
                success: false,
                error: createUpstreamError(response.status, text, response.statusText),
                status: response.status,
                statusText: response.statusText,
                upstreamBody: text,
            };
        }

        try {
            const result = await parseGenerateResponse(response, stream === true || contentType.includes('text/event-stream'), options);
            return { ...result };
        } catch (error) {
            return {
                success: false,
                error: formatError(error, '解析响应失败'),
                status: response.status,
                statusText: response.statusText,
            };
        }
    }

    function shouldUseProxyGeminiCompat(config) {
        const apiUrl = String(config?.apiUrl || '').toLowerCase();
        return config?.provider === 'proxy_only'
            && String(config?.model || '').toLowerCase().includes('gemini')
            && !apiUrl.includes('127.0.0.1')
            && !apiUrl.includes('localhost')
            && !apiUrl.includes('/v1');
    }

    function resolveProxyGeminiPayload(config, messages, targetUrl, stream) {
        const payload = {
            chat_completion_source: 'makersuite',
            reverse_proxy: targetUrl,
            proxy_password: config.apiKey,
            model: config.model,
            messages,
            temperature: config.temperature,
            max_tokens: config.maxTokens,
            maxOutputTokens: config.maxTokens,
            stream,
            custom_prompt_post_processing: 'strict',
            use_makersuite_sysprompt: true,
            safetySettings: GEMINI_SAFETY_SETTINGS,
            safety_settings: GEMINI_SAFETY_SETTINGS,
            gemini_safety_settings: GEMINI_SAFETY_SETTINGS,
        };
        if (String(config.model || '').toLowerCase().includes('thinking')) {
            payload.thinkingConfig = {
                includeThoughts: requestReasoning(),
                thinkingBudget: 4096,
            };
        }
        return payload;
    }

    function shouldStopGenerationFallback(result) {
        const status = Number(result?.status);
        return result?.aborted === true || (status >= 200 && status < 300) || status === 429 || status >= 500;
    }

    async function tryProxyGeminiGenerate(config, messages, targetUrl, stream, options = {}) {
        const payload = resolveProxyGeminiPayload(config, messages, targetUrl, stream);
        const result = await postTavernGenerate(payload, options);
        if (result?.success) return { ...result, config, fallback: 'proxy-gemini-makersuite' };
        if (shouldStopGenerationFallback(result)) return result;
        if (stream && !options.signal?.aborted) {
            const retryResult = await postTavernGenerate(resolveProxyGeminiPayload(config, messages, targetUrl, false), options);
            if (retryResult?.success) return { ...retryResult, config, fallback: 'proxy-gemini-makersuite-non-stream' };
            return finalizeFailedAttempt(retryResult, [
                { label: '流式请求', result, fallback: 'Gemini 反代流式请求失败' },
                { label: '非流式重试', result: retryResult },
            ]);
        }
        return result;
    }

    async function generateWithProxyGeminiCompat(config, messages, options = {}) {
        const baseUrl = config.apiUrl.replace(/\/v1\/?$/i, '').replace(/\/chat\/completions\/?$/i, '').replace(/\/+$/, '');
        const wantsStream = options.stream ?? config.stream;
        const cleanUrlResult = await tryProxyGeminiGenerate(config, messages, baseUrl, wantsStream, options);
        if (cleanUrlResult?.success) return cleanUrlResult;
        if (shouldStopGenerationFallback(cleanUrlResult)) return cleanUrlResult;

        const v1Url = `${baseUrl}/v1`;
        const v1Result = await tryProxyGeminiGenerate(config, messages, v1Url, wantsStream, options);
        if (v1Result?.success) return v1Result;

        return finalizeFailedAttempt(v1Result, [
            { label: 'Gemini 反代兼容', result: cleanUrlResult, fallback: '纯净 URL 请求失败' },
            { label: '追加 /v1', result: v1Result },
        ], { config });
    }

    async function generateWithCustom(rawConfig, messages, options = {}) {
        const config = normalizeCustomConfig(rawConfig);
        if (!PROVIDERS[config.provider]) return { success: false, error: '请选择 API 服务商。' };
        if (!config.apiUrl) return { success: false, error: '请填写 Base URL。' };
        if (!config.model) return { success: false, error: '请填写模型名称。' };
        if (config.extraBodyError) return { success: false, error: config.extraBodyError };
        if (config.customHeadersError) return { success: false, error: config.customHeadersError };
        if (config.provider === OPENCODE_GO_PROVIDER && !isOfficialOpenCodeGoUrl(config.apiUrl)) {
            return { success: false, error: `OpenCode Go 类型仅支持官方地址 ${OPENCODE_GO_BASE_URL}。反向代理请改用“兼容中转/代理”并手动配置请求头。` };
        }
        if (isUnsupportedOpenCodeEndpoint(config.apiUrl)) {
            return { success: false, error: `当前记忆插件仅支持 OpenCode Go 的 /chat/completions 协议。Base URL 请填写 ${OPENCODE_GO_BASE_URL}。` };
        }
        if (config.provider === OPENCODE_GO_PROVIDER && !isSupportedOpenCodeGoBaseUrl(config.apiUrl)) {
            return { success: false, error: `OpenCode Go Base URL 请填写 ${OPENCODE_GO_BASE_URL}。` };
        }

        const cleanMessages = normalizeMessages(messages);
        if (!cleanMessages.length) return { success: false, error: '消息数组为空' };

        const failedAttempts = [];
        let lastFailure = null;
        let skipCustomProxy = false;
        if (!Object.keys(config.extraBody || {}).length && shouldUseProxyGeminiCompat(config)) {
            const proxyGeminiResult = await generateWithProxyGeminiCompat(config, cleanMessages, options);
            if (proxyGeminiResult?.success) return proxyGeminiResult;
            if (shouldStopGenerationFallback(proxyGeminiResult)) return { ...proxyGeminiResult, config };
            lastFailure = proxyGeminiResult;
            failedAttempts.push({ label: 'Gemini 反代兼容', result: proxyGeminiResult, fallback: 'Gemini 反代兼容请求失败' });
            skipCustomProxy = true;
        }

        if (!skipCustomProxy) {
            const payload = resolveCustomProxyPayload(config, cleanMessages, options);
            const result = await postTavernGenerate(payload, options);
            if (result?.success) return { ...result, config };
            if (shouldStopGenerationFallback(result)) return { ...result, config };
            lastFailure = result;
            failedAttempts.push({ label: '后端代理', result, fallback: '后端代理请求失败' });
        }
        if ((config.provider === 'proxy_only' || config.provider === 'compatible')
            && !isOfficialOpenCodeGoUrl(config.apiUrl)
            && !isCommandCodeUrl(config.apiUrl)
            && !Object.keys(config.customHeaders || {}).length) {
            const retryUrl = config.apiUrl.includes('/v1') || config.apiUrl.includes('/chat')
                ? config.apiUrl
                : `${config.apiUrl.replace(/\/+$/, '')}/v1`;
            const retryConfig = { ...config, provider: 'compatible', apiUrl: retryUrl };
            const retryPayload = {
                chat_completion_source: 'openai',
                reverse_proxy: retryUrl,
                proxy_password: config.apiKey,
                model: config.model,
                messages: cleanMessages,
                temperature: config.temperature,
                max_tokens: config.maxTokens,
                stream: options.stream ?? config.stream,
            };
            const retryResult = await postTavernGenerate(Object.keys(config.extraBody || {}).length
                ? resolveCustomProxyPayload(retryConfig, cleanMessages, options)
                : retryPayload, options);
            if (retryResult?.success) return { ...retryResult, config: retryConfig, fallback: 'openai' };
            if (shouldStopGenerationFallback(retryResult)) {
                return finalizeFailedAttempt(retryResult, [
                    ...failedAttempts,
                    { label: '降级 OpenAI 协议', result: retryResult },
                ], { config: retryConfig });
            }
            lastFailure = retryResult;
            failedAttempts.push({ label: '降级 OpenAI 协议', result: retryResult });
        }

        if ([OPENCODE_GO_PROVIDER, 'compatible', 'openai', 'deepseek', 'siliconflow', 'gemini'].includes(config.provider)) {
            try {
                const directResult = await postDirectGenerate(config, cleanMessages, options);
                if (directResult?.success) return { ...directResult, config, fallback: 'direct' };
                failedAttempts.push({ label: '浏览器直连', result: directResult });
                return finalizeFailedAttempt(directResult, failedAttempts, { config });
            } catch (error) {
                const directFailure = { success: false, error: formatError(error) };
                failedAttempts.push({ label: '浏览器直连', result: directFailure });
                return finalizeFailedAttempt(directFailure, failedAttempts, { config });
            }
        }

        return finalizeFailedAttempt(lastFailure, failedAttempts, { config });
    }

    function parseModelsResponse(data) {
        if (typeof data === 'string') {
            try { data = JSON.parse(data); } catch { return []; }
        }
        if (!data) return [];

        const candidates = [];
        const queue = [{ node: data, depth: 0 }];
        while (queue.length) {
            const { node, depth } = queue.shift();
            if (depth > 3) continue;
            if (Array.isArray(node)) {
                candidates.push(node);
            } else if (node && typeof node === 'object') {
                Object.keys(node).forEach((key) => {
                    if (['error', 'usage', 'created'].includes(key)) return;
                    queue.push({ node: node[key], depth: depth + 1 });
                });
            }
        }

        let best = [];
        let bestScore = -1;
        candidates.forEach((array) => {
            if (!array.length) return;
            const sample = array.slice(0, 5);
            const valid = sample.filter((item) => typeof item === 'string'
                || (item && typeof item === 'object' && ('id' in item || 'model' in item || 'name' in item || 'displayName' in item || 'slug' in item))).length;
            const score = valid ? (valid / sample.length) * 1000 + array.length : -1;
            if (score > bestScore) {
                bestScore = score;
                best = array;
            }
        });

        const seen = new Set();
        return best
            .filter((item) => item && (typeof item === 'string' || typeof item === 'object'))
            .filter((item) => {
                const methods = item && typeof item === 'object' ? item.supportedGenerationMethods : undefined;
                return Array.isArray(methods) ? methods.includes('generateContent') : true;
            })
            .map((item) => {
                if (typeof item === 'string') return { id: item, name: item };
                let id = item.id || item.name || item.model || item.slug || '';
                if (typeof id === 'string') id = id.replace(/^models\//, '');
                const name = item.displayName || item.name || item.id || id;
                return id ? { id, name } : null;
            })
            .filter(Boolean)
            .filter((item) => {
                if (seen.has(item.id)) return false;
                seen.add(item.id);
                return true;
            });
    }

    async function fetchCustomModels(rawConfig) {
        const config = normalizeCustomConfig(rawConfig);
        if (!PROVIDERS[config.provider]) return { success: false, error: '请选择 API 服务商。' };
        if (!config.apiUrl) return { success: false, error: '请填写 Base URL。' };
        if (config.customHeadersError) return { success: false, error: config.customHeadersError };
        if (config.provider === OPENCODE_GO_PROVIDER && !isOfficialOpenCodeGoUrl(config.apiUrl)) {
            return { success: false, error: `OpenCode Go 类型仅支持官方地址 ${OPENCODE_GO_BASE_URL}。反向代理请改用“兼容中转/代理”并手动配置请求头。` };
        }
        if (isUnsupportedOpenCodeEndpoint(config.apiUrl)) {
            return { success: false, error: `当前记忆插件仅支持 OpenCode Go 的 /chat/completions 协议。Base URL 请填写 ${OPENCODE_GO_BASE_URL}。` };
        }
        if (config.provider === OPENCODE_GO_PROVIDER && !isSupportedOpenCodeGoBaseUrl(config.apiUrl)) {
            return { success: false, error: `OpenCode Go Base URL 请填写 ${OPENCODE_GO_BASE_URL}。` };
        }

        const provider = config.provider;
        const apiUrl = processApiUrl(config.apiUrl, provider, true);
        let source = 'custom';
        if (['openai', 'deepseek', 'siliconflow'].includes(provider)) source = 'openai';
        if (provider === 'claude') source = 'claude';
        if (isGeminiProvider(provider)) source = 'makersuite';
        const supportsCustomOpenAiProxy = provider !== 'claude' && !shouldUseGeminiNative(config);
        if (supportsCustomOpenAiProxy && (isOfficialOpenCodeGoUrl(apiUrl) || Object.keys(config.customHeaders || {}).length)) {
            source = 'custom';
        }

        const createStatusPayload = (nextSource, nextUrl) => {
            const resolvedUrl = nextSource === 'custom' ? stripChatCompletionsPath(nextUrl) : nextUrl;
            const payload = {
                chat_completion_source: nextSource,
                reverse_proxy: resolvedUrl,
                custom_url: resolvedUrl,
                proxy_password: config.apiKey,
            };
            if (nextSource === 'custom') {
                payload.custom_include_headers = JSON.stringify(resolveUpstreamHeaders({ ...config, apiUrl: resolvedUrl }, { includeSession: false }));
            }
            return payload;
        };

        const requestStatusModels = async (payload) => {
            const response = await fetch('/api/backends/chat-completions/status', {
                method: 'POST',
                headers: await getJsonHeaders(),
                credentials: 'include',
                body: JSON.stringify(payload),
            });
            const text = await response.text().catch(() => '');
            if (!response.ok) {
                return {
                    success: false,
                    error: createUpstreamError(response.status, text, response.statusText),
                    text,
                    status: response.status,
                    statusText: response.statusText,
                };
            }
            const models = parseModelsResponse(text);
            if (models.length) return { success: true, models, text };
            return { success: false, error: `未解析到模型列表。\n\n${text.slice(0, 1000)}`, text };
        };

        let backendResult = await requestStatusModels(createStatusPayload(source, apiUrl));
        if (backendResult.success) return { success: true, models: backendResult.models };

        if ((provider === 'proxy_only' || provider === 'compatible')
            && source === 'custom'
            && !isOfficialOpenCodeGoUrl(apiUrl)
            && !Object.keys(config.customHeaders || {}).length) {
            const retryUrl = apiUrl.includes('/v1') || apiUrl.includes('/models')
                ? apiUrl
                : `${apiUrl.replace(/\/+$/, '')}/v1`;
            const retryResult = await requestStatusModels(createStatusPayload('openai', retryUrl));
            if (retryResult.success) return { success: true, models: retryResult.models, fallback: 'openai' };
            backendResult = {
                ...retryResult,
                error: `${backendResult.error || '后端代理请求失败'}\n\n[降级 OpenAI 协议]\n${retryResult.error || '请求失败'}`,
                text: `${backendResult.text || ''}\n\n[降级 OpenAI 协议]\n${retryResult.text || retryResult.error || ''}`,
            };
        }

        const shouldTryDirect = [OPENCODE_GO_PROVIDER, 'proxy_only', 'compatible', 'local', 'openai', 'gemini', 'claude', 'deepseek', 'siliconflow'].includes(provider);
        if (!shouldTryDirect) return { success: false, error: backendResult.error || '未解析到模型列表。' };

        try {
            let directUrl = apiUrl;
            const headers = resolveUpstreamHeaders(config, { includeSession: false });
            if (isGeminiProvider(provider)) {
                const geminiBase = apiUrl.replace(/\/models\/?.*$/i, '').replace(/\/+$/, '');
                directUrl = `${geminiBase}/models`;
                if (config.apiKey && !directUrl.includes('key=') && !directUrl.includes('goog_api_key=')) {
                    directUrl += `${directUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(config.apiKey)}`;
                }
            } else {
                directUrl = /\/models\/?$/i.test(apiUrl) ? apiUrl : `${apiUrl.replace(/\/+$/, '')}/models`;
            }
            const directResponse = await fetch(directUrl, { method: 'GET', headers });
            const directText = await directResponse.text().catch(() => '');
            if (!directResponse.ok) {
                return {
                    success: false,
                    error: `未解析到模型列表。\n\n[后端代理]\n${backendResult.error || backendResult.text || '请求失败'}\n\n[浏览器直连]\n${createUpstreamError(directResponse.status, directText, directResponse.statusText)}`,
                };
            }
            const directModels = parseModelsResponse(directText);
            if (!directModels.length) {
                return {
                    success: false,
                    error: `未解析到模型列表。\n\n[后端代理]\n${backendResult.error || backendResult.text || '请求失败'}\n\n[浏览器直连]\n${directText.slice(0, 1000)}`,
                };
            }
            return { success: true, models: directModels, fallback: 'direct' };
        } catch (error) {
            return {
                success: false,
                error: `未解析到模型列表。\n\n[后端代理]\n${backendResult.error || backendResult.text || '请求失败'}\n\n[浏览器直连]\n${formatError(error)}`,
            };
        }
    }

    async function getTavernStatus() {
        const settings = await getTavernSettings();
        return resolveTavernConfig(settings);
    }

    async function testTavernConnection() {
        return generateWithTavern([
            { role: 'system', content: '你是一个用于连通性测试的助手。' },
            { role: 'user', content: '请只回复“OK”。' },
        ], { stream: isTavernStreamingEnabled() });
    }

    async function testCustomConnection(config) {
        return generateWithCustom(config, [
            { role: 'system', content: '你是一个用于连通性测试的助手。' },
            { role: 'user', content: '请只回复“OK”。' },
        ], { stream: config?.stream === true });
    }

    YuzukiMemory.LlmClient = Object.assign(YuzukiMemory.LlmClient || {}, {
        providers: PROVIDERS,
        openCodeGoBaseUrl: OPENCODE_GO_BASE_URL,
        getProviderMeta,
        getProviderOptions,
        getProviderDefaultMaxTokens,
        validateCustomHeaders,
        validateExtraBody,
        isOfficialOpenCodeGoUrl,
        getTavernStatus,
        isTavernStreamingEnabled,
        generateWithTavern,
        generateWithCustom,
        requestAgentWithTavern,
        requestAgentWithCustom,
        parseAgentResponsePayload,
        fetchCustomModels,
        testTavernConnection,
        testCustomConnection,
    });
})();

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const promptReadySource = fs.readFileSync(new URL('../config/prompt-ready-injector.js', import.meta.url), 'utf8');
const requestProbeSource = fs.readFileSync(new URL('../config/request-probe.js', import.meta.url), 'utf8');
const variableInjectorSource = fs.readFileSync(new URL('../config/variable-injector.js', import.meta.url), 'utf8');
const taskRunnerSource = fs.readFileSync(new URL('../config/task-runner.js', import.meta.url), 'utf8');
const promptLibrarySource = fs.readFileSync(new URL('../config/prompt-library.js', import.meta.url), 'utf8');
const plotSummarySource = fs.readFileSync(new URL('../config/plot-summary.js', import.meta.url), 'utf8');

function createBaseSandbox() {
    const localValues = new Map();
    const sandbox = {
        console: { info() {}, warn() {}, error() {} },
        Date,
        JSON,
        Math,
        Promise,
        Set,
        Map,
        structuredClone,
        localStorage: {
            getItem(key) {
                return localValues.has(key) ? localValues.get(key) : null;
            },
            setItem(key, value) {
                localValues.set(key, String(value));
            },
        },
        window: {
            YuzukiMemory: {},
            setTimeout() { return 1; },
            clearTimeout() {},
        },
    };
    sandbox.window.window = sandbox.window;
    vm.createContext(sandbox);
    return sandbox;
}

test('runtime and task prompts delegate common macros to SillyTavern without the legacy macro parser', () => {
    const sandbox = createBaseSandbox();
    const calls = [];
    sandbox.SillyTavern = {
        getContext: () => ({
            substituteParams(text) {
                calls.push(text);
                return String(text)
                    .replaceAll('{{user}}', '枯月')
                    .replaceAll('{{char}}', '星辰假珠屋')
                    .replaceAll('{{customMacro::状态}}', '自定义宏已展开');
            },
        }),
    };
    sandbox.window.YuzukiMemory.GlobalSettings = { get: (_key, fallback) => fallback };
    sandbox.window.YuzukiMemory.Storage = { loadState: (fallback) => fallback };

    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });

    assert.equal(
        sandbox.window.YuzukiMemory.VariableInjector.resolveRuntimeVariables('{{user}}/{{char}}/{{customMacro::状态}}'),
        '枯月/星辰假珠屋/自定义宏已展开',
    );
    assert.equal(calls.length, 1);
    assert.doesNotMatch(variableInjectorSource, /MacrosParser|\/scripts\/macros\.js/);

    const taskResolver = taskRunnerSource.slice(
        taskRunnerSource.indexOf('function resolveTaskPromptVariables('),
        taskRunnerSource.indexOf('function getActivePromptScheme(', taskRunnerSource.indexOf('function resolveTaskPromptVariables(')),
    );
    assert.match(taskResolver, /VariableInjector\?\.resolveRuntimeVariables/);
    assert.doesNotMatch(taskResolver, /replace\(\/\\\{\\\{(?:user|char)/);
});

test('prompt-ready cleanup preserves mixed world-info prompt containers', () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    memory.GlobalSettings = { get: () => ({ injectMemoryTable: true }) };
    memory.Storage = {
        loadState: () => ({}),
        getCurrentSessionId: () => 'test-session',
    };
    memory.VariableInjector = {
        createDefaultState: () => ({}),
        buildMemoryPromptText: () => 'REALTIME_PROMPT',
        buildSummaryMessages: () => [],
        buildTableMessages: () => [],
        getMacroRegistrationDebug: () => ({}),
    };
    memory.RequestProbe = {
        classifyMemoryInjectionRequest: () => ({ allowed: true, phonePermissions: null }),
    };

    vm.runInContext(promptReadySource, sandbox, { filename: 'prompt-ready-injector.js' });
    const chat = [
        {
            role: 'system',
            identifier: 'worldInfoAfter',
            content: 'REALTIME_PROMPT\n\n【剧情摘要】\n历史内容',
            isGaigaiData: true,
            yzmMemoryInjectionType: 'summary',
        },
        { role: 'system', content: '【剧情摘要】\n历史内容\nREALTIME_PROMPT' },
        {
            role: 'system',
            name: 'SYSTEM (剧情摘要)',
            content: '【剧情摘要】\nSTALE_MEMORY',
            isGaigaiData: true,
            yzmMemoryInjectionType: 'table',
        },
    ];

    memory.PromptReadyInjector.processLegacyMemoryAnchors(chat, { disableFallback: true });

    assert.equal(chat.length, 2);
    chat.forEach((message) => {
        assert.match(message.content, /REALTIME_PROMPT/);
        assert.match(message.content, /【剧情摘要】/);
        assert.doesNotMatch(message.content, /STALE_MEMORY/);
    });
});

test('timed prompt injection preserves an existing director card on the same user message', () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    const contextChat = [{ role: 'user', is_user: true, mes: '继续行动' }];
    sandbox.SillyTavern = { getContext: () => ({ chat: contextChat }) };
    memory.Storage = {
        loadState: () => ({}),
        getCurrentSessionId: () => 'test-session',
    };
    memory.VariableInjector = {
        createDefaultState: () => ({}),
        getTimedPromptInjection: () => ({
            enabled: true,
            rules: [{ id: 'timed-1', name: '阶段提醒', enabled: true, interval: 1, content: '检查当前阶段目标' }],
        }),
        resolveRuntimeVariables: (text) => text,
    };

    vm.runInContext(promptReadySource, sandbox, { filename: 'prompt-ready-injector.js' });
    const chat = [{
        role: 'user',
        is_user: true,
        content: '继续行动\n\n<下轮导演卡>推进支线。</下轮导演卡>',
    }];

    assert.equal(memory.PromptReadyInjector.processTimedPromptInjection(chat), 1);
    assert.match(chat[0].content, /<下轮导演卡>推进支线。<\/下轮导演卡>/);
    assert.match(chat[0].content, /<定时提醒>[\s\S]*检查当前阶段目标[\s\S]*<\/定时提醒>/);

    assert.equal(memory.PromptReadyInjector.processTimedPromptInjection(chat), 1);
    assert.equal((chat[0].content.match(/<下轮导演卡>/g) || []).length, 1);
    assert.equal((chat[0].content.match(/<定时提醒>/g) || []).length, 1);
});

test('phone memory injection keeps the WeChat prefix ahead of summaries and preserves memory order', () => {
    const sandbox = createBaseSandbox();
    vm.runInContext(requestProbeSource, sandbox, { filename: 'request-probe.js' });
    const probe = sandbox.window.YuzukiMemory.RequestProbe;
    // The transport path can strip display names, so the built-in heading must also work.
    for (const prefix of [
        { role: 'system', name: 'SYSTEM (🧩微信破限词)', content: '用户自定义前置词' },
        { role: 'system', content: '【微信线上创作元系统前置词】\n测试内容' },
    ]) {
        const summary1 = { role: 'system', yzmMemoryInjectionType: 'summary', content: '总结一' };
        const summary2 = { role: 'system', isGaigaiData: true, content: '总结二' };
        const vector = { role: 'system', isYuzukiVector: true, content: '向量参考' };
        const alias = { role: 'system', content: '用户身份别名' };
        const card = { role: 'system', content: '【角色信息】角色卡' };
        const user = { role: 'user', content: '你好' };
        const body = { messages: [summary1, summary2, prefix, alias, card, vector, user] };
        assert.ok(probe.repositionPhoneMemoryMessages(body, { appId: 'wechat' }) > 0);
        assert.deepEqual(body.messages, [prefix, alias, summary1, summary2, vector, card, user]);
        assert.equal(probe.repositionPhoneMemoryMessages(body, { appId: 'wechat' }), 0);
        assert.deepEqual(body.messages, [prefix, alias, summary1, summary2, vector, card, user]);
    }
});

test('WeChat prefix ordering works without a character card and leaves ordinary requests untouched', () => {
    const sandbox = createBaseSandbox();
    vm.runInContext(requestProbeSource, sandbox, { filename: 'request-probe.js' });
    const probe = sandbox.window.YuzukiMemory.RequestProbe;
    const summary = { role: 'system', yzmMemoryInjectionType: 'summary', content: '总结' };
    const prefix = { role: 'system', content: '【微信线上创作元系统前置词】\n测试内容' };
    const user = { role: 'user', content: '引用【微信线上创作元系统前置词】' };
    const body = { messages: [summary, prefix, user] };
    assert.equal(probe.repositionPhoneMemoryMessages(body, null), 0);
    assert.deepEqual(body.messages, [summary, prefix, user]);
    probe.repositionPhoneMemoryMessages(body, { appId: 'wechat' });
    assert.deepEqual(body.messages, [prefix, summary, user]);
});

test('final phone transport restores prefix order after memory injection and captures the same order', async () => {
    const sandbox = createBaseSandbox();
    sandbox.CustomEvent = class {
        constructor(type, options) { this.type = type; this.detail = options?.detail; }
    };
    sandbox.window.dispatchEvent = () => true;
    sandbox.window.YuzukiMemory.VariableInjector = {
        processBody: async body => {
            body.messages.unshift({ role: 'system', content: '总结一', yzmMemoryInjectionType: 'summary' });
            return body;
        },
    };
    vm.runInContext(requestProbeSource, sandbox, { filename: 'request-probe.js' });
    const probe = sandbox.window.YuzukiMemory.RequestProbe;
    const prefixText = '【微信线上创作元系统前置词】\n测试内容';
    const [, options] = await probe.processFetchArgs(['/v1/chat/completions', {
        method: 'POST',
        body: JSON.stringify({ messages: [
            { role: 'system', content: prefixText },
            { role: 'system', content: '【角色信息】角色卡' },
            { role: 'user', content: '你好', gaigaiPhoneSignal: { appId: 'wechat', allowSummary: true } },
        ] }),
    }]);
    const sent = JSON.parse(options.body);
    assert.deepEqual(sent.messages.map(message => message.content), [prefixText, '总结一', '【角色信息】角色卡', '你好']);
    assert.ok(sent.messages.every(message => !('gaigaiPhoneSignal' in message) && !('yzmMemoryInjectionType' in message)));
    const captured = await probe.captureFromBody(sent);
    assert.equal(captured.messages[0].content, prefixText);
});

test('request probe keeps summaries in the memory color group without the legacy preface', async () => {
    const sandbox = createBaseSandbox();
    sandbox.CustomEvent = class CustomEvent {
        constructor(type, options = {}) {
            this.type = type;
            this.detail = options.detail;
        }
    };
    sandbox.window.dispatchEvent = () => true;
    vm.runInContext(requestProbeSource, sandbox, { filename: 'request-probe.js' });

    const data = await sandbox.window.YuzukiMemory.RequestProbe.captureFromBody({
        messages: [
            { role: 'system', name: 'SYSTEM(总结1)', content: '【主线总结（1）】 2044年03月15日...' },
            { role: 'system', name: 'SYSTEM(总结2)', content: '【支线总结：江栖年】 2044年03月15日...' },
        ],
    });

    assert.equal(data.messages.length, 2);
    assert.ok(data.messages.every((message) => message.flags.memory === true));
});

test('request probe expands structured director context for display without changing the request', async () => {
    const sandbox = createBaseSandbox();
    sandbox.CustomEvent = class CustomEvent {
        constructor(type, options = {}) {
            this.type = type;
            this.detail = options.detail;
        }
    };
    sandbox.window.dispatchEvent = () => true;
    vm.runInContext(requestProbeSource, sandbox, { filename: 'request-probe.js' });

    const content = '【角色卡与用户卡信息】\n' + JSON.stringify({
        user: {
            name: '苏弥',
            persona: '第一行\n第二行',
        },
    });
    const data = await sandbox.window.YuzukiMemory.RequestProbe.captureFromBody({
        messages: [{ role: 'system', content }],
    });

    assert.equal(data.messages[0].content, content);
    assert.match(data.messages[0].displayContent, /persona:\n\s+第一行\n\s+第二行/);
    assert.doesNotMatch(data.messages[0].displayContent, /第一行\\n第二行/);

    const ordinary = await sandbox.window.YuzukiMemory.RequestProbe.captureFromBody({
        messages: [{ role: 'system', content: '普通提示中的字面量\\n保持原样' }],
    });
    assert.equal(ordinary.messages[0].displayContent, '普通提示中的字面量\\n保持原样');
});

test('request probe stores story director snapshots separately from normal requests', async () => {
    const sandbox = createBaseSandbox();
    let currentSessionId = 'chat:first';
    sandbox.window.YuzukiMemory.Storage = { getCurrentSessionId: () => currentSessionId };
    sandbox.CustomEvent = class CustomEvent {
        constructor(type, options = {}) {
            this.type = type;
            this.detail = options.detail;
        }
    };
    sandbox.window.dispatchEvent = () => true;
    vm.runInContext(requestProbeSource, sandbox, { filename: 'request-probe.js' });
    const probe = sandbox.window.YuzukiMemory.RequestProbe;

    await probe.captureFromBody({ messages: [{ role: 'user', content: '普通正文请求' }] }, 'normal://request');
    await probe.captureFromBody({
        messages: [{
            role: 'tool',
            name: '工具返回 · 读取全部启用表格',
            content: '{"tables":[{"name":"记忆总结"}]}',
            yzmAgentTraceType: 'tool-result',
        }],
    }, 'yuzuki-memory://story-director', { storyDirector: true, sessionId: currentSessionId, agentTurn: 2, toolCount: 4 });

    assert.equal(probe.getLastRequestData().messages[0].content, '普通正文请求');
    const director = probe.getLastStoryDirectorRequestData();
    assert.equal(director.storyDirector, true);
    assert.equal(director.agentTurn, 2);
    assert.equal(director.toolCount, 4);
    assert.equal(director.messages[0].flags.agentToolResult, true);
    assert.match(director.messages[0].content, /记忆总结/);
    currentSessionId = 'chat:second';
    assert.equal(probe.getLastStoryDirectorRequestData(), null);
});

test('request probe keeps foreground generation active across quiet and dry-run completion events', () => {
    const sandbox = createBaseSandbox();
    const eventHandlers = new Map();
    sandbox.SillyTavern = {
        getContext: () => ({
            eventSource: {
                on(name, handler) {
                    if (!eventHandlers.has(name)) eventHandlers.set(name, []);
                    eventHandlers.get(name).push(handler);
                },
            },
            eventTypes: {
                GENERATION_STARTED: 'generation_started',
                GENERATION_ENDED: 'generation_ended',
                GENERATION_STOPPED: 'generation_stopped',
                MESSAGE_RECEIVED: 'message_received',
            },
        }),
    };
    sandbox.window.fetch = async () => ({ ok: true });
    sandbox.CustomEvent = class CustomEvent {
        constructor(type, options = {}) {
            this.type = type;
            this.detail = options.detail;
        }
    };
    sandbox.window.dispatchEvent = () => true;
    vm.runInContext(requestProbeSource, sandbox, { filename: 'request-probe.js' });

    const emit = (name, ...args) => (eventHandlers.get(name) || []).forEach((handler) => handler(...args));
    const probe = sandbox.window.YuzukiMemory.RequestProbe;

    emit('generation_started', 'normal', {}, false);
    assert.equal(probe.getChatRequestState().foregroundGenerationActive, true);

    emit('generation_started', 'quiet', {}, false);
    emit('generation_ended');
    assert.equal(probe.getChatRequestState().foregroundGenerationActive, true);

    emit('generation_started', 'normal', { dry_run: true }, true);
    emit('generation_ended');
    assert.equal(probe.getChatRequestState().foregroundGenerationActive, true);

    emit('generation_ended');
    assert.equal(probe.getChatRequestState().foregroundGenerationActive, false);

    emit('generation_started', 'normal', {}, false);
    emit('generation_started', 'quiet', {}, false);
    emit('message_received');
    assert.equal(probe.getChatRequestState().foregroundGenerationActive, false);
});

test('request probe stop event clears unmatched dry-run and background generation state', () => {
    const sandbox = createBaseSandbox();
    const eventHandlers = new Map();
    sandbox.SillyTavern = {
        getContext: () => ({
            eventSource: {
                on(name, handler) {
                    if (!eventHandlers.has(name)) eventHandlers.set(name, []);
                    eventHandlers.get(name).push(handler);
                },
            },
            eventTypes: {
                GENERATION_STARTED: 'generation_started',
                GENERATION_ENDED: 'generation_ended',
                GENERATION_STOPPED: 'generation_stopped',
                MESSAGE_RECEIVED: 'message_received',
            },
        }),
    };
    sandbox.window.fetch = async () => ({ ok: true });
    sandbox.CustomEvent = class CustomEvent {
        constructor(type, options = {}) {
            this.type = type;
            this.detail = options.detail;
        }
    };
    sandbox.window.dispatchEvent = () => true;
    vm.runInContext(requestProbeSource, sandbox, { filename: 'request-probe.js' });

    const emit = (name, ...args) => (eventHandlers.get(name) || []).forEach((handler) => handler(...args));
    const probe = sandbox.window.YuzukiMemory.RequestProbe;

    emit('generation_started', 'normal', { dry_run: true }, true);
    emit('generation_started', 'quiet', {}, false);
    emit('generation_started', 'normal', {}, false);
    assert.equal(probe.getChatRequestState().foregroundGenerationActive, true);

    emit('generation_stopped');
    assert.equal(probe.getChatRequestState().foregroundGenerationActive, false);

    emit('generation_started', 'normal', {}, false);
    emit('generation_ended');
    assert.equal(probe.getChatRequestState().foregroundGenerationActive, false);
});

test('memory prompt fallback ignores unrelated names and schema flags without duplicating actual prompts', async () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    const state = { tables: [], records: {}, settings: {} };
    const scheme = {
        id: 'active-scheme',
        name: 'Active',
        prompts: { traceRealtime: 'REALTIME_PROMPT', trace: 'REALTIME_PROMPT' },
    };
    memory.GlobalSettings = {
        get(key, fallback) {
            if (key === 'yzm_memory_global_plugin_settings') {
                return { injectMemoryTable: true, enableFilling: true, fillMode: 'realtime' };
            }
            if (key === 'yzm_memory_global_prompt_schemes') return [scheme];
            if (key === 'yzm_memory_global_prompt_scheme_active') return scheme.id;
            if (key === 'yzm_memory_global_prompt_scheme_character_bindings') return {};
            if (key === 'yzm_memory_global_custom_tables') return [];
            if (key === 'yzm_memory_global_deleted_custom_table_ids') return [];
            return fallback;
        },
    };
    memory.Storage = { loadState: () => state };
    memory.PromptLibrary = {
        mergeSchemePrompts: (entry) => ({ ...(entry?.prompts || {}) }),
        getDefaultSchemes: () => [],
        getDefaultScheme: () => null,
    };

    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });
    for (const existing of [
        { role: 'system', name: '普通写作提示词', content: 'OTHER_PROMPT' },
        { role: 'system', name: 'SYSTEM (数据库结构)', content: 'SCHEMA_ONLY', isGaigaiPrompt: true },
        { role: 'system', name: 'WORLD_INFO', content: 'REALTIME_PROMPT' },
    ]) {
        const body = { messages: [existing, { role: 'user', content: 'continue' }] };
        await memory.VariableInjector.processBody(body);
        const promptMessages = body.messages.filter((message) => message.content === 'REALTIME_PROMPT');
        assert.equal(promptMessages.length, 1);
        if (existing.content !== 'REALTIME_PROMPT') {
            assert.equal(promptMessages[0].yzmMemoryInjectionType, 'prompt');
        }
    }
});

test('empty shell cleanup preserves tool history and legacy function messages', async () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    memory.GlobalSettings = {
        get: (key, fallback) => key === 'yzm_memory_global_plugin_settings'
            ? { injectMemoryTable: true, injectVectorMemory: false }
            : fallback,
    };
    memory.Storage = { loadState: () => ({ tables: [], records: {}, settings: {} }) };
    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });

    const history = [
        { role: 'system', content: 'Keep the conversation history.' },
        { role: 'assistant', content: null, tool_calls: [{
            id: 'call_context', type: 'function',
            function: { name: 'context', arguments: '{}' },
        }] },
        { role: 'tool', tool_call_id: 'call_context', content: 'Scene background' },
    ];
    for (let turn = 0; turn < 3; turn += 1) {
        history.push(
            { role: 'user', content: `User turn ${turn}` },
            { role: 'assistant', content: '', tool_calls: [{
                id: `call_reply_${turn}`, type: 'function',
                function: { name: 'soliumbra_reply', arguments: JSON.stringify({ reply: `NPC reply ${turn}` }) },
            }] },
            { role: 'tool', tool_call_id: `call_reply_${turn}`, content: '' },
        );
    }
    history.push(
        { role: 'assistant', function_call: { name: 'legacy_reply', arguments: '{"reply":"Legacy history"}' } },
        { role: 'function', name: 'legacy_reply', content: '' },
        { role: 'tool', content: null },
        { tool_call_id: 'call_structured_result', content: '' },
    );

    for (const key of ['messages', 'chat', 'prompt', 'contents']) {
        for (const internal of [false, true]) {
            const body = { [key]: structuredClone(history).concat([
                { role: 'assistant', content: '' },
                { role: 'assistant', content: '  ', tool_calls: [] },
                { role: 'system', content: '{{MEMORY_TABLE}}' },
            ]) };
            await memory.VariableInjector.processBody(body, {
                disableFallbackInjection: true,
                yzmMemoryInternalApi: internal,
            });
            assert.deepEqual(body[key], history, `${key}, internal=${internal}`);
        }
    }
});

test('vector anchors include managed table recalls when generic recall is empty', async () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    const state = { tables: [], records: {}, settings: {} };
    memory.GlobalSettings = {
        get(key, fallback) {
            if (key === 'yzm_memory_global_plugin_settings') {
                return { injectMemoryTable: true, injectVectorMemory: true };
            }
            return fallback;
        },
    };
    memory.Storage = { loadState: () => state };
    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });

    const recalls = {
        generic: '',
        characterProfile: '',
        itemTracking: '物品：旧钥匙；状态：已取得',
        worldSetting: '设定：地下城宵禁；时间：午夜',
    };
    const anchoredBody = {
        messages: [
            { role: 'system', content: '既有表格内容', isGaigaiData: true, yzmMemoryInjectionType: 'table' },
            { role: 'system', content: '{{VECTOR_MEMORY}}' },
        ],
    };
    await memory.VariableInjector.processBody(anchoredBody, {
        getVectorText: async () => recalls,
        preserveUnresolvedVectorAnchors: true,
    });

    const anchoredVector = anchoredBody.messages.find((message) => (
        String(message.content || '').includes('【系统检索到的历史记忆片段】')
    ));
    assert.ok(anchoredVector);
    assert.match(anchoredVector.content, /【系统检索到的历史记忆片段】/);
    assert.match(anchoredVector.content, /【物品追踪向量召回】\n物品：旧钥匙；状态：已取得/);
    assert.match(anchoredVector.content, /【世界设定向量召回】\n设定：地下城宵禁；时间：午夜/);
    assert.doesNotMatch(JSON.stringify(anchoredBody), /\{\{VECTOR_MEMORY\}\}/);

    const fallbackBody = {
        messages: [
            { role: 'system', content: '既有表格内容', isGaigaiData: true, yzmMemoryInjectionType: 'table' },
            { role: 'user', content: '继续' },
        ],
    };
    await memory.VariableInjector.processBody(fallbackBody, { getVectorText: async () => recalls });
    const fallbackVector = fallbackBody.messages.find((message) => message.isYuzukiVector === true);
    assert.ok(fallbackVector);
    assert.match(fallbackVector.content, /【物品追踪向量召回】/);
    assert.match(fallbackVector.content, /【世界设定向量召回】/);
});

test('only plot summary table injection carries the historical archive reminder', () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    const state = {
        tables: [
            { id: 'plot_summary', name: '剧情摘要', columns: ['#主线', '#支线'] },
            { id: 'item_tracking', name: '物品追踪', columns: ['物品名称', '物品描述'] },
            { id: 'world_setting', name: '世界设定', columns: ['设定名', '详细说明'] },
        ],
        records: {
            plot_summary: [{ id: 'plot', values: { 主线: '2044年03月17日,08:00-09:00 剧情事件', 支线: '' } }],
            item_tracking: [{ id: 'item', values: { 物品名称: '旧钥匙', 物品描述: '用于开启书房' } }],
            world_setting: [{ id: 'world', values: { 设定名: '宵禁', 详细说明: '午夜后禁止外出' } }],
        },
        settings: {},
    };
    memory.GlobalSettings = { get: (_key, fallback) => fallback };
    memory.Storage = { loadState: () => state };
    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });

    const messages = memory.VariableInjector.buildTableMessages(state);
    const reminder = '历史存档，仅作背景参考，请勿复述或重演';
    const plot = messages.find((message) => message.yzmMemoryTableId === 'plot_summary');
    const item = messages.find((message) => message.yzmMemoryTableId === 'item_tracking');
    const world = messages.find((message) => message.yzmMemoryTableId === 'world_setting');

    assert.ok(plot);
    assert.ok(item);
    assert.ok(world);
    assert.match(plot.content, new RegExp(reminder));
    assert.doesNotMatch(item.content, new RegExp(reminder));
    assert.doesNotMatch(world.content, new RegExp(reminder));
});

test('switching built-in schemes keeps the realtime prompt with existing plot records', () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    vm.runInContext(promptLibrarySource, sandbox, { filename: 'prompt-library.js' });
    const schemes = memory.PromptLibrary.getDefaultSchemes();
    const withoutPlotScheme = schemes.find((scheme) => scheme.id === 'yuzuki_default_prompt_without_plot_summary_v1');
    const withPlotScheme = schemes.find((scheme) => scheme.id === 'yuzuki_default_prompt_blank_trace_v1');
    let activeId = withoutPlotScheme.id;
    let state = null;
    memory.GlobalSettings = {
        get(key, fallback) {
            if (key === 'yzm_memory_global_plugin_settings') {
                return { injectMemoryTable: true, enableFilling: true, fillMode: 'realtime' };
            }
            if (key === 'yzm_memory_global_prompt_scheme_active') return activeId;
            return fallback;
        },
    };
    memory.Storage = { loadState: (fallback) => state || fallback };
    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });
    state = memory.VariableInjector.createDefaultState();
    state.records.plot_summary = [{ id: 'plot-record', values: { 主线: '历史剧情', 支线: '' } }];

    const withoutPlot = memory.VariableInjector.buildMemoryPromptText(state);
    activeId = withPlotScheme.id;
    const withPlot = memory.VariableInjector.buildMemoryPromptText(state);

    assert.ok(withoutPlot.length > 0);
    assert.ok(withPlot.length > 0);
    assert.equal(memory.VariableInjector.getActivePromptScheme(state).id, withPlotScheme.id);
    assert.doesNotMatch(withoutPlot, /主线\/支线摘要最高级禁令/);
    assert.match(withPlot, /主线\/支线摘要最高级禁令/);
    assert.equal(state.records.plot_summary.length, 1);
});

test('initial scheme includes plot summaries and saved choices survive the new ordering', () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    const settings = new Map();
    memory.GlobalSettings = { get: (key, fallback) => settings.has(key) ? settings.get(key) : fallback };
    vm.runInContext(promptLibrarySource, sandbox);
    const schemes = memory.PromptLibrary.getDefaultSchemes();
    assert.equal(schemes[0].id, 'yuzuki_default_prompt_blank_trace_v1');
    assert.equal(schemes[0].name, 'yuzuki_默认（主线+支线+摘要）');
    memory.Storage = { loadState: (fallback) => fallback };
    vm.runInContext(variableInjectorSource, sandbox);
    const taskFunction = taskRunnerSource.match(/    function getActivePromptScheme\(state\) \{[\s\S]*?\n    \}/);
    assert.ok(taskFunction);
    sandbox.PROMPT_SCHEMES_STORAGE_KEY = 'schemes';
    sandbox.PROMPT_SCHEME_CHARACTER_BINDINGS_STORAGE_KEY = 'bindings';
    sandbox.PROMPT_SCHEME_GLOBAL_ACTIVE_STORAGE_KEY = 'yzm_memory_global_prompt_scheme_active';
    sandbox.YuzukiMemory = memory;
    sandbox.parseJsonStorage = (key, fallback) => settings.has(key) ? settings.get(key) : fallback;
    sandbox.getCurrentCharacterPromptKeys = () => ['character'];
    vm.runInContext(`${taskFunction[0]}\nthis.resolveTaskScheme = getActivePromptScheme;`, sandbox);
    assert.equal(memory.VariableInjector.getActivePromptScheme({}).id, schemes[0].id);
    assert.equal(sandbox.resolveTaskScheme({}).id, schemes[0].id);
    const custom = { id: 'user-scheme', name: '自定义', prompts: { traceRealtime: '用户提示词' } };
    settings.set('schemes', [custom]);
    settings.set('yzm_memory_global_prompt_schemes', [custom]);
    for (const scheme of [...schemes, custom]) {
        settings.set('yzm_memory_global_prompt_scheme_active', scheme.id);
        assert.equal(memory.VariableInjector.getActivePromptScheme({}).id, scheme.id);
        assert.equal(sandbox.resolveTaskScheme({}).id, scheme.id);
    }
    settings.set('bindings', { character: schemes[1].id });
    assert.equal(sandbox.resolveTaskScheme({}).id, schemes[1].id);
});

test('single storyline preset provides unified filling, summary and optimization prompts', () => {
    const sandbox = createBaseSandbox();
    vm.runInContext(promptLibrarySource, sandbox, { filename: 'prompt-library.js' });
    const library = sandbox.window.YuzukiMemory.PromptLibrary;
    const schemes = library.getDefaultSchemes();
    const scheme = schemes.find((entry) => entry.id === 'yuzuki_default_prompt_single_story_v1');
    assert.ok(scheme);
    assert.equal(schemes[2].id, scheme.id);
    assert.equal(scheme.name, 'yuzuki_默认（单线剧情｜含剧情摘要）');
    assert.equal(scheme.builtin, true);
    assert.equal(scheme.modes.trace, 'realtime');
    for (const key of ['traceRealtime', 'traceBatch', 'traceOptimize']) {
        assert.match(scheme.prompts[key], /#剧情摘要/);
        assert.doesNotMatch(scheme.prompts[key], /#主线摘要|#支线摘要/);
    }
    assert.match(scheme.prompts.traceRealtime, /本轮发生的所有关键剧情/);
    assert.match(scheme.prompts.traceBatch, /本区间发生的所有关键剧情/);
    for (const key of ['summary', 'summaryOptimize']) {
        assert.match(scheme.prompts[key], /【主线总结】/);
        assert.doesNotMatch(scheme.prompts[key], /【支线总结/);
    }
    scheme.prompts.summary = 'changed';
    assert.notEqual(library.getDefaultSchemes()[2].prompts.summary, 'changed');
});

test('single storyline without plot preset omits plot writing in all filling modes and keeps unified summaries', () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    vm.runInContext(promptLibrarySource, sandbox);
    const schemes = memory.PromptLibrary.getDefaultSchemes();
    const withPlot = schemes.find((scheme) => scheme.id === 'yuzuki_default_prompt_single_story_v1');
    const scheme = schemes.find((scheme) => scheme.id === 'yuzuki_default_prompt_single_story_without_plot_summary_v1');
    assert.ok(scheme);
    assert.equal(schemes[3].id, scheme.id);
    assert.equal(scheme.name, 'yuzuki_默认（单线剧情｜不含剧情摘要）');
    for (const key of ['traceRealtime', 'traceBatch', 'traceOptimize']) {
        const text = scheme.prompts[key];
        assert.match(text, /不要生成或更新该表/);
        assert.doesNotMatch(text, /#剧情摘要|#主线摘要|#支线摘要|【剧情摘要|一、剧情摘要/);
        assert.match(text, /#角色档案/);
        assert.match(text, /#物品/);
        assert.match(text, /#世界设定/);
        assert.match(text, /<Memory>/);
    }
    for (const key of ['summary', 'summaryOptimize']) {
        assert.equal(scheme.prompts[key], withPlot.prompts[key]);
        assert.match(scheme.prompts[key], /【主线总结】/);
        assert.doesNotMatch(scheme.prompts[key], /【支线总结|#剧情摘要/);
    }
    assert.equal(Object.keys(scheme.tableVisibility).length, 0);
    memory.GlobalSettings = {
        get: (key, fallback) => key === 'yzm_memory_global_prompt_scheme_active' ? scheme.id : fallback,
    };
    memory.Storage = { loadState: (fallback) => fallback };
    vm.runInContext(variableInjectorSource, sandbox);
    const state = memory.VariableInjector.createDefaultState();
    state.records.plot_summary = [{ id: 'existing', values: { 主线: '已有剧情', 支线: '' } }];
    assert.equal(memory.VariableInjector.getActivePromptScheme(state).id, scheme.id);
    const prompt = memory.VariableInjector.buildMemoryPromptText(state);
    assert.match(prompt, /不要生成或更新该表/);
    assert.doesNotMatch(prompt, /剧情摘要最高级禁令/);
    assert.equal(state.records.plot_summary[0].values.主线, '已有剧情');
});

test('branch summaries for one character share one injected message across floor ranges', async () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    const scope = { id: 'chapter-one' };
    const state = {
        tables: [{ id: 'memory_summary', name: '记忆总结', columns: ['总结标题', '核心角色', '楼层数', '总结内容'] }],
        records: {
            memory_summary: [
                { id: 'main-1', floorScope: scope, values: { 总结标题: '主线总结（1）', 楼层数: '0-19', 总结内容: '主线第一段' } },
                {
                    id: 'branch-1', floorScope: scope,
                    values: { 总结标题: '支线总结（1）', 核心角色: '江栖年', 楼层数: '0-19\n20-39', 总结内容: '支线第一段\n支线第二段' },
                    summarySegments: [
                        { floor: '0-19', summary: '支线第一段', floorScope: scope },
                        { floor: '20-39', summary: '支线第二段', floorScope: scope },
                    ],
                },
                { id: 'main-2', floorScope: scope, values: { 总结标题: '主线总结（2）', 楼层数: '20-39', 总结内容: '主线第二段' } },
                { id: 'branch-2', floorScope: scope, values: { 总结标题: '支线总结（2）', 核心角色: '江栖年', 楼层数: '40-59', 总结内容: '支线第三段' } },
                { id: 'branch-3', floorScope: scope, values: { 总结标题: '支线总结（3）', 核心角色: '另一角色', 楼层数: '0-19', 总结内容: '另一条支线' } },
            ],
        },
    };
    memory.GlobalSettings = { get: (_key, fallback) => fallback };
    memory.Storage = { loadState: () => state };
    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });

    const messages = memory.VariableInjector.buildSummaryMessages(state);
    assert.equal(messages.length, 4, 'two main ranges and two distinct characters');
    assert.ok(messages.every((message) => !message.content.includes('【前情提要】')));
    const branch = messages.find((message) => message.content.includes('【支线总结：江栖年】'));
    assert.ok(branch);
    assert.equal(branch.content.match(/【支线总结：江栖年】/g)?.length, 1);
    assert.equal(branch.yzmMemorySummaryId, 'branch-1,branch-2');
    for (const text of ['支线第一段', '支线第二段', '支线第三段']) assert.ok(branch.content.includes(text));
    assert.equal(messages.filter((message) => message.content.includes('【支线总结：另一角色】')).length, 1);
    assert.equal(messages.filter((message) => message.content.includes('主线第一段')).length, 1);
    assert.equal(messages.filter((message) => message.content.includes('主线第二段')).length, 1);

    const fallback = { messages: [{ role: 'user', content: '继续' }] };
    await memory.VariableInjector.processBody(fallback);
    assert.equal(fallback.messages.filter((message) => message.content.includes('【支线总结：江栖年】')).length, 1);

    const anchored = { messages: [{ role: 'system', content: '{{MEMORY_SUMMARY}}' }, { role: 'user', content: '继续' }] };
    await memory.VariableInjector.processBody(anchored);
    assert.equal(anchored.messages.filter((message) => message.content.includes('【支线总结：江栖年】')).length, 1);
    assert.equal(state.records.memory_summary.length, 5, 'injection must not rewrite stored records');
    memory.Storage.getCurrentSessionId = () => 'chat:test';
    const request = { app: 'wechat', sessionId: 'chat:test', permissions: { appName: 'wechat', allowSummary: true } };
    assert.match(memory.getPhoneContext(request).summary.join(''), /主线第一段/);
    assert.equal(memory.getPhoneContext(request).tables.length, 0);
    assert.equal(memory.getPhoneContext({ ...request, sessionId: 'other' }), null);
    request.permissions.allowSummary = false;
    assert.equal(memory.getPhoneContext(request).summary.length, 0);
    state.records.memory_summary.forEach((row, index) => { row.summaryAutoIndex = index; });
    for (const anchor of ['', '{{MEMORY_SUMMARY}}']) {
        const body = { messages: [{ role: 'system', content: anchor }, { role: 'user', content: '继续' }] };
        await memory.VariableInjector.processBody(body);
        const ids = body.messages.map(message => message.yzmMemorySummaryId).filter(Boolean);
        assert.equal([...new Set(ids)].join(), state.records.memory_summary.map(row => row.id).join());
    }
});

test('summary injection follows floor order instead of record creation order', () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    const scope = { id: 'summary-order' };
    const state = {
        tables: [{ id: 'memory_summary', name: '记忆总结', columns: ['总结标题', '楼层数', '总结内容'] }],
        records: { memory_summary: [
            { id: 'later', floorScope: scope, values: { 总结标题: '后段', 楼层数: '50-60', 总结内容: '后段正文' } },
            { id: 'earlier', floorScope: scope, values: { 总结标题: '前段', 楼层数: '0-50', 总结内容: '前段正文' } },
        ] },
    };
    memory.Storage = {
        loadState: () => state,
        sortSummaryRecords: (records) => [...records].sort((left, right) => (
            Number(String(left.values.楼层数).match(/\d+/)?.[0]) - Number(String(right.values.楼层数).match(/\d+/)?.[0])
        )),
    };
    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });

    const messages = memory.VariableInjector.buildSummaryMessages(state);
    assert.equal(messages.length, 2);
    assert.match(messages[0].content, /前段正文/);
    assert.match(messages[1].content, /后段正文/);
});

test('injected summary timelines keep one line per explicit date without changing stored text', () => {
    const sandbox = createBaseSandbox();
    const memory = sandbox.window.YuzukiMemory;
    vm.runInContext(plotSummarySource, sandbox, { filename: 'plot-summary.js' });
    vm.runInContext(variableInjectorSource, sandbox, { filename: 'variable-injector.js' });
    const original = '2044年03月17日,07:48-08:08 [警局] 第一件事。\n08:18-08:30 [停车场] 第二件事。\n2044年3月17日,08:34-08:45 [老宅] 第三件事。\n2044年03月18日,00:05-00:20 [老宅] 次日事件。\n00:30-00:50 [老宅] 次日后续。';
    const state = {
        tables: [{ id: 'memory_summary', name: '记忆总结', columns: ['总结标题', '核心角色', '楼层数', '总结内容'] }],
        records: { memory_summary: [
            { id: 'main', values: { 总结标题: '主线总结（1）', 总结内容: original } },
            { id: 'branch', values: { 总结标题: '支线总结（1）', 核心角色: '江栖年', 总结内容: '' }, summarySegments: [
                { floor: '0-19', summary: '大明永乐十二年九月初八日,09:00-09:30 [府邸] 支线起点。\n09:40-10:00 [府邸] 支线进展。' },
                { floor: '20-39', summary: '大明永乐十二年九月初八日,10:10-10:30 [府邸] 同日后续。' },
                { floor: '40-59', summary: '大明永乐十二年九月初九日,08:00-08:30 [府邸] 次日事件。' },
            ] },
            { id: 'uncertain', values: { 总结标题: '主线总结（2）', 总结内容: '日期待确认。\n10:45-11:00 [街道] 不明日期事件。' } },
        ] },
    };

    const messages = memory.VariableInjector.buildSummaryMessages(state);
    const main = messages.find((message) => message.content.includes('第一件事'));
    const branch = messages.find((message) => message.content.includes('支线起点'));
    assert.match(main.content, /第一件事。 08:18-08:30 .*第二件事。 08:34-08:45 .*第三件事。\n2044年03月18日/);
    assert.match(main.content, /次日事件。 00:30-00:50 .*次日后续。/);
    assert.match(branch.content, /支线起点。 09:40-10:00 .*支线进展。 10:10-10:30 .*同日后续。\n大明永乐十二年九月初九日/);
    assert.match(messages.find((message) => message.content.includes('日期待确认')).content, /日期待确认。\n10:45-11:00/);
    assert.equal(state.records.memory_summary[0].values.总结内容, original);
    assert.match(memory.VariableInjector.buildSpecificSummaryText(state, 'branch'), /支线起点。 09:40-10:00/);
});

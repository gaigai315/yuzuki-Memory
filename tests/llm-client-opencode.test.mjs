import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../config/llm-client.js', import.meta.url), 'utf8');

function createResponse(body, options = {}) {
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    return {
        ok: options.ok ?? true,
        status: options.status ?? 200,
        statusText: options.statusText ?? 'OK',
        headers: { get: (name) => name.toLowerCase() === 'content-type' ? 'application/json' : '' },
        text: async () => text,
        json: async () => JSON.parse(text || '{}'),
    };
}

function createStreamingResponse(chunks, options = {}) {
    const encoded = chunks.map((chunk) => new TextEncoder().encode(chunk));
    let index = 0;
    return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: { get: (name) => name.toLowerCase() === 'content-type' ? 'text/event-stream' : '' },
        body: {
            getReader() {
                return {
                    async read() {
                        if (index < encoded.length) return { done: false, value: encoded[index++] };
                        throw new Error('stream stayed open after its terminal event');
                    },
                    async cancel() {
                        options.onCancel?.();
                    },
                    releaseLock() {},
                };
            },
        },
    };
}

function createClient(fetchImpl, options = {}) {
    let currentSessionId = options.sessionId || 'char:7:chat-a';
    const elements = options.elements || {};
    const storage = new Map([
        ['yzm_memory_opencode_session_salt', options.salt || '0123456789abcdef0123456789abcdef0123456789abcdef'],
    ]);
    const sandbox = {
        console,
        document: {
            getElementById: (id) => Object.prototype.hasOwnProperty.call(elements, id)
                ? { value: elements[id] }
                : null,
        },
        fetch: fetchImpl,
        localStorage: {
            getItem: (key) => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, String(value)),
        },
        URL,
        TextDecoder,
        Uint8Array,
        window: {
            crypto: globalThis.crypto,
            getRequestHeaders: () => ({ 'X-CSRF-Token': 'csrf-test' }),
            setTimeout: options.setTimeout || globalThis.setTimeout,
            clearTimeout: options.clearTimeout || globalThis.clearTimeout,
            YuzukiMemory: {
                Storage: { getCurrentSessionId: () => currentSessionId },
            },
        },
    };
    if (options.liveSettings) {
        const sillyTavern = { getContext: () => ({ chatCompletionSettings: options.liveSettings }) };
        sandbox.SillyTavern = sillyTavern;
        sandbox.window.SillyTavern = sillyTavern;
    }
    sandbox.window.window = sandbox.window;
    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { filename: 'llm-client.js' });
    return {
        client: sandbox.window.YuzukiMemory.LlmClient,
        setSessionId: (value) => { currentSessionId = value; },
    };
}

function findHeader(headers, name) {
    const key = Object.keys(headers || {}).find((entry) => entry.toLowerCase() === name.toLowerCase());
    return key ? headers[key] : undefined;
}

test('streaming accepts JSON and JSONL and diagnoses empty data without resending', async () => {
    const preset = { provider: 'compatible', apiUrl: 'https://example.com/v1', model: 'test', stream: true };
    const json = JSON.stringify({ choices: [{ message: { content: '正文', reasoning_content: 'hidden' } }] }, null, 2);
    const lines = ['正', '文'].map(content => JSON.stringify({ choices: [{ delta: { content } }] })).join('\n');
    for (const [body, error] of [
        [json], [lines], ['', /未收到响应数据/],
        ['data: {"choices":[{"delta":{"reasoning_content":"hidden"}}]}\n\ndata: [DONE]\n\n', /收到推理数据/],
        [': ping\n\n', /未收到可用正文或结束标记/],
        ['{"choices":[', /无法解析的 JSON/],
    ]) {
        let calls = 0;
        const { client } = createClient(async () => {
            calls++;
            const bytes = new TextEncoder().encode(body);
            return new Response(new ReadableStream({ start(controller) {
                for (let i = 0; i < bytes.length; i += 3) controller.enqueue(bytes.slice(i, i + 3));
                controller.close();
            } }));
        });
        const result = await client.testCustomConnection(preset);
        assert.equal(calls, 1);
        if (error) {
            assert.equal(result.success, false);
            assert.match(result.error, error);
            assert.match(result.error, /字节，事件/);
            assert.doesNotMatch(result.error, /hidden|响应体为空/);
            assert.equal(result.rawStreamResponse, body);
        } else assert.equal(result.text, '正文');
    }
});

test('empty stop waits for late content and distinguishes empty fields from filtered text', async () => {
    const preset = { provider: 'compatible', apiUrl: 'https://example.com/v1', model: 'test', stream: true };
    const stop = delta => 'data: ' + JSON.stringify({ choices: [{ delta, finish_reason: 'stop' }] }) + '\n\n';
    const done = 'data: [DONE]\n\n';
    const run = (...chunks) => createClient(async () => createStreamingResponse([...chunks, done])).client.testCustomConnection(preset);
    const empty = await run(stop({ reasoning_content: null, content: '' }));
    assert.match(empty.error, /delta.reasoning_content=0/);
    assert.doesNotMatch(empty.error, /收到推理数据/);
    const filtered = await run(stop({ content: '<think><Memory>private</Memory></think>', reasoning_content: 'secret' }));
    assert.match(filtered.error, /推理字段累计 6 字符，正文过滤前 [1-9]\d* 字符，过滤后 0/);
    assert.match(filtered.error, /过滤前含 <Memory>：是/);
    assert.doesNotMatch(filtered.error, /private|secret/);
    assert.match(filtered.rawStreamResponse, /private.*secret/);
    const late = await run(stop({ reasoning_content: 'secret' }), 'data: {"choices":[{"delta":{"content":"OK"}}]}\n\n');
    assert.equal(late.text, 'OK');
    assert.equal(late.rawStreamResponse, undefined);
});

test('custom connection tests follow preset streaming independently of Tavern', async () => {
    const liveSettings = { stream_openai: true };
    const sent = [];
    const { client } = createClient(async (url, init) => {
        const { stream } = JSON.parse(init.body);
        sent.push(stream);
        return stream ? createStreamingResponse(['data: {"choices":[{"delta":{"content":"OK"}}]}\n\ndata: [DONE]\n\n'])
            : createResponse({ choices: [{ message: { content: 'OK' } }] });
    }, { liveSettings });
    const preset = { provider: 'compatible', apiUrl: 'https://example.com/v1', model: 'test' };
    await client.testCustomConnection({ ...preset, stream: false });
    liveSettings.stream_openai = false;
    await client.testCustomConnection({ ...preset, stream: true });
    assert.deepEqual(sent, [false, true]);
});

test('memory requests follow live Tavern reasoning settings and only return final text', async () => {
    const liveSettings = { show_thoughts: true, chat_completion_source: 'custom', custom_model: 'test' };
    const sent = [];
    const parts = [{ thought: true, text: 'private' }, { text: 'answer' }];
    let response;
    const { client } = createClient(async (url, init) => {
        if (url === '/api/settings/get') return createResponse({ settings: { oai_settings: liveSettings } });
        sent.push(JSON.parse(init.body).include_reasoning);
        return response;
    }, { liveSettings });
    const messages = [{ role: 'user', content: 'test' }];
    const preset = { provider: 'compatible', apiUrl: 'https://example.com/v1', model: 'test', stream: true };
    response = createStreamingResponse([
        ': ping\n\n',
        'data: {"choices":[{"delta":{"reasoning_content":"private","reasoning":"private"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"<thi"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"nk>private</think>"}}]}\n\n',
        'data: ' + JSON.stringify({ candidates: [{ content: { parts } }] }) + '\n\n',
        'data: [DONE]\n\n',
    ]);
    assert.equal((await client.generateWithCustom(preset, messages)).text, 'answer');
    liveSettings.show_thoughts = false;
    response = createResponse({ candidates: [{ content: { parts } }] });
    assert.equal((await client.generateWithTavern(messages, { stream: false })).text, 'answer');
    assert.deepEqual(sent, [true, false]);
    liveSettings.show_thoughts = true;
    for (const stream of [true, false]) {
        response = stream ? createStreamingResponse([
            'data: {"choices":[{"delta":{"reasoning_content":"private","content":"<think>unfinished"}}]}\n\n',
            'data: [DONE]\n\n',
        ]) : createResponse({ choices: [{ message: { reasoning_content: 'private' } }] });
        const result = await client.generateWithTavern(messages, { stream });
        assert.equal(result.success, false);
        assert.ok(!result.text);
    }
});

const openCodeConfig = {
    provider: 'opencode_go',
    baseUrl: 'https://opencode.ai/zen/go/v1',
    apiKey: 'go-test-key',
    model: 'deepseek-v4-flash',
    maxTokens: 128,
    stream: false,
};

const deepSeekConfig = {
    provider: 'deepseek',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'deepseek-test-key',
    model: 'deepseek-flash',
    maxTokens: 128,
    stream: false,
};

test('ordinary custom requests preserve the configured stream mode', async () => {
    const requests = [];
    const { client } = createClient(async (_url, init) => {
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    assert.equal((await client.generateWithCustom(
        { ...openCodeConfig, stream: true },
        [{ role: 'user', content: 'stream' }],
    )).success, true);
    assert.equal((await client.generateWithCustom(
        { ...openCodeConfig, stream: false },
        [{ role: 'user', content: 'non-stream' }],
    )).success, true);

    assert.deepEqual(requests.map((payload) => payload.stream), [true, false]);
});

test('DeepSeek thinking switch is forwarded through the backend proxy', async () => {
    const requests = [];
    const { client } = createClient(async (_url, init) => {
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    assert.equal((await client.generateWithCustom(
        { ...deepSeekConfig, thinkingEnabled: true },
        [{ role: 'user', content: 'thinking' }],
    )).success, true);
    assert.equal((await client.generateWithCustom(
        { ...deepSeekConfig, thinkingEnabled: false },
        [{ role: 'user', content: 'non-thinking' }],
    )).success, true);

    assert.equal(requests[0].chat_completion_source, 'custom');
    assert.deepEqual(JSON.parse(requests[0].custom_include_body), { thinking: { type: 'enabled' } });
    assert.deepEqual(JSON.parse(requests[1].custom_include_body), { thinking: { type: 'disabled' } });
});

test('DeepSeek thinking switch survives proxy failure and direct fallback', async () => {
    const requests = [];
    const { client } = createClient(async (url, init) => {
        requests.push({ url, payload: JSON.parse(init.body) });
        if (String(url).startsWith('/api/')) {
            return createResponse('proxy route unavailable', { ok: false, status: 404, statusText: 'Not Found' });
        }
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    const result = await client.generateWithCustom(
        { ...deepSeekConfig, thinkingEnabled: false },
        [{ role: 'user', content: 'test' }],
    );

    assert.equal(result.success, true);
    assert.equal(result.fallback, 'direct');
    assert.equal(requests[1].url, 'https://api.deepseek.com/v1/chat/completions');
    assert.deepEqual(JSON.parse(requests[0].payload.custom_include_body), { thinking: { type: 'disabled' } });
    assert.deepEqual(requests[1].payload.thinking, { type: 'disabled' });
});

test('DeepSeek thinking switch is forwarded without changing agent tools', async () => {
    let request;
    const { client } = createClient(async (_url, init) => {
        request = JSON.parse(init.body);
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });
    const tools = [{
        type: 'function',
        function: { name: 'read_state', description: 'read', parameters: { type: 'object', properties: {} } },
    }];

    const result = await client.requestAgentWithCustom(
        { ...deepSeekConfig, thinkingEnabled: false },
        [{ role: 'user', content: 'review' }],
        tools,
        { emptyResponseMaxRetries: 0 },
    );

    assert.equal(result.success, true);
    assert.deepEqual(JSON.parse(request.custom_include_body), { thinking: { type: 'disabled' } });
    assert.deepEqual(request.tools, tools);
    assert.equal(request.tool_choice, 'auto');
    assert.equal(request.stream, false);
});

test('extra request body validation preserves safe values and rejects protocol overrides', () => {
    const { client } = createClient(async () => createResponse({}));
    const safe = client.validateExtraBody('{"seed":0,"logprobs":false,"response_format":{"type":"json_object"}}');

    assert.equal(safe.success, true);
    assert.equal(safe.body.seed, 0);
    assert.equal(safe.body.logprobs, false);
    assert.equal(safe.body.response_format.type, 'json_object');
    assert.equal(client.validateExtraBody('{bad json').success, false);
    assert.equal(client.validateExtraBody('[]').success, false);
    assert.equal(client.validateExtraBody('{"model":"forbidden"}').success, false);
    assert.equal(client.validateExtraBody('{"nested":{"__proto__":{}}}').success, false);
});

test('streaming requests finish on a terminal event without waiting for HTTP EOF', async () => {
    let cancelled = 0;
    const settings = {
        oai_settings: {
            chat_completion_source: 'deepseek',
            deepseek_model: 'deepseek-chat',
            openai_max_tokens: 128,
        },
    };
    const { client } = createClient(async (url) => {
        if (url === '/api/settings/get') return createResponse({ settings });
        return createStreamingResponse([
            'data: {"choices":[{"delta":{"content":"<Memory>完成</Memory>"},"finish_reason":null}]}\n\n',
            'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
        ], { onCancel: () => { cancelled += 1; } });
    });

    const result = await client.generateWithTavern([{ role: 'user', content: 'test' }], { stream: true });
    assert.equal(result.success, true);
    assert.equal(result.text, '<Memory>完成</Memory>');
    assert.equal(result.streamComplete, true);
    assert.equal(cancelled, 1);
});

test('first director pass keeps reading after finish_reason until DONE or EOF', async (t) => {
    for (const ending of ['done', 'eof']) {
        await t.test(ending, async () => {
            let releaseEnding;
            const pendingEnding = new Promise((resolve) => { releaseEnding = resolve; });
            let reads = 0;
            let cancelled = 0;
            const response = createStreamingResponse([], { onCancel: () => { cancelled += 1; } });
            const getReader = response.body.getReader;
            response.body.getReader = () => ({
                ...getReader(),
                async read() {
                    if (++reads === 1) {
                        return { done: false, value: new TextEncoder().encode(
                            'data: {"choices":[{"delta":{"content":"账本"},"finish_reason":"stop"}]}\n\n',
                        ) };
                    }
                    return pendingEnding;
                },
            });
            const { client } = createClient(async () => response);
            const result = client.generateWithCustom({ ...openCodeConfig, stream: true },
                [{ role: 'user', content: '核验账本' }], { waitForStreamEnd: true });
            await new Promise(setImmediate);
            assert.equal(reads, 2);
            assert.equal(cancelled, 0);
            releaseEnding(ending === 'done'
                ? { done: false, value: new TextEncoder().encode('data: [DONE]\n\n') }
                : { done: true });
            const completed = await result;
            assert.equal(completed.text, '账本');
            assert.equal(completed.streamTermination, ending === 'done' ? 'done' : 'stop');
        });
    }
});

test('OpenCode Go proxy requests carry a stable opaque session header per chat', async () => {
    const requests = [];
    const { client, setSessionId } = createClient(async (url, init) => {
        requests.push({ url, init });
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    assert.equal((await client.generateWithCustom(openCodeConfig, [{ role: 'user', content: 'one' }])).success, true);
    assert.equal((await client.generateWithCustom(openCodeConfig, [{ role: 'user', content: 'two' }])).success, true);
    setSessionId('char:7:chat-b');
    assert.equal((await client.generateWithCustom(openCodeConfig, [{ role: 'user', content: 'three' }])).success, true);

    const payloads = requests.map((request) => JSON.parse(request.init.body));
    const upstreamHeaders = payloads.map((payload) => JSON.parse(payload.custom_include_headers));
    const sessions = upstreamHeaders.map((headers) => findHeader(headers, 'x-opencode-session'));

    assert.equal(payloads[0].chat_completion_source, 'custom');
    assert.equal(payloads[0].custom_url, 'https://opencode.ai/zen/go/v1');
    assert.equal(findHeader(upstreamHeaders[0], 'authorization'), 'Bearer go-test-key');
    assert.match(sessions[0], /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
    assert.equal(sessions[0], sessions[1]);
    assert.notEqual(sessions[0], sessions[2]);
    assert.equal(sessions.some((value) => value.includes('chat-')), false);
});

test('explicit OpenCode session header overrides the generated value', async () => {
    let capturedPayload;
    const { client } = createClient(async (_url, init) => {
        capturedPayload = JSON.parse(init.body);
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    const result = await client.generateWithCustom({
        ...openCodeConfig,
        customHeaders: JSON.stringify({ 'X-OpenCode-Session': 'manual-session', 'X-Trace': 'kept' }),
    }, [{ role: 'user', content: 'test' }]);

    assert.equal(result.success, true);
    const headers = JSON.parse(capturedPayload.custom_include_headers);
    assert.equal(findHeader(headers, 'x-opencode-session'), 'manual-session');
    assert.equal(findHeader(headers, 'x-trace'), 'kept');
});

test('OpenCode session header is preserved through proxy failure and direct fallback', async () => {
    const requests = [];
    const { client } = createClient(async (url, init) => {
        requests.push({ url, init });
        if (String(url).startsWith('/api/')) return createResponse('proxy route unavailable', { ok: false, status: 404, statusText: 'Not Found' });
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    const result = await client.generateWithCustom(openCodeConfig, [{ role: 'user', content: 'test' }]);
    assert.equal(result.success, true);
    assert.equal(result.fallback, 'direct');
    assert.equal(requests[1].url, 'https://opencode.ai/zen/go/v1/chat/completions');

    const proxyHeaders = JSON.parse(JSON.parse(requests[0].init.body).custom_include_headers);
    const directHeaders = requests[1].init.headers;
    assert.equal(findHeader(directHeaders, 'x-opencode-session'), findHeader(proxyHeaders, 'x-opencode-session'));
    assert.equal(findHeader(directHeaders, 'authorization'), 'Bearer go-test-key');
});

test('custom Gemini proxy failure exposes only the final upstream response', async () => {
    const requests = [];
    const finalBody = {
        error: {
            message: 'request failed, reason: self-signed certificate',
            code: 'DEPTH_ZERO_SELF_SIGNED_CERT',
        },
    };
    const { client } = createClient(async (_url, init) => {
        requests.push(JSON.parse(init.body));
        if (requests.length < 3) {
            return createResponse({ error: true }, { ok: false, status: 404, statusText: 'Not Found' });
        }
        return createResponse(finalBody, { ok: false, status: 502, statusText: 'Bad Gateway' });
    });

    const result = await client.generateWithCustom({
        provider: 'proxy_only',
        baseUrl: 'https://gcli.example.dev',
        apiKey: 'test-key',
        model: 'gemini-2.5-pro',
        stream: false,
    }, [{ role: 'user', content: 'test' }]);

    assert.equal(result.success, false);
    assert.equal(requests.length, 3);
    assert.equal(result.status, 502);
    assert.equal(result.upstreamBody, JSON.stringify(finalBody));
    assert.equal(result.error, `HTTP 502 Bad Gateway\n${JSON.stringify(finalBody)}`);
    assert.doesNotMatch(result.error, /Gemini 反代兼容|追加 \/v1|降级 OpenAI 协议/);
    assert.match(result.diagnostics, /Gemini 反代兼容/);
    assert.match(result.diagnostics, /追加 \/v1/);
    assert.match(result.diagnostics, /降级 OpenAI 协议/);
});

test('generation stops on rate limits and server errors without protocol, stream, or direct retries', async () => {
    for (const status of [429, 500, 502, 503, 504]) {
        for (const config of [
            openCodeConfig,
            deepSeekConfig,
            { provider: 'compatible', baseUrl: 'https://proxy.example/v1', model: 'test' },
            { provider: 'proxy_only', baseUrl: 'https://proxy.example', model: 'gemini-2.5-pro' },
        ]) {
            let requests = 0;
            const { client } = createClient(async () => {
                requests += 1;
                return createResponse('upstream failed', { ok: false, status, statusText: 'Failed' });
            });
            const result = await client.generateWithCustom({ ...config, stream: true }, [{ role: 'user', content: 'summarize' }]);
            assert.equal(result.success, false);
            assert.equal(result.status, status);
            assert.equal(result.upstreamBody, 'upstream failed');
            assert.equal(requests, 1, `${config.provider}: HTTP ${status} must stop after one request`);
        }
    }
});

test('OpenCode model listing carries the same required headers', async () => {
    let capturedPayload;
    const { client } = createClient(async (url, init) => {
        assert.equal(url, '/api/backends/chat-completions/status');
        capturedPayload = JSON.parse(init.body);
        return createResponse({ data: [{ id: 'deepseek-v4-flash' }] });
    });

    const result = await client.fetchCustomModels(openCodeConfig);
    assert.equal(result.success, true);
    assert.deepEqual(Array.from(result.models, (model) => model.id), ['deepseek-v4-flash']);
    assert.equal(capturedPayload.chat_completion_source, 'custom');
    assert.equal(capturedPayload.custom_url, 'https://opencode.ai/zen/go/v1');
    const headers = JSON.parse(capturedPayload.custom_include_headers);
    assert.match(findHeader(headers, 'x-opencode-session'), /^[a-f0-9-]{36}$/);
});

test('follow-SillyTavern mode preserves custom headers and adds OpenCode session affinity', async () => {
    const requests = [];
    const settings = {
        oai_settings: {
            chat_completion_source: 'custom',
            custom_model: 'deepseek-v4-flash',
            custom_url: 'https://opencode.ai/zen/go/v1',
            custom_key: 'go-test-key',
            custom_include_headers: 'X-Existing: kept',
            openai_max_tokens: 128,
        },
    };
    const { client } = createClient(async (url, init) => {
        requests.push({ url, init });
        if (url === '/api/settings/get') return createResponse({ settings });
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    const result = await client.generateWithTavern([{ role: 'user', content: 'test' }], { stream: false });
    assert.equal(result.success, true);
    const payload = JSON.parse(requests[1].init.body);
    assert.match(payload.custom_include_headers, /^X-Existing: kept$/m);
    assert.match(payload.custom_include_headers, /^x-opencode-session: [a-f0-9-]{36}$/m);
});

test('memory tasks declare tool_choice none without changing ordinary generation requests', async () => {
    const requests = [];
    const settings = {
        oai_settings: {
            chat_completion_source: 'deepseek',
            deepseek_model: 'deepseek-chat',
            openai_max_tokens: 128,
        },
    };
    const { client } = createClient(async (url, init) => {
        if (url === '/api/settings/get') return createResponse({ settings });
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    await client.generateWithTavern([{ role: 'user', content: 'ordinary' }], { stream: false });
    await client.generateWithTavern([{ role: 'user', content: 'task' }], {
        stream: false,
        yzmMemoryTask: { kind: 'summary' },
    });
    await client.generateWithCustom({
        provider: 'compatible',
        baseUrl: 'https://example.com/v1',
        apiKey: 'example-key',
        model: 'example-model',
        stream: false,
    }, [{ role: 'user', content: 'custom task' }], {
        stream: false,
        yzmMemoryTask: { kind: 'trace' },
    });

    assert.equal(Object.hasOwn(requests[0], 'tool_choice'), false);
    assert.equal(requests[1].tool_choice, 'none');
    assert.equal(requests[2].tool_choice, 'none');
});

test('follow-SillyTavern mode uses the selected DeepSeek model instead of the OpenAI model', async () => {
    const requests = [];
    const settings = {
        oai_settings: {
            chat_completion_source: 'deepseek',
            deepseek_model: 'deepseek-flash',
            openai_model: 'gpt-4-turbo',
            openai_max_tokens: 128,
        },
    };
    const { client } = createClient(async (url, init) => {
        if (url === '/api/settings/get') return createResponse({ settings });
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    const result = await client.generateWithTavern([{ role: 'user', content: 'test' }], { stream: false });

    assert.equal(result.success, true);
    assert.equal(result.config.source, 'deepseek');
    assert.equal(result.config.model, 'deepseek-flash');
    assert.equal(requests[0].model, 'deepseek-flash');
    assert.notEqual(requests[0].model, 'gpt-4-turbo');
});

test('follow-SillyTavern mode prefers the live model selector over cached settings', async () => {
    const requests = [];
    const settings = {
        oai_settings: {
            chat_completion_source: 'deepseek',
            deepseek_model: 'deepseek-chat',
            openai_model: 'gpt-4-turbo',
            openai_max_tokens: 128,
        },
    };
    const { client } = createClient(async (url, init) => {
        if (url === '/api/settings/get') return createResponse({ settings });
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    }, {
        elements: {
            chat_completion_source: 'deepseek',
            model_deepseek_select: 'deepseek-v4-flash',
        },
    });

    const result = await client.generateWithTavern([{ role: 'user', content: 'test' }], { stream: false });

    assert.equal(result.success, true);
    assert.equal(result.config.model, 'deepseek-v4-flash');
    assert.equal(requests[0].model, 'deepseek-v4-flash');
});

test('follow-SillyTavern mode uses live Vertex service account settings', async () => {
    const requests = [];
    const settings = {
        oai_settings: {
            chat_completion_source: 'vertexai',
            vertexai_model: 'gemini-2.5-flash',
            vertexai_auth_mode: 'express',
            vertexai_region: 'us-central1',
            vertexai_express_project_id: 'stale-project',
            openai_max_tokens: 128,
        },
    };
    const liveSettings = {
        chat_completion_source: 'vertexai',
        vertexai_model: 'gemini-3.8-flash',
        vertexai_auth_mode: 'full',
        vertexai_region: 'global',
        vertexai_express_project_id: '',
        reverse_proxy: '',
        openai_max_tokens: 256,
    };
    const { client } = createClient(async (url, init) => {
        if (url === '/api/settings/get') return createResponse({ settings });
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    }, { liveSettings });

    const result = await client.generateWithTavern([{ role: 'user', content: 'test' }], { stream: false });

    assert.equal(result.success, true);
    assert.equal(requests[0].chat_completion_source, 'vertexai');
    assert.equal(requests[0].model, 'gemini-3.8-flash');
    assert.equal(requests[0].vertexai_auth_mode, 'full');
    assert.equal(requests[0].vertexai_region, 'global');
    assert.equal(requests[0].vertexai_express_project_id, '');
    assert.equal(requests[0].max_tokens, 256);
    assert.equal(Object.hasOwn(requests[0], 'proxy_password'), false);
});

test('follow-SillyTavern agent mode forwards Vertex Express settings', async () => {
    const requests = [];
    const settings = {
        oai_settings: {
            chat_completion_source: 'vertexai',
            vertexai_model: 'gemini-2.5-pro',
            vertexai_auth_mode: 'express',
            vertexai_region: 'europe-west4',
            vertexai_express_project_id: 'vertex-project',
            openai_max_tokens: 128,
        },
    };
    const { client } = createClient(async (url, init) => {
        if (url === '/api/settings/get') return createResponse({ settings });
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    const result = await client.requestAgentWithTavern([{ role: 'user', content: 'review' }], [], {
        emptyResponseMaxRetries: 0,
    });

    assert.equal(result.success, true);
    assert.equal(requests[0].vertexai_auth_mode, 'express');
    assert.equal(requests[0].vertexai_region, 'europe-west4');
    assert.equal(requests[0].vertexai_express_project_id, 'vertex-project');
    assert.equal(Object.hasOwn(requests[0], 'proxy_password'), false);
});

test('follow-SillyTavern Vertex proxy uses only the proxy password', async () => {
    const requests = [];
    const settings = {
        oai_settings: {
            chat_completion_source: 'vertexai',
            vertexai_model: 'gemini-2.5-pro',
            vertexai_auth_mode: 'full',
            vertexai_region: 'global',
            reverse_proxy: 'https://vertex.example.test',
            proxy_password: 'vertex-proxy-password',
            openai_key: 'wrong-openai-key',
            openai_max_tokens: 128,
        },
    };
    const { client } = createClient(async (url, init) => {
        if (url === '/api/settings/get') return createResponse({ settings });
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    const result = await client.generateWithTavern([{ role: 'user', content: 'test' }], { stream: false });

    assert.equal(result.success, true);
    assert.equal(requests[0].reverse_proxy, 'https://vertex.example.test');
    assert.equal(requests[0].proxy_password, 'vertex-proxy-password');
    assert.notEqual(requests[0].proxy_password, 'wrong-openai-key');
});

test('custom headers do not leak OpenCode affinity to unrelated providers', async () => {
    let capturedPayload;
    const { client } = createClient(async (_url, init) => {
        capturedPayload = JSON.parse(init.body);
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });

    const result = await client.generateWithCustom({
        provider: 'compatible',
        baseUrl: 'https://example.com/v1',
        apiKey: 'example-key',
        model: 'example-model',
        stream: false,
        customHeaders: '{"X-Trace":"kept"}',
    }, [{ role: 'user', content: 'test' }]);

    assert.equal(result.success, true);
    const headers = JSON.parse(capturedPayload.custom_include_headers);
    assert.equal(findHeader(headers, 'x-trace'), 'kept');
    assert.equal(findHeader(headers, 'x-opencode-session'), undefined);
});

test('invalid custom headers and unsupported OpenCode endpoints fail before fetch', async () => {
    let fetchCount = 0;
    const { client } = createClient(async () => {
        fetchCount += 1;
        return createResponse({});
    });

    assert.equal(client.validateCustomHeaders('{bad json').success, false);
    assert.equal(client.validateCustomHeaders('{"Cookie":"secret"}').success, false);
    assert.equal(client.isOfficialOpenCodeGoUrl('https://opencode.ai.evil.example/zen/go/v1'), false);

    const invalidHeaders = await client.generateWithCustom({
        ...openCodeConfig,
        customHeaders: '{bad json',
    }, [{ role: 'user', content: 'test' }]);
    assert.equal(invalidHeaders.success, false);

    const unsupportedEndpoint = await client.generateWithCustom({
        ...openCodeConfig,
        baseUrl: 'https://opencode.ai/zen/go/v1/responses',
    }, [{ role: 'user', content: 'test' }]);
    assert.equal(unsupportedEndpoint.success, false);
    assert.match(unsupportedEndpoint.error, /chat\/completions/);
    assert.equal(fetchCount, 0);
});

test('agent request preserves tool transcript and returns structured tool calls', async () => {
    const requests = [];
    const { client } = createClient(async (_url, init) => {
        requests.push(JSON.parse(init.body));
        return createResponse({
            choices: [{
                message: {
                    content: '',
                    tool_calls: [{
                        id: 'call-1',
                        type: 'function',
                        function: { name: 'read_state', arguments: '{}' },
                    }],
                },
            }],
        });
    });
    const tools = [{
        type: 'function',
        function: { name: 'read_state', description: 'read', parameters: { type: 'object', properties: {} } },
    }];
    const result = await client.requestAgentWithCustom({ ...openCodeConfig, stream: true }, [
        { role: 'system', content: 'director' },
        { role: 'assistant', content: '', tool_calls: [{ id: 'old', type: 'function', function: { name: 'read_state', arguments: '{}' } }] },
        { role: 'tool', tool_call_id: 'old', content: '{"ok":true}' },
    ], tools);

    assert.equal(result.success, true);
    assert.equal(result.toolCalls[0].function.name, 'read_state');
    assert.equal(requests[0].stream, false);
    assert.equal(requests[0].tool_choice, 'auto');
    assert.deepEqual(requests[0].tools, tools);
    assert.equal(requests[0].messages[1].tool_calls[0].id, 'old');
    assert.equal(requests[0].messages[2].role, 'tool');
    assert.equal(requests[0].messages[2].tool_call_id, 'old');
});

test('agent response accepts array-based assistant content', () => {
    const { client } = createClient(async () => createResponse({}));
    const result = client.parseAgentResponsePayload({
        choices: [{
            message: {
                content: [
                    { type: 'text', text: '<下轮导演卡>' },
                    { type: 'text', text: '推进支线。</下轮导演卡>' },
                ],
            },
        }],
    });

    assert.equal(result.success, true);
    assert.equal(result.text, '<下轮导演卡>推进支线。</下轮导演卡>');
    assert.equal(result.message.content, result.text);
});

test('fixed-pass custom agent requests force the output tool and do not retry empty responses', async () => {
    const requests = [];
    const { client } = createClient(async (_url, init) => {
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: '', tool_calls: [] } }] });
    });
    const toolChoice = { type: 'function', function: { name: 'yzm_story_submit_plan' } };
    const result = await client.requestAgentWithCustom(openCodeConfig, [{ role: 'user', content: 'draft' }], [{
        type: 'function', function: { name: 'yzm_story_submit_plan', parameters: { type: 'object', properties: {} } },
    }], { toolChoice, emptyResponseMaxRetries: 0 });

    assert.equal(result.success, false);
    assert.equal(requests.length, 1);
    assert.deepEqual(requests[0].tool_choice, toolChoice);
    assert.equal(requests[0].stream, false);
    assert.match(result.error, /未返回文本或工具调用/);
    assert.doesNotMatch(result.error, /已对空响应重试/);
});

test('fixed-pass Tavern requests preserve the output tool and zero-retry policy', async () => {
    const requests = [];
    const { client } = createClient(async (url, init) => {
        if (String(url).includes('/api/settings/get')) {
            return createResponse({ oai_settings: { chat_completion_source: 'openai', openai_model: 'test-model' } });
        }
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: '', tool_calls: [] } }] });
    });
    const toolChoice = { type: 'function', function: { name: 'yzm_story_submit_plan' } };
    const result = await client.requestAgentWithTavern([{ role: 'user', content: 'review' }], [{
        type: 'function', function: { name: 'yzm_story_submit_plan', parameters: { type: 'object', properties: {} } },
    }], { toolChoice, emptyResponseMaxRetries: 0 });

    assert.equal(result.success, false);
    assert.equal(requests.length, 1);
    assert.deepEqual(requests[0].tool_choice, toolChoice);
    assert.equal(requests[0].stream, false);
    assert.match(result.error, /未返回文本或工具调用/);
});

test('custom agent requests can use a tagged text contract without tools', async () => {
    const requests = [];
    const taggedText = '<剧情规划提交><下轮导演卡>推进。</下轮导演卡><导演账本>账本</导演账本><轨道B是否发生>否</轨道B是否发生><轨道B实际角色></轨道B实际角色><轨道B事件摘要></轨道B事件摘要></剧情规划提交>';
    const { client } = createClient(async (_url, init) => {
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: taggedText } }] });
    });
    const result = await client.requestAgentWithCustom(openCodeConfig, [{ role: 'user', content: 'draft' }], [], {
        emptyResponseMaxRetries: 0,
    });

    assert.equal(result.success, true);
    assert.equal(result.text, taggedText);
    assert.equal(Object.hasOwn(requests[0], 'tools'), false);
    assert.equal(Object.hasOwn(requests[0], 'tool_choice'), false);
});

test('Tavern agent requests can use a tagged text contract without tools', async () => {
    const requests = [];
    const taggedText = '<剧情规划提交><下轮导演卡>推进。</下轮导演卡><导演账本>账本</导演账本><轨道B是否发生>否</轨道B是否发生><轨道B实际角色></轨道B实际角色><轨道B事件摘要></轨道B事件摘要></剧情规划提交>';
    const { client } = createClient(async (url, init) => {
        if (String(url).includes('/api/settings/get')) {
            return createResponse({ oai_settings: { chat_completion_source: 'openai', openai_model: 'test-model' } });
        }
        requests.push(JSON.parse(init.body));
        return createResponse({ choices: [{ message: { content: taggedText } }] });
    });
    const result = await client.requestAgentWithTavern([{ role: 'user', content: 'review' }], [], {
        emptyResponseMaxRetries: 0,
    });

    assert.equal(result.success, true);
    assert.equal(result.text, taggedText);
    assert.equal(Object.hasOwn(requests[0], 'tools'), false);
    assert.equal(Object.hasOwn(requests[0], 'tool_choice'), false);
});

test('agent retries HTTP 200 empty responses with exponential backoff', async () => {
    const requests = [];
    const delays = [];
    const emptyResponse = {
        choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '', tool_calls: null } }],
        usage: { completion_tokens: 0, prompt_tokens: 7786, total_tokens: 7786 },
    };
    const { client } = createClient(async (_url, init) => {
        requests.push(JSON.parse(init.body));
        if (requests.length < 3) return createResponse(emptyResponse);
        return createResponse({
            choices: [{
                message: {
                    content: '',
                    tool_calls: [{
                        id: 'call-after-retry',
                        type: 'function',
                        function: { name: 'read_state', arguments: '{}' },
                    }],
                },
            }],
        });
    }, {
        setTimeout(callback, delay) {
            delays.push(delay);
            callback();
            return delays.length;
        },
        clearTimeout() {},
    });
    const tools = [{
        type: 'function',
        function: { name: 'read_state', description: 'read', parameters: { type: 'object', properties: {} } },
    }];

    const result = await client.requestAgentWithCustom(openCodeConfig, [
        { role: 'user', content: 'test empty response retry' },
    ], tools);

    assert.equal(result.success, true);
    assert.equal(result.toolCalls[0].function.name, 'read_state');
    assert.equal(requests.length, 3);
    assert.deepEqual(delays, [1000, 2000]);
});

test('agent stops after two HTTP 200 empty-response retries', async () => {
    let requestCount = 0;
    const delays = [];
    const { client } = createClient(async () => {
        requestCount += 1;
        return createResponse({
            choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '', tool_calls: null } }],
        });
    }, {
        setTimeout(callback, delay) {
            delays.push(delay);
            callback();
            return delays.length;
        },
        clearTimeout() {},
    });
    const tools = [{
        type: 'function',
        function: { name: 'read_state', description: 'read', parameters: { type: 'object', properties: {} } },
    }];

    const result = await client.requestAgentWithCustom(openCodeConfig, [
        { role: 'user', content: 'test exhausted retry' },
    ], tools);

    assert.equal(result.success, false);
    assert.equal(requestCount, 3);
    assert.deepEqual(delays, [1000, 2000]);
    assert.match(result.error, /HTTP 200 OK/);
    assert.match(result.error, /已对空响应重试 2 次/);
});

test('agent empty-response retry does not retry HTTP errors', async () => {
    let requestCount = 0;
    let delayCount = 0;
    const { client } = createClient(async () => {
        requestCount += 1;
        return createResponse('{"error":{"message":"rate limited"}}', {
            ok: false,
            status: 429,
            statusText: 'Too Many Requests',
        });
    }, {
        setTimeout() {
            delayCount += 1;
            return 1;
        },
        clearTimeout() {},
    });
    const tools = [{
        type: 'function',
        function: { name: 'read_state', description: 'read', parameters: { type: 'object', properties: {} } },
    }];

    const result = await client.requestAgentWithCustom(openCodeConfig, [
        { role: 'user', content: 'test non-empty HTTP error' },
    ], tools);

    assert.equal(result.success, false);
    assert.equal(requestCount, 1);
    assert.equal(delayCount, 0);
    assert.match(result.error, /HTTP 429 Too Many Requests/);
});

test('agent retries explicit Tavern DNS failures when transport retries are enabled', async () => {
    let requestCount = 0;
    const delays = [];
    const { client } = createClient(async () => {
        requestCount += 1;
        if (requestCount < 3) {
            return createResponse({
                error: {
                    message: 'request to https://api.aiyuzuki.com/v1/chat/completions failed, reason: getaddrinfo ENOTFOUND api.aiyuzuki.com',
                    code: 'ENOTFOUND',
                    erroredSysCall: 'getaddrinfo',
                },
            }, { ok: false, status: 502, statusText: 'Bad Gateway' });
        }
        return createResponse({ choices: [{ message: { content: '<下轮导演卡>恢复成功。</下轮导演卡>' } }] });
    }, {
        setTimeout(callback, delay) {
            delays.push(delay);
            callback();
            return delays.length;
        },
        clearTimeout() {},
    });

    const result = await client.requestAgentWithCustom(openCodeConfig, [
        { role: 'user', content: 'test DNS retry' },
    ], [], { emptyResponseMaxRetries: 0, transportErrorMaxRetries: 2 });

    assert.equal(result.success, true);
    assert.equal(requestCount, 3);
    assert.deepEqual(delays, [750, 1500]);
});

test('agent retries Tavern ECONNRESET failures before the TLS connection is established', async () => {
    let requestCount = 0;
    const delays = [];
    const { client } = createClient(async () => {
        requestCount += 1;
        if (requestCount < 3) {
            return createResponse({
                error: {
                    message: 'request to https://cpa.aiyuzuki.com/v1/chat/completions failed, reason: Client network socket disconnected before secure TLS connection was established',
                    type: 'system',
                    errno: 'ECONNRESET',
                    code: 'ECONNRESET',
                },
            }, { ok: false, status: 502, statusText: 'Bad Gateway' });
        }
        return createResponse({ choices: [{ message: { content: '<下轮导演卡>连接恢复。</下轮导演卡>' } }] });
    }, {
        setTimeout(callback, delay) {
            delays.push(delay);
            callback();
            return delays.length;
        },
        clearTimeout() {},
    });

    const result = await client.requestAgentWithCustom(openCodeConfig, [
        { role: 'user', content: 'test TLS connection reset retry' },
    ], [], { emptyResponseMaxRetries: 0, transportErrorMaxRetries: 2 });

    assert.equal(result.success, true);
    assert.equal(requestCount, 3);
    assert.deepEqual(delays, [750, 1500]);
});

test('agent transport retry ignores generic upstream HTTP failures', async () => {
    let requestCount = 0;
    let delayCount = 0;
    const { client } = createClient(async () => {
        requestCount += 1;
        return createResponse({ error: { message: 'upstream rejected the request' } }, {
            ok: false,
            status: 502,
            statusText: 'Bad Gateway',
        });
    }, {
        setTimeout() {
            delayCount += 1;
            return 1;
        },
        clearTimeout() {},
    });

    const result = await client.requestAgentWithCustom(openCodeConfig, [
        { role: 'user', content: 'test generic 502' },
    ], [], { emptyResponseMaxRetries: 0, transportErrorMaxRetries: 2 });

    assert.equal(result.success, false);
    assert.equal(requestCount, 1);
    assert.equal(delayCount, 0);
});

test('aborting during transport-error backoff cancels the retry', async () => {
    let requestCount = 0;
    let scheduledCallback;
    const controller = new AbortController();
    const { client } = createClient(async () => {
        requestCount += 1;
        return createResponse({
            error: {
                message: 'request failed, reason: getaddrinfo EAI_AGAIN api.example.com',
                code: 'EAI_AGAIN',
            },
        }, { ok: false, status: 502, statusText: 'Bad Gateway' });
    }, {
        setTimeout(callback) {
            scheduledCallback = callback;
            return 1;
        },
        clearTimeout() {},
    });

    const pending = client.requestAgentWithCustom(openCodeConfig, [
        { role: 'user', content: 'test abort during transport retry' },
    ], [], {
        signal: controller.signal,
        emptyResponseMaxRetries: 0,
        transportErrorMaxRetries: 2,
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(typeof scheduledCallback, 'function');
    controller.abort();
    const result = await pending;

    assert.equal(result.success, false);
    assert.equal(result.aborted, true);
    assert.equal(requestCount, 1);
});

test('aborting during empty-response backoff cancels the retry', async () => {
    let requestCount = 0;
    let scheduledCallback;
    const controller = new AbortController();
    const { client } = createClient(async () => {
        requestCount += 1;
        return createResponse({
            choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '', tool_calls: null } }],
        });
    }, {
        setTimeout(callback) {
            scheduledCallback = callback;
            return 1;
        },
        clearTimeout() {},
    });
    const tools = [{
        type: 'function',
        function: { name: 'read_state', description: 'read', parameters: { type: 'object', properties: {} } },
    }];

    const pending = client.requestAgentWithCustom(openCodeConfig, [
        { role: 'user', content: 'test abort during retry' },
    ], tools, { signal: controller.signal });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(typeof scheduledCallback, 'function');
    controller.abort();
    const result = await pending;

    assert.equal(result.success, false);
    assert.equal(result.aborted, true);
    assert.equal(requestCount, 1);
});

test('Command Code scopes automatic session headers to official chat requests', async () => {
    const requests = [];
    const { client, setSessionId: setChatId } = createClient(async (url, init) => {
        requests.push({ url, init });
        return createResponse({ choices: [{ message: { content: 'OK' } }] });
    });
    const send = baseUrl => client.generateWithCustom({
        ...openCodeConfig, provider: 'compatible', baseUrl
    }, [{ role: 'user', content: 'hi' }]);
    const base = 'https://api.commandcode.ai/provider/v1';
    await send(base);
    await send(base + '/chat/completions');
    setChatId('chat-b');
    await send(base);
    await send('https://api.commandcode.ai.example.org/provider/v1');
    const payloads = requests.map(request => JSON.parse(request.init.body));
    const ids = payloads.map(payload => JSON.parse(payload.custom_include_headers || '{}')['CommandCode-Session-Id']);
    assert.equal(payloads[1].custom_url, base);
    assert.match(ids[0], /^[a-f0-9-]{36}$/);
    assert.equal(ids[0], ids[1]);
    assert.ok(ids[2]);
    assert.notEqual(ids[0], ids[2]);
    assert.equal(ids[3], undefined);
});

(function () {
    'use strict';

    const YuzukiMemory = window.YuzukiMemory = window.YuzukiMemory || {};
    const REQUEST_TYPES = [
        '/api/backends/chat-completions/generate',
        '/v1/chat/completions',
        '/generate',
    ];
    const EXCLUDED_GENERATE_TYPES = ['/api/sd/', '/api/tts/', '/api/images/'];
    const STRUCTURED_CONTEXT_HEADERS = new Set([
        '【角色卡与用户卡信息】',
        '【全部启用表格（含总结）与向量召回】',
        '【导演账本与本轮核验信息】',
    ]);
    let lastRequestData = null;
    let lastPreviewRequestData = null;
    let lastStoryDirectorRequestData = null;
    let originalFetch = null;
    let originalXhrOpen = null;
    let originalXhrSend = null;
    let originalXhrSetRequestHeader = null;
    let activeChatRequestCount = 0;
    let lastChatRequestFinishedAt = 0;
    let generationEventsBound = false;
    let dryRunGenerationDepth = 0;
    let backgroundGenerationEventDepth = 0;
    let dryRunCaptureUntil = 0;
    let foregroundGenerationActive = false;
    let generationActivitySequence = 0;
    let foregroundGenerationSequence = 0;
    const jsGenerationStartedAt = new Map();
    let requestCaptureSequence = 0;
    let previewCaptureSequence = 0;
    let storyDirectorCaptureSequence = 0;
    const FETCH_WRAPPER_FLAG = '__yzmMemoryRequestProbeFetch';
    const FETCH_REGISTRATION_KEY = '__yzmMemoryRequestProbeFetchRegistration';
    const FETCH_INSTANCE_ID = Symbol('yzmMemoryRequestProbeInstance');
    // Some request monitors preserve themselves with a fetch accessor. A request
    // can then re-enter an older Yuzuki wrapper through that monitor's delegate.
    // Global symbols let wrappers from an older plugin instance recognize work
    // already completed by the current instance.
    const FETCH_PROCESSED_FLAG = Symbol.for('yzmMemoryRequestProcessed');
    const FETCH_PREVIEW_FLAG = Symbol.for('yzmMemoryRequestPreview');
    const FETCH_FINAL_CAPTURED_FLAG = Symbol.for('yzmMemoryRequestFinalCaptured');
    const TRANSPORT_MESSAGE_METADATA_KEYS = new Set([
        'isGaigaiData',
        'isGaigaiPrompt',
        'isGaigaiVector',
        'isYuzukiVector',
        'isYuzukiTimedPrompt',
        'isYuzukiStoryDirector',
        'yzmMemoryInjectionType',
        'yzmMemoryTableId',
        'yzmMemorySummaryId',
        'yzmMemoryInternal',
        'gaigaiPhoneSignal',
        'isPhoneMessage',
        'isMusicMessage',
        'isVirtualPhoneApiCall',
        'character_profile',
        '_yzmDelete',
    ]);
    const TRANSPORT_BODY_METADATA_KEYS = new Set([
        'gaigaiPhoneSignal',
        'isPhoneMessage',
        'isVirtualPhoneApiCall',
    ]);
    const TRANSPORT_METADATA_KEY_PREFIXES = [
        'yzm',
        'isGaigai',
        'isYuzuki',
        '_yzm',
    ];
    const processedRequestInputs = typeof WeakSet === 'function' ? new WeakSet() : null;
    const previewRequestInputs = typeof WeakSet === 'function' ? new WeakSet() : null;
    const finalCapturedRequestInputs = typeof WeakSet === 'function' ? new WeakSet() : null;

    function clone(value) {
        try {
            return structuredClone(value);
        } catch (error) {
            return JSON.parse(JSON.stringify(value));
        }
    }

    function isPhoneInternalRequest(options = {}) {
        if (options.stPhoneInternalApi === true || options.yzmMemoryInternalApi === true) return true;
        const headers = options.headers;
        if (!headers) return false;
        if (typeof Headers !== 'undefined' && headers instanceof Headers) {
            return headers.get('X-ST-Phone-Internal-API') === '1' || headers.get('X-Yuzuki-Memory-Internal-API') === '1';
        }
        if (Array.isArray(headers)) {
            return headers.some(([key, value]) => (
                ['x-st-phone-internal-api', 'x-yuzuki-memory-internal-api'].includes(String(key || '').toLowerCase())
                && String(value) === '1'
            ));
        }
        if (typeof headers === 'object') {
            return Object.entries(headers).some(([key, value]) => (
                ['x-st-phone-internal-api', 'x-yuzuki-memory-internal-api'].includes(String(key || '').toLowerCase())
                && String(value) === '1'
            ));
        }
        return false;
    }

    function isTextGenerationRequest(url, options) {
        if (!url || isPhoneInternalRequest(options)) return false;
        if (url.includes('xiaomimimo.com')) return false;
        if (url.includes('/generate') && EXCLUDED_GENERATE_TYPES.some((entry) => url.includes(entry))) return false;
        return REQUEST_TYPES.some((entry) => url.includes(entry));
    }

    function isExternalTextGenerationRequest(url, options) {
        return isTextGenerationRequest(url, options) && !isPhoneInternalRequest(options);
    }

    function getContext() {
        try {
            return typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function'
                ? SillyTavern.getContext()
                : null;
        } catch (_error) {
            return null;
        }
    }

    function markChatRequestStarted() {
        activeChatRequestCount += 1;
        window.yzmMemoryChatRequestActiveCount = activeChatRequestCount;
    }

    function markChatRequestFinished() {
        activeChatRequestCount = Math.max(0, activeChatRequestCount - 1);
        lastChatRequestFinishedAt = Date.now();
        window.yzmMemoryChatRequestActiveCount = activeChatRequestCount;
        window.yzmMemoryLastChatRequestFinishedAt = lastChatRequestFinishedAt;
    }

    function markDryRunGenerationStarted() {
        dryRunGenerationDepth += 1;
        dryRunCaptureUntil = Date.now() + 15000;
    }

    function markDryRunGenerationFinished() {
        dryRunGenerationDepth = Math.max(0, dryRunGenerationDepth - 1);
        dryRunCaptureUntil = Date.now() + 1200;
    }

    function isDryRunGenerationActive() {
        return dryRunGenerationDepth > 0 || Date.now() < dryRunCaptureUntil;
    }

    function isDryRunGenerationEvent(args = []) {
        return args[2] === true
            || args.some((arg) => arg?.dry_run === true || arg?.dryRun === true || arg?.isDryRun === true);
    }

    function markJsGenerationStarted(generationId) {
        const id = String(generationId || `anonymous-${Date.now()}`);
        jsGenerationStartedAt.set(id, {
            sequence: ++generationActivitySequence,
            startedAt: Date.now(),
        });
    }

    function markJsGenerationFinished(_result, generationId) {
        if (generationId !== undefined && generationId !== null) {
            jsGenerationStartedAt.delete(String(generationId));
            return;
        }
        jsGenerationStartedAt.clear();
    }

    function hasNewerJsGeneration() {
        const cutoff = Date.now() - 120000;
        let latestSequence = 0;
        jsGenerationStartedAt.forEach((entry, id) => {
            if (entry.startedAt < cutoff) jsGenerationStartedAt.delete(id);
            else latestSequence = Math.max(latestSequence, entry.sequence);
        });
        return latestSequence >= foregroundGenerationSequence && latestSequence > 0;
    }

    function bindGenerationEvents() {
        if (generationEventsBound) return;
        const context = getContext();
        const eventSource = context?.eventSource || window.eventSource;
        const eventTypes = context?.eventTypes || context?.event_types || window.event_types;
        if (!eventSource || typeof eventSource.on !== 'function') return;
        const startedEvent = eventTypes?.GENERATION_STARTED || 'generation_started';
        const stoppedEvent = eventTypes?.GENERATION_STOPPED || 'generation_stopped';
        const endedEvent = eventTypes?.GENERATION_ENDED || 'generation_ended';
        generationEventsBound = true;
        eventSource.on(startedEvent, (...args) => {
            if (isDryRunGenerationEvent(args)) {
                markDryRunGenerationStarted();
                return;
            }
            const generationType = String(args[0] || '').toLowerCase();
            if (generationType === 'quiet') {
                backgroundGenerationEventDepth += 1;
                return;
            }
            foregroundGenerationActive = true;
            foregroundGenerationSequence = ++generationActivitySequence;
        });
        eventSource.on(endedEvent, () => {
            if (dryRunGenerationDepth > 0) {
                markDryRunGenerationFinished();
                return;
            }
            if (backgroundGenerationEventDepth > 0) {
                backgroundGenerationEventDepth -= 1;
                return;
            }
            foregroundGenerationActive = false;
        });
        eventSource.on(stoppedEvent, () => {
            dryRunGenerationDepth = 0;
            backgroundGenerationEventDepth = 0;
            dryRunCaptureUntil = 0;
            foregroundGenerationActive = false;
        });
        [...new Set([eventTypes?.MESSAGE_RECEIVED, 'message_received'].filter(Boolean))].forEach((eventName) => {
            eventSource.on(eventName, () => {
                foregroundGenerationActive = false;
            });
        });
        eventSource.on('js_generation_started', markJsGenerationStarted);
        eventSource.on('js_generation_ended', markJsGenerationFinished);
    }

    function getRequestArray(body) {
        return getRequestArrays(body)[0] || null;
    }

    function extractPhoneSignalFromMessages(messages) {
        if (!Array.isArray(messages)) return null;
        for (let index = messages.length - 1; index >= 0; index -= 1) {
            const message = messages[index];
            if (message?.gaigaiPhoneSignal && typeof message.gaigaiPhoneSignal === 'object') {
                return message.gaigaiPhoneSignal;
            }
        }
        return null;
    }

    function extractPhoneSignalFromNode(node, seen = new Set()) {
        if (!node || typeof node !== 'object' || seen.has(node)) return null;
        seen.add(node);
        if (node.gaigaiPhoneSignal && typeof node.gaigaiPhoneSignal === 'object') return node.gaigaiPhoneSignal;
        if (Array.isArray(node)) {
            for (const item of node) {
                const signal = extractPhoneSignalFromNode(item, seen);
                if (signal) return signal;
            }
            return null;
        }
        for (const value of Object.values(node)) {
            const signal = extractPhoneSignalFromNode(value, seen);
            if (signal) return signal;
        }
        return null;
    }

    function normalizePhoneMemoryPermissions(signal) {
        if (!signal || typeof signal !== 'object') return null;
        return {
            allowSummary: signal.allowSummary !== false,
            allowTable: signal.allowTable !== false,
            allowVector: signal.allowVector !== false,
            allowPrompt: signal.allowPrompt !== false,
        };
    }

    function getPhoneMemoryPermissions(body) {
        const requestSignal = getRequestArrays(body)
            .map((target) => extractPhoneSignalFromMessages(target.items))
            .find(Boolean);
        const signal = requestSignal
            || extractPhoneSignalFromNode(body)
            || lastRequestData?.phonePermissions;
        return normalizePhoneMemoryPermissions(signal);
    }

    function getRequestArrays(body) {
        if (!body || typeof body !== 'object') return [];
        const targets = [];
        const seen = new Set();
        [
            ['messages', body.messages],
            ['chat', body.chat],
            ['prompt', body.prompt],
            ['contents', body.contents],
        ].forEach(([key, items]) => {
            if (!Array.isArray(items) || seen.has(items)) return;
            seen.add(items);
            targets.push({ key, items });
        });
        return targets;
    }

    function isTransportMetadataKey(key, exactKeys) {
        return exactKeys.has(key)
            || TRANSPORT_METADATA_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
    }

    function stripTransportMessageMetadata(body) {
        let removed = 0;
        if (body && typeof body === 'object' && !Array.isArray(body)) {
            Object.keys(body).forEach((key) => {
                if (!isTransportMetadataKey(key, TRANSPORT_BODY_METADATA_KEYS)) return;
                delete body[key];
                removed += 1;
            });
        }
        getRequestArrays(body).forEach((target) => {
            target.items.forEach((message) => {
                if (!message || typeof message !== 'object' || Array.isArray(message)) return;
                const isPhonePluginMessage = message.isPhoneMessage === true
                    || message.isMusicMessage === true
                    || message.isVirtualPhoneApiCall === true
                    || !!message.gaigaiPhoneSignal;
                Object.keys(message).forEach((key) => {
                    if (!isTransportMetadataKey(key, TRANSPORT_MESSAGE_METADATA_KEYS)) return;
                    delete message[key];
                    removed += 1;
                });
                if (isPhonePluginMessage && Object.prototype.hasOwnProperty.call(message, 'identifier')) {
                    delete message.identifier;
                    removed += 1;
                }
            });
        });
        return removed;
    }

    function sanitizeTransportBodyText(bodyText) {
        if (typeof bodyText !== 'string' || !bodyText.trim()) {
            return { bodyText, removed: 0, parsed: false };
        }
        try {
            const body = JSON.parse(bodyText);
            const removed = stripTransportMessageMetadata(body);
            return {
                bodyText: removed > 0 ? JSON.stringify(body) : bodyText,
                removed,
                parsed: true,
            };
        } catch (error) {
            return { bodyText, removed: 0, parsed: false, error };
        }
    }

    function resolvePromptReadyChat(input) {
        if (Array.isArray(input)) return { chat: input, data: null };
        const data = input?.detail && typeof input.detail === 'object' ? input.detail : input;
        if (Array.isArray(data?.chat)) return { chat: data.chat, data };
        if (Array.isArray(data?.messages)) return { chat: data.messages, data };
        if (Array.isArray(data?.prompt)) return { chat: data.prompt, data };
        if (Array.isArray(data?.contents)) return { chat: data.contents, data };
        return { chat: null, data };
    }

    function isPromptReadyDryRun(input) {
        const data = input?.detail && typeof input.detail === 'object' ? input.detail : input;
        return !!(data?.dryRun || data?.dry_run || data?.isDryRun || data?.quiet || data?.bg || data?.no_update);
    }

    function getMessageText(message) {
        if (!message || typeof message !== 'object') return String(message || '');
        const swipeId = Number(message.swipe_id ?? 0);
        if (Array.isArray(message.swipes) && message.swipes.length > swipeId) return String(message.swipes[swipeId] || '');
        if (typeof message.content === 'string') return message.content;
        if (typeof message.mes === 'string') return message.mes;
        if (typeof message.text === 'string') return message.text;
        if (Array.isArray(message.parts)) {
            return message.parts.map((part) => typeof part?.text === 'string' ? part.text : '').filter(Boolean).join('\n');
        }
        if (Array.isArray(message.content)) {
            return message.content.map((part) => {
                if (typeof part === 'string') return part;
                if (typeof part?.text === 'string') return part.text;
                return '';
            }).filter(Boolean).join('\n');
        }
        return JSON.stringify(message, null, 2);
    }

    function getMessageRoleKind(message) {
        const role = String(message?.role || '').toLowerCase();
        if (message?.is_user === true || role === 'user' || role === 'human') return 'user';
        if (message?.is_user === false || role === 'assistant' || role === 'model' || role === 'ai') return 'assistant';
        return '';
    }

    function normalizeMessageMatchText(text) {
        return String(text || '')
            .replace(/\r\n/g, '\n')
            .replace(/[ \t]+\n/g, '\n')
            .trim();
    }

    function getMessageMatchSignature(message) {
        const role = getMessageRoleKind(message);
        const text = normalizeMessageMatchText(getMessageText(message));
        return role && text ? `${role}\n${text}` : '';
    }

    function getSignatureMatchText(signature) {
        const value = String(signature || '');
        const separatorIndex = value.indexOf('\n');
        return separatorIndex >= 0 ? value.slice(separatorIndex + 1) : '';
    }

    function hasRelaxedRequestContextTextMatch(message, contextEntry) {
        if (getMessageRoleKind(message) !== contextEntry?.role) return false;
        const requestText = normalizeMessageMatchText(getMessageText(message)).replace(/\s+/g, '');
        const contextText = normalizeMessageMatchText(getSignatureMatchText(contextEntry?.signature)).replace(/\s+/g, '');
        if (!requestText || !contextText) return false;
        if (requestText === contextText) return true;

        const shorter = requestText.length <= contextText.length ? requestText : contextText;
        const longer = requestText.length <= contextText.length ? contextText : requestText;
        if (shorter.length < 48) return false;
        const sampleLength = Math.min(64, Math.max(24, Math.floor(shorter.length / 8)));
        const offsets = [
            0,
            Math.max(0, Math.floor((shorter.length - sampleLength) / 2)),
            Math.max(0, shorter.length - sampleLength),
        ];
        const matchedSamples = offsets.reduce((count, offset) => (
            longer.includes(shorter.slice(offset, offset + sampleLength)) ? count + 1 : count
        ), 0);
        return matchedSamples >= 2;
    }

    function isPluginLikeRequestMessage(message) {
        return !!(
            message?.isGaigaiData
            || message?.isGaigaiPrompt
            || message?.isGaigaiVector
            || message?.isYuzukiVector
            || message?.isYuzukiTimedPrompt
            || message?.yzmMemoryInternal
            || message?.gaigaiPhoneSignal
            || message?.yzmMemoryInjectionType
            || message?.isPhoneMessage
            || message?.isMusicMessage
            || message?.isVirtualPhoneApiCall
        );
    }

    function isContextDialogueMessage(message) {
        if (!message || typeof message !== 'object') return false;
        if (isPluginLikeRequestMessage(message)) return false;
        const role = String(message.role || '').toLowerCase();
        if (role === 'system' || role === 'tool' || role === 'function') return false;
        if (message.is_user === true || message.is_user === false) return true;
        return role === 'user' || role === 'assistant' || role === 'model' || role === 'human';
    }

    function isHiddenContextMessage(message) {
        return !!(
            message
            && message.is_system === true
            && isContextDialogueMessage(message)
        );
    }

    function getActiveRequestFloorLimit() {
        try {
            const settings = YuzukiMemory.FloorHider?.loadSettings?.();
            if (!settings?.hideFloorsEnabled) return null;
            const keepFloors = Number(settings.hiddenFloorCount);
            return {
                keepFloors: Number.isFinite(keepFloors) ? Math.max(0, Math.round(keepFloors)) : 0,
                keepFirstFloorVisible: settings.keepFirstFloorVisible === true,
            };
        } catch (_error) {
            return null;
        }
    }

    function getHiddenContextInfo() {
        const contextItems = getContextChatItems();
        const dialogue = [];
        contextItems.forEach((message, index) => {
            if (!isContextDialogueMessage(message)) return;
            dialogue.push({
                index,
                role: getMessageRoleKind(message),
                signature: getMessageMatchSignature(message),
                hidden: isHiddenContextMessage(message),
            });
        });
        return {
            dialogue,
            floorLimit: getActiveRequestFloorLimit(),
        };
    }

    function isRequestDialogueMessage(message) {
        if (!message || typeof message !== 'object') return false;
        if (isPluginLikeRequestMessage(message)) return false;
        return !!getMessageRoleKind(message);
    }

    function isRequestFloorMatchCandidate(message) {
        if (!isRequestDialogueMessage(message)) return false;
        const role = String(message?.role || '').toLowerCase();
        const name = String(message?.name || message?.identifier || '').toLowerCase();
        if (role === 'system' || role === 'tool' || role === 'function' || name === 'system') return false;
        if (message?.is_system_prompt === true) return false;
        if (message?.is_system === true
            && message?.is_user !== true
            && message?.is_user !== false
            && message?.is_yzm_hidden_floor !== true) {
            return false;
        }
        return !isMemoryAnchorRequestMessage(message);
    }

    function getRequestTailFloorInfo(targetItems, contextDialogue) {
        const info = {
            pendingUserIndex: -1,
            ignoredIndexes: new Set(),
        };
        const latestContextEntry = contextDialogue[contextDialogue.length - 1];
        if (!latestContextEntry?.role) return info;

        const trailingAssistantIndexes = [];
        for (let index = targetItems.length - 1; index >= 0; index -= 1) {
            const item = targetItems[index];
            if (!isRequestFloorMatchCandidate(item)) continue;
            const role = getMessageRoleKind(item);
            if (role === 'assistant') {
                if (latestContextEntry.role === 'assistant'
                    && getMessageMatchSignature(item) === latestContextEntry.signature) {
                    return info;
                }
                trailingAssistantIndexes.push(index);
                continue;
            }
            if (role !== 'user') return info;

            trailingAssistantIndexes.forEach((assistantIndex) => info.ignoredIndexes.add(assistantIndex));
            if (latestContextEntry.role === 'assistant' && isLikelyPendingUserFloor(item)) {
                info.pendingUserIndex = index;
            }
            return info;
        }
        return info;
    }

    function getRequestContextMatches(targetItems, contextDialogue) {
        const matches = new Map();
        if (!Array.isArray(targetItems) || !targetItems.length || !Array.isArray(contextDialogue) || !contextDialogue.length) {
            return matches;
        }

        const tailFloorInfo = getRequestTailFloorInfo(targetItems, contextDialogue);
        const pendingUserCandidateIndex = tailFloorInfo.pendingUserIndex;
        const signaturePositions = new Map();
        contextDialogue.forEach((entry, dialogueIndex) => {
            const signature = String(entry?.signature || '');
            if (!signature) return;
            const positions = signaturePositions.get(signature) || [];
            positions.push(dialogueIndex);
            signaturePositions.set(signature, positions);
        });
        if (!signaturePositions.size) return matches;

        const signatureCursors = new Map();
        let contextCursor = contextDialogue.length - 1;
        for (let requestIndex = targetItems.length - 1; requestIndex >= 0; requestIndex -= 1) {
            const item = targetItems[requestIndex];
            if (requestIndex === pendingUserCandidateIndex || tailFloorInfo.ignoredIndexes.has(requestIndex)) continue;
            if (!isRequestDialogueMessage(item)) continue;
            const signature = getMessageMatchSignature(item);
            const positions = signaturePositions.get(signature);
            if (!positions?.length) continue;

            let positionCursor = signatureCursors.has(signature)
                ? signatureCursors.get(signature)
                : positions.length - 1;
            while (positionCursor >= 0 && positions[positionCursor] > contextCursor) positionCursor -= 1;
            if (positionCursor < 0) {
                signatureCursors.set(signature, -1);
                continue;
            }

            const matchedDialogueIndex = positions[positionCursor];
            matches.set(requestIndex, matchedDialogueIndex);
            signatureCursors.set(signature, positionCursor - 1);
            contextCursor = matchedDialogueIndex - 1;
        }

        if (!matches.size) return matches;

        const exactAnchors = [...matches.entries()]
            .map(([requestIndex, dialogueIndex]) => ({ requestIndex, dialogueIndex }))
            .sort((left, right) => left.requestIndex - right.requestIndex);
        const anchors = [
            { requestIndex: -1, dialogueIndex: -1 },
            ...exactAnchors,
            { requestIndex: targetItems.length, dialogueIndex: contextDialogue.length },
        ];

        for (let anchorIndex = 1; anchorIndex < anchors.length; anchorIndex += 1) {
            const left = anchors[anchorIndex - 1];
            const right = anchors[anchorIndex];
            if (right.requestIndex <= left.requestIndex || right.dialogueIndex <= left.dialogueIndex) continue;

            const requestIndexes = [];
            for (let index = left.requestIndex + 1; index < right.requestIndex; index += 1) {
                if (index === pendingUserCandidateIndex || tailFloorInfo.ignoredIndexes.has(index)) continue;
                if (!matches.has(index) && isRequestFloorMatchCandidate(targetItems[index])) requestIndexes.push(index);
            }
            let dialogueIndexes = [];
            for (let index = left.dialogueIndex + 1; index < right.dialogueIndex; index += 1) {
                dialogueIndexes.push(index);
            }
            const isOpenPrefix = left.requestIndex < 0 && left.dialogueIndex < 0;
            if (isOpenPrefix && requestIndexes.length < dialogueIndexes.length) {
                // SillyTavern can omit a long hidden prefix while retaining a transformed boundary message.
                dialogueIndexes = dialogueIndexes.slice(-requestIndexes.length);
                const textsAlign = requestIndexes.every((requestIndex, offset) => (
                    hasRelaxedRequestContextTextMatch(
                        targetItems[requestIndex],
                        contextDialogue[dialogueIndexes[offset]],
                    )
                ));
                if (!textsAlign) continue;
            }
            if (!requestIndexes.length || requestIndexes.length !== dialogueIndexes.length) continue;

            const rolesAlign = requestIndexes.every((requestIndex, offset) => (
                getMessageRoleKind(targetItems[requestIndex]) === contextDialogue[dialogueIndexes[offset]]?.role
            ));
            if (!rolesAlign) continue;

            requestIndexes.forEach((requestIndex, offset) => {
                matches.set(requestIndex, dialogueIndexes[offset]);
            });
        }
        return matches;
    }

    function getHiddenRequestIndexesByContext(targetItems, contextDialogue) {
        const hiddenIndexes = new Set();
        getRequestContextMatches(targetItems, contextDialogue).forEach((dialogueIndex, requestIndex) => {
            if (contextDialogue[dialogueIndex]?.hidden) hiddenIndexes.add(requestIndex);
        });
        return hiddenIndexes;
    }

    function isMemoryAnchorRequestMessage(message) {
        const text = getMessageText(message).trim();
        return /\{\{\s*(?:MEMORY(?:_[^}\s]+)?|VECTOR_MEMORY)\s*\}\}/i.test(text);
    }

    function isLikelyPendingUserFloor(message) {
        if (!isRequestDialogueMessage(message) || getMessageRoleKind(message) !== 'user') return false;
        if (isSystemLikeMessage(message) || message?.is_yzm_hidden_floor === true) return false;
        return !!getMessageText(message).trim() && !isMemoryAnchorRequestMessage(message);
    }

    function getPendingUserFloorIndex(targetItems, contextMatches, contextDialogue) {
        const tailFloorInfo = getRequestTailFloorInfo(targetItems, contextDialogue);
        if (tailFloorInfo.pendingUserIndex >= 0 && !contextMatches.has(tailFloorInfo.pendingUserIndex)) {
            return tailFloorInfo.pendingUserIndex;
        }

        let latestMatchedRequestIndex = -1;
        contextMatches.forEach((_dialogueIndex, requestIndex) => {
            latestMatchedRequestIndex = Math.max(latestMatchedRequestIndex, requestIndex);
        });
        for (let index = targetItems.length - 1; index > latestMatchedRequestIndex; index -= 1) {
            if (tailFloorInfo.ignoredIndexes.has(index)) continue;
            const item = targetItems[index];
            if (!isRequestFloorMatchCandidate(item)) continue;
            return isLikelyPendingUserFloor(item) ? index : -1;
        }
        return -1;
    }

    function markContextFloorsInBody(body, hiddenInfo = {}) {
        const contextDialogue = Array.isArray(hiddenInfo?.dialogue) ? hiddenInfo.dialogue : [];
        if (!contextDialogue.length) return { matched: 0, pending: 0 };

        let matched = 0;
        let pending = 0;
        getRequestArrays(body).forEach((target) => {
            const contextMatches = getRequestContextMatches(target.items, contextDialogue);
            contextMatches.forEach((dialogueIndex, requestIndex) => {
                const contextEntry = contextDialogue[dialogueIndex];
                const message = target.items[requestIndex];
                if (!contextEntry || !message || typeof message !== 'object') return;
                message.yzmContextFloorId = `context:${contextEntry.index}`;
                message.yzmContextFloorHidden = contextEntry.hidden === true;
                message.yzmContextFloorFirst = contextEntry.index === 0;
                matched += 1;
            });

            if (!hiddenInfo?.floorLimit) return;
            const pendingIndex = getPendingUserFloorIndex(target.items, contextMatches, contextDialogue);
            if (pendingIndex < 0) return;
            target.items[pendingIndex].yzmContextFloorId = 'pending:current-user';
            target.items[pendingIndex].yzmContextFloorHidden = false;
            target.items[pendingIndex].yzmContextFloorFirst = false;
            pending += 1;
        });
        return { matched, pending };
    }

    function getHiddenRequestIndexesByFloorLimit(targetItems, floorLimit) {
        const hiddenIndexes = new Set();
        if (!Array.isArray(targetItems) || !targetItems.length || !floorLimit) return hiddenIndexes;

        const floorOrder = [];
        const floorGroups = new Map();
        targetItems.forEach((item, index) => {
            const floorId = typeof item?.yzmContextFloorId === 'string' ? item.yzmContextFloorId : '';
            if (!floorId) {
                if (item?.is_yzm_hidden_floor === true) hiddenIndexes.add(index);
                return;
            }
            if (!floorGroups.has(floorId)) {
                floorOrder.push(floorId);
                floorGroups.set(floorId, {
                    hidden: false,
                    first: false,
                });
            }
            const group = floorGroups.get(floorId);
            group.hidden = group.hidden || item?.yzmContextFloorHidden === true;
            group.first = group.first || item?.yzmContextFloorFirst === true;
        });

        const removedFloorIds = new Set(
            floorOrder.filter((floorId) => floorGroups.get(floorId)?.hidden === true),
        );
        const keepFloors = Math.max(0, Math.round(Number(floorLimit.keepFloors) || 0));
        const removableFloorIds = floorOrder.filter((floorId) => {
            const group = floorGroups.get(floorId);
            if (!group || group.hidden) return false;
            return !(floorLimit.keepFirstFloorVisible === true && group.first);
        });
        const excessCount = Math.max(0, removableFloorIds.length - keepFloors);
        removableFloorIds.slice(0, excessCount).forEach((floorId) => removedFloorIds.add(floorId));
        targetItems.forEach((item, index) => {
            if (removedFloorIds.has(item?.yzmContextFloorId)) hiddenIndexes.add(index);
        });
        return hiddenIndexes;
    }

    function removeHiddenMessagesFromBody(body, hiddenInfo = {}) {
        const targets = getRequestArrays(body);
        if (!targets.length) return body;
        const info = hiddenInfo && typeof hiddenInfo === 'object' ? hiddenInfo : {};
        const contextDialogue = Array.isArray(info.dialogue) ? info.dialogue : [];
        const floorLimit = info.floorLimit && typeof info.floorLimit === 'object' ? info.floorLimit : null;
        if (!floorLimit && !contextDialogue.some((entry) => entry?.hidden)) return body;
        let removed = 0;
        targets.forEach((target) => {
            const hiddenIndexes = getHiddenRequestIndexesByContext(target.items, contextDialogue);
            if (floorLimit) {
                getHiddenRequestIndexesByFloorLimit(target.items, floorLimit)
                    .forEach((index) => hiddenIndexes.add(index));
            }
            const kept = target.items.filter((item, index) => {
                const shouldRemove = hiddenIndexes.has(index)
                    || item?.yzmContextFloorHidden === true
                    || item?.is_yzm_hidden_floor === true;
                if (shouldRemove) removed += 1;
                return !shouldRemove;
            });
            target.items.splice(0, target.items.length, ...kept);
        });
        if (removed > 0) {
            console.info('[yuzuki-Memory] hidden context messages removed from final request.', {
                removed,
                hiddenContextMessages: contextDialogue.filter((entry) => entry?.hidden).length,
                keepFloors: floorLimit?.keepFloors,
                keepFirstFloorVisible: floorLimit?.keepFirstFloorVisible,
                mode: floorLimit ? 'marked-context-floor-limit' : 'context-signature-alignment',
            });
        }
        return body;
    }

    function isSystemLikeMessage(message) {
        const role = String(message?.role || '').toLowerCase();
        const name = String(message?.name || message?.identifier || '').toLowerCase();
        return role === 'system'
            || role === 'tool'
            || role === 'function'
            || name === 'system'
            || message?.is_system === true
            || message?.is_system_prompt === true
            || message?.isYuzukiVector === true
            || message?.isGaigaiVector === true;
    }

    function getContextChatItems() {
        try {
            const context = typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function'
                ? SillyTavern.getContext()
                : null;
            return Array.isArray(context?.chat) ? context.chat : [];
        } catch (_error) {
            return [];
        }
    }

    function extractSearchText(body) {
        const settings = YuzukiMemory.EmbeddingClient?.loadSettings?.() || {};
        const depth = Math.max(1, Math.round(Number(settings.contextDepth) || 2));
        const contextItems = getContextChatItems();
        const requestItems = getRequestArrays(body).flatMap((target) => target.items || []);
        const hasContextItems = Array.isArray(contextItems) && contextItems.length > 0;
        const items = hasContextItems ? contextItems : requestItems;
        const source = hasContextItems ? 'ctx.chat' : 'requestBody(fallback)';
        if (!items.length) return '';
        const collected = [];
        for (let index = items.length - 1; index >= 0 && collected.length < depth; index -= 1) {
            const item = items[index];
            if (isSystemLikeMessage(item)) continue;
            const roleKind = getMessageRoleKind(item);
            if (!roleKind) continue;
            const rawText = getMessageText(item).trim();
            const text = typeof YuzukiMemory.TaskRunner?.filterContentByTags === 'function'
                ? YuzukiMemory.TaskRunner.filterContentByTags(rawText).trim()
                : rawText;
            if (text) collected.unshift(text);
        }
        console.info('[yuzuki-Memory Vector] 检索上下文收集', {
            source,
            contextMessages: contextItems.length,
            requestMessages: requestItems.length,
            collected: collected.length,
            depth,
        });
        return collected.join('\n');
    }

    function logVectorInfo(message, detail = null, level = 'info') {
        const method = level === 'warn' ? 'warn' : 'info';
        if (detail === null || detail === undefined) {
            console[method](`[yuzuki-Memory Vector] ${message}`);
        } else {
            console[method](`[yuzuki-Memory Vector] ${message}`, detail);
        }
    }

    function compactCharacterProfileChunk(text = '') {
        const source = String(text || '').trim();
        if (!source) return '';
        if (!source.includes('\n')) return source.startsWith('- ') ? source : `- ${source}`;
        const titleMatch = source.match(/^【角色档案[:：]([^】]+)】/m);
        const titleName = String(titleMatch?.[1] || '').trim();
        const rawParts = source
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => line.replace(/^[-•]\s*/, '').trim())
            .filter((line) => !/^【角色档案[:：][^】]+】$/.test(line))
            .filter(Boolean);
        const hasName = rawParts.some((part) => /^角色名\s*[:：]/.test(part));
        const parts = titleName && !hasName ? [`角色名: ${titleName}`, ...rawParts] : rawParts;
        return parts.length ? `- ${parts.join('；')}` : '';
    }

    function compactItemTrackingChunk(text = '') {
        const source = String(text || '').trim();
        if (!source) return '';
        if (!source.includes('\n')) return source.startsWith('- ') ? source : `- ${source}`;
        const titleMatch = source.match(/^【物品追踪[:：]([^】]+)】/m);
        const titleName = String(titleMatch?.[1] || '').trim();
        const rawParts = source
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => line.replace(/^[-•]\s*/, '').trim())
            .filter((line) => !/^【物品追踪[:：][^】]+】$/.test(line))
            .filter(Boolean);
        const hasName = rawParts.some((part) => /^物品名称\s*[:：]/.test(part));
        const parts = titleName && !hasName ? [`物品名称: ${titleName}`, ...rawParts] : rawParts;
        return parts.length ? `- ${parts.join('；')}` : '';
    }

    function compactWorldSettingChunk(text = '') {
        const source = String(text || '').trim();
        if (!source) return '';
        if (!source.includes('\n')) return source.startsWith('- ') ? source : `- ${source}`;
        const rawParts = source
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => line.replace(/^[-•]\s*/, '').trim())
            .filter((line) => !/^【世界设定[:：][^】]+】$/.test(line))
            .filter(Boolean);
        return rawParts.length ? `- ${rawParts.join('；')}` : '';
    }

    async function getVectorInjectionText(body) {
        const store = YuzukiMemory.VectorStore;
        const client = YuzukiMemory.EmbeddingClient;
        if (!store || !client?.loadSettings) {
            logVectorInfo('跳过：向量模块未加载', null, 'warn');
            return '';
        }
        const settings = client.loadSettings();
        if (!settings.enabled) {
            logVectorInfo('跳过：新版向量召回未启用');
            return '';
        }
        const activeBooks = typeof store.getActiveBooks === 'function' ? store.getActiveBooks() : [];
        if (!activeBooks.length) {
            logVectorInfo('跳过：当前会话未绑定向量书');
            return '';
        }
        const query = extractSearchText(body);
        if (!query) {
            logVectorInfo('跳过：没有可用于检索的聊天上下文');
            return '';
        }
        try {
            const rerankSettings = YuzukiMemory.RerankClient?.loadSettings?.() || { enabled: false };
            logVectorInfo('开始检索', {
                activeBooks: activeBooks.length,
                queryLength: query.length,
                threshold: settings.threshold,
                recallLimit: settings.recallLimit,
                summaryRecallLimit: settings.summaryRecallLimit,
                rerank: rerankSettings.enabled === true,
            });
            const characterBookIds = typeof store.getActiveBooksByKind === 'function'
                ? store.getActiveBooksByKind('character_profile')
                : activeBooks.filter((bookId) => typeof store.isCharacterProfileBook === 'function' && store.isCharacterProfileBook(bookId));
            const characterBookSet = new Set(characterBookIds);
            const itemTrackingBookIds = typeof store.getActiveBooksByKind === 'function'
                ? store.getActiveBooksByKind('item_tracking')
                : activeBooks.filter((bookId) => typeof store.isItemTrackingBook === 'function' && store.isItemTrackingBook(bookId));
            const itemTrackingBookSet = new Set(itemTrackingBookIds);
            const worldSettingBookIds = typeof store.getActiveBooksByKind === 'function'
                ? store.getActiveBooksByKind('world_setting')
                : activeBooks.filter((bookId) => typeof store.isWorldSettingBook === 'function' && store.isWorldSettingBook(bookId));
            const worldSettingBookSet = new Set(worldSettingBookIds);
            const genericBookIds = activeBooks.filter((bookId) => (
                !characterBookSet.has(bookId)
                && !itemTrackingBookSet.has(bookId)
                && !worldSettingBookSet.has(bookId)
            ));
            const searchPromise = Promise.all([
                genericBookIds.length ? store.search(query, genericBookIds) : Promise.resolve([]),
                characterBookIds.length ? store.search(query, characterBookIds) : Promise.resolve([]),
                itemTrackingBookIds.length ? store.search(query, itemTrackingBookIds) : Promise.resolve([]),
                worldSettingBookIds.length ? store.search(query, worldSettingBookIds) : Promise.resolve([]),
            ]);
            const timeoutPromise = new Promise((_, reject) => {
                window.setTimeout(() => reject(new Error('向量检索超时')), 20000);
            });
            const [genericResults, characterResults, itemTrackingResults, worldSettingResults] = await Promise.race([searchPromise, timeoutPromise]);
            if ((!Array.isArray(genericResults) || !genericResults.length)
                && (!Array.isArray(characterResults) || !characterResults.length)
                && (!Array.isArray(itemTrackingResults) || !itemTrackingResults.length)
                && (!Array.isArray(worldSettingResults) || !worldSettingResults.length)) {
                logVectorInfo('检索完成：没有命中内容', {
                    activeBooks: activeBooks.length,
                    threshold: settings.threshold,
                    rerank: rerankSettings.enabled === true,
                });
                return '';
            }
            const vectorText = (genericResults || []).map((item) => item.text).join('\n\n');
            const characterProfileText = (characterResults || [])
                .map((item) => compactCharacterProfileChunk(item.text))
                .filter(Boolean)
                .join('\n');
            const itemTrackingText = (itemTrackingResults || [])
                .map((item) => compactItemTrackingChunk(item.text))
                .filter(Boolean)
                .join('\n');
            const worldSettingText = (worldSettingResults || [])
                .map((item) => compactWorldSettingChunk(item.text))
                .filter(Boolean)
                .join('\n');
            logVectorInfo('检索完成', {
                count: (genericResults || []).length + (characterResults || []).length + (itemTrackingResults || []).length + (worldSettingResults || []).length,
                genericCount: (genericResults || []).length,
                characterProfileCount: (characterResults || []).length,
                itemTrackingCount: (itemTrackingResults || []).length,
                worldSettingCount: (worldSettingResults || []).length,
                contentLength: vectorText.length + characterProfileText.length + itemTrackingText.length + worldSettingText.length,
                topScore: Number((genericResults?.[0] || characterResults?.[0] || itemTrackingResults?.[0] || worldSettingResults?.[0])?.score || 0).toFixed(4),
                topSource: (genericResults?.[0] || characterResults?.[0] || itemTrackingResults?.[0] || worldSettingResults?.[0])?.source || '',
                rerank: rerankSettings.enabled === true,
            });
            return {
                generic: vectorText,
                characterProfile: characterProfileText,
                itemTracking: itemTrackingText,
                worldSetting: worldSettingText,
            };
        } catch (error) {
            logVectorInfo('检索失败，已跳过', String(error?.message || error || ''), 'warn');
            return '';
        }
    }

    function estimateTokens(text) {
        const content = String(text || '');
        return content ? Math.ceil(content.length / 1.5) : 0;
    }

    function classifyMemoryInjectionRequest(body) {
        const phonePermissions = getPhoneMemoryPermissions(body);
        if (phonePermissions) return { allowed: true, reason: 'phone', phonePermissions };
        if (body?.dryRun || body?.dry_run || body?.isDryRun || body?.quiet || body?.bg || body?.no_update) {
            return { allowed: false, reason: 'background-flags', phonePermissions: null };
        }
        if (hasNewerJsGeneration()) return { allowed: false, reason: 'js-generation', phonePermissions: null };
        if (foregroundGenerationActive) return { allowed: true, reason: 'tavern-foreground', phonePermissions: null };
        return { allowed: false, reason: 'unclassified-background', phonePermissions: null };
    }

    function sanitizeMemoryFromBody(body) {
        getRequestArrays(body).forEach((target) => {
            YuzukiMemory.PromptReadyInjector?.sanitizeMemoryFromChat?.(target.items);
        });
        const pattern = /\{\{\s*(?:MEMORY_SUMMARY(?:\s*_[^{}]+)?|MEMORY_TABLE(?:\s*_[^{}]+)?|MEMORY|MEMORY_PROMPT|VECTOR_MEMORY)\s*\}\}/gi;
        const walk = (node) => {
            if (!node || typeof node !== 'object') return;
            Object.keys(node).forEach((key) => {
                if (typeof node[key] === 'string') node[key] = node[key].replace(pattern, '');
                else walk(node[key]);
            });
        };
        walk(body);
        return body;
    }

    function isPhoneProbeMessage(item, content = '', role = '') {
        if (role !== 'system') return false;
        if (item?.isPhoneMessage === true) return true;
        if (item?.gaigaiPhoneSignal && typeof item.gaigaiPhoneSignal === 'object') return true;
        const sourceText = [
            item?.name,
            item?.identifier,
            String(content || '').slice(0, 240),
        ].filter(Boolean).join('\n');
        return /小手机|手机插件|微信|音乐状态栏|音乐|HONEY|PHONE/i.test(sourceText);
    }

    function formatProbeScalar(value) {
        if (typeof value === 'string') return value ? value.replace(/\r\n?/g, '\n') : '""';
        if (value === null) return 'null';
        if (value === undefined) return 'undefined';
        return String(value);
    }

    function indentProbeLines(text, indent) {
        return String(text || '').split('\n').map((line) => `${indent}${line}`).join('\n');
    }

    function formatStructuredProbeValue(value, depth = 0) {
        const indent = '  '.repeat(depth);
        if (Array.isArray(value)) {
            if (!value.length) return `${indent}[]`;
            return value.map((item) => {
                if (item && typeof item === 'object') {
                    return `${indent}-\n${formatStructuredProbeValue(item, depth + 1)}`;
                }
                const scalar = formatProbeScalar(item);
                if (!scalar.includes('\n')) return `${indent}- ${scalar}`;
                return `${indent}-\n${indentProbeLines(scalar, `${indent}  `)}`;
            }).join('\n');
        }
        if (value && typeof value === 'object') {
            const entries = Object.entries(value);
            if (!entries.length) return `${indent}{}`;
            return entries.map(([key, item]) => {
                if (item && typeof item === 'object') {
                    return `${indent}${key}:\n${formatStructuredProbeValue(item, depth + 1)}`;
                }
                const scalar = formatProbeScalar(item);
                if (!scalar.includes('\n')) return `${indent}${key}: ${scalar}`;
                return `${indent}${key}:\n${indentProbeLines(scalar, `${indent}  `)}`;
            }).join('\n');
        }
        return `${indent}${formatProbeScalar(value)}`;
    }

    function formatMessageContentForDisplay(content = '') {
        const raw = String(content || '');
        const separatorIndex = raw.indexOf('\n');
        if (separatorIndex < 0) return raw;
        const header = raw.slice(0, separatorIndex).trim();
        if (!STRUCTURED_CONTEXT_HEADERS.has(header)) return raw;
        const payload = raw.slice(separatorIndex + 1).trim();
        if (!payload) return raw;
        try {
            return `${header}\n${formatStructuredProbeValue(JSON.parse(payload))}`;
        } catch (_error) {
            return raw;
        }
    }

    function normalizeMessage(message, index) {
        const item = message && typeof message === 'object' ? message : { content: String(message || '') };
        const content = getMessageText(item);
        const fallbackRole = item.is_user === true ? 'user' : (item.is_user === false ? 'assistant' : 'system');
        const role = String(item.role || fallbackRole).toLowerCase();
        const name = String(item.name || item.identifier || '').trim();
        const injectionType = String(item.yzmMemoryInjectionType || '').trim().toLowerCase();
        const isSummaryMessage = /^SYSTEM\s*\(\s*总结\d+\s*\)$/i.test(name)
            || /^\s*【(?:主线总结(?:\s*[（(]\d+[）)])?|支线总结(?:：|:)[^】]+)】/.test(content);
        const isMemory = !!item.isGaigaiData
            || injectionType === 'summary'
            || injectionType === 'table'
            || isSummaryMessage
            || content.includes('【前情提要 -')
            || content.includes('【前情提要】')
            || content.includes('【当前世界状态参考 -')
            || content.includes('【记忆只读数据库 -')
            || content.includes('【剧情摘要】');
        const isPrompt = !!item.isGaigaiPrompt
            || injectionType === 'prompt'
            || name.includes('提示词');
        const isVector = !!item.isGaigaiVector
            || !!item.isYuzukiVector
            || injectionType === 'vector'
            || content.includes('【系统检索到的历史记忆片段】');
        const isPhone = !isMemory && !isPrompt && !isVector && isPhoneProbeMessage(item, content, role);
        const agentTraceType = String(item.yzmAgentTraceType || '').trim().toLowerCase();
        const tokens = estimateTokens(content);
        return {
            index,
            role,
            name,
            content,
            displayContent: formatMessageContentForDisplay(content),
            tokens,
            tokensEstimated: true,
            flags: {
                memory: isMemory,
                prompt: isPrompt,
                vector: isVector,
                phone: isPhone,
                agentToolCall: agentTraceType === 'tool-call',
                agentToolResult: agentTraceType === 'tool-result',
                agentToolSchema: agentTraceType === 'tool-schema',
            },
        };
    }

    async function captureFromBody(body, url = '', options = {}) {
        const targets = getRequestArrays(body);
        if (!targets.length) return null;
        const preview = options.preview === true;
        const storyDirector = options.storyDirector === true;
        const key = targets.map((target) => target.key).join(',');
        const model = String(body.model || '');
        const phonePermissions = getPhoneMemoryPermissions(body);
        let captureSequence = 0;
        if (storyDirector) {
            captureSequence = ++storyDirectorCaptureSequence;
        } else if (preview) {
            captureSequence = ++previewCaptureSequence;
        } else {
            captureSequence = ++requestCaptureSequence;
            // A real request supersedes previews still waiting for token counts.
            previewCaptureSequence += 1;
        }
        const messages = targets.flatMap((target) => target.items.map((item, index) => ({
            ...normalizeMessage(item, index),
            sourceKey: target.key,
        })));
        if (storyDirector
            ? captureSequence !== storyDirectorCaptureSequence
            : (preview ? captureSequence !== previewCaptureSequence : captureSequence !== requestCaptureSequence)) return null;
        const totalTokens = messages.reduce((sum, message) => sum + message.tokens, 0);
        const requestData = {
            url,
            key,
            model,
            timestamp: Date.now(),
            messages,
            totalTokens,
            tokensEstimated: true,
            phonePermissions,
            preview,
            promptReady: options.promptReady === true,
            downstreamFinal: options.downstreamFinal === true,
            preparedTask: options.preparedTask === true,
            storyDirector,
            sessionId: storyDirector ? String(options.sessionId || '') : '',
            agentTurn: storyDirector ? Math.max(1, Math.round(Number(options.agentTurn) || 1)) : 0,
            toolCount: storyDirector ? Math.max(0, Math.round(Number(options.toolCount) || 0)) : 0,
        };
        if (storyDirector) {
            lastStoryDirectorRequestData = requestData;
            window.dispatchEvent(new CustomEvent('yzm-memory-request-probe-updated', { detail: requestData }));
            return requestData;
        }
        if (preview) {
            lastPreviewRequestData = requestData;
            window.dispatchEvent(new CustomEvent('yzm-memory-request-probe-updated', { detail: requestData }));
            console.info('[yuzuki-Memory] preview request captured; last real API request is unchanged.', {
                url,
                messages: requestData.messages.length,
                totalTokens,
            });
            return requestData;
        }
        lastPreviewRequestData = null;
        lastRequestData = requestData;
        window.dispatchEvent(new CustomEvent('yzm-memory-request-probe-updated', { detail: lastRequestData }));
        return lastRequestData;
    }

    function captureFromPromptReady(input, source = 'prompt-ready') {
        if (isPromptReadyDryRun(input)) return input;
        const resolved = resolvePromptReadyChat(input);
        if (!Array.isArray(resolved.chat) || !resolved.chat.length) return input;
        const body = {
            messages: resolved.chat,
            model: resolved.data?.model || resolved.data?.model_name || resolved.data?.chat_completion_source || '',
        };
        void captureFromBody(body, `sillytavern://${source}`, { preview: true, promptReady: true });
        return input;
    }

    function bodyContainsYuzukiVector(body) {
        return getRequestArrays(body).some((target) => target.items.some((item) => {
            if (item?.isYuzukiVector === true) return true;
            const text = getMessageText(item);
            return [
                '【系统检索到的历史记忆片段】',
                '【角色档案向量召回】',
                '【物品追踪向量召回】',
                '【世界设定向量召回】',
            ].some((marker) => text.includes(marker));
        }));
    }

    function bodyContainsMemoryDataVariable(body) {
        const pattern = /\{\{\s*(?:MEMORY_SUMMARY(?:\s*_[^{}]+)?|MEMORY_TABLE(?:\s*_[^{}]+)?|MEMORY)\s*\}\}/i;
        const scan = (node) => {
            if (!node) return false;
            if (typeof node === 'string') return pattern.test(node);
            if (Array.isArray(node)) return node.some((item) => scan(item));
            if (typeof node !== 'object') return false;
            return Object.values(node).some((value) => scan(value));
        };
        return scan(body);
    }

    function bodyContainsVectorVariable(body) {
        const pattern = /\{\{\s*VECTOR_MEMORY\s*\}\}/i;
        const scan = (node) => {
            if (!node) return false;
            if (typeof node === 'string') return pattern.test(node);
            if (Array.isArray(node)) return node.some((item) => scan(item));
            if (typeof node !== 'object') return false;
            return Object.values(node).some((value) => scan(value));
        };
        return scan(body);
    }

    function bodyContainsAnyMemoryVariable(body) {
        const pattern = /\{\{\s*(?:MEMORY_SUMMARY(?:\s*_[^{}]+)?|MEMORY_TABLE(?:\s*_[^{}]+)?|MEMORY|MEMORY_PROMPT|VECTOR_MEMORY)\s*\}\}/i;
        const scan = (node) => {
            if (!node) return false;
            if (typeof node === 'string') return pattern.test(node);
            if (Array.isArray(node)) return node.some((item) => scan(item));
            if (typeof node !== 'object') return false;
            return Object.values(node).some((value) => scan(value));
        };
        return scan(body);
    }

    function bodyContainsMemoryInjectionMarkers(body) {
        return getRequestArrays(body).some((target) => target.items.some((item) => {
            if (
                item?.isGaigaiData === true
                || item?.isGaigaiPrompt === true
                || item?.yzmMemoryInjectionType === 'summary'
                || item?.yzmMemoryInjectionType === 'table'
                || item?.yzmMemoryInjectionType === 'prompt'
            ) {
                return true;
            }
            const text = getMessageText(item);
            return text.includes('【前情提要 -')
                || text.includes('【当前世界状态参考 -')
                || text.includes('【记忆只读数据库 -')
                || text.includes('【剧情摘要】');
        }));
    }

    function isPhoneMemoryPlacementMessage(item) {
        const injectionType = String(item?.yzmMemoryInjectionType || '').trim().toLowerCase();
        return item?.isGaigaiData === true
            || item?.isYuzukiVector === true
            || item?.isGaigaiVector === true
            || injectionType === 'summary'
            || injectionType === 'table';
    }

    function isPhoneCharacterProfileMessage(item) {
        const name = String(item?.name || item?.identifier || '').trim();
        const content = getMessageText(item);
        return /^SYSTEM\s*\(\s*角色卡\s*\)$/i.test(name)
            || content.includes('【角色信息】');
    }

    function isWechatPrefixMessage(item) {
        if (String(item?.role || '').toLowerCase() !== 'system') return false;
        const name = String(item?.name || item?.identifier || '').trim();
        return name === 'SYSTEM (🧩微信破限词)'
            || /^\s*【微信线上创作元系统前置词】/.test(getMessageText(item));
    }

    function repositionPhoneMemoryMessages(body, phonePermissions = null) {
        if (!phonePermissions) return 0;

        let movedCount = 0;
        getRequestArrays(body).forEach((target) => {
            const items = target.items;
            if (!Array.isArray(items) || items.length === 0) return;

            // Memory fallback injection may prepend summaries after the phone built its request.
            // Keep the explicit WeChat prefix first, including when no character card is present.
            const prefixes = items.filter(isWechatPrefixMessage);
            let remainingMessages = items.filter((item) => !isWechatPrefixMessage(item));
            const memoryMessages = remainingMessages.filter(isPhoneMemoryPlacementMessage);
            const withoutMemory = remainingMessages.filter((item) => !isPhoneMemoryPlacementMessage(item));
            const characterProfileIndex = withoutMemory.findIndex(isPhoneCharacterProfileMessage);
            if (memoryMessages.length && characterProfileIndex >= 0) {
                withoutMemory.splice(characterProfileIndex, 0, ...memoryMessages);
                remainingMessages = withoutMemory;
            }
            const ordered = [...prefixes, ...remainingMessages];
            movedCount += ordered.filter((item, index) => item !== items[index]).length;
            items.splice(0, items.length, ...ordered);
        });
        return movedCount;
    }

    function logVariableLocations(body) {
        const pattern = /\{\{\s*(?:MEMORY_SUMMARY(?:\s*_[^{}]+)?|MEMORY_TABLE(?:\s*_[^{}]+)?|MEMORY|MEMORY_PROMPT|VECTOR_MEMORY)\s*\}\}/gi;
        const hits = [];
        const walk = (node, path) => {
            if (!node) return;
            if (typeof node === 'string') {
                const matches = node.match(pattern);
                if (matches) hits.push({ path, matches, preview: node.slice(0, 240) });
                return;
            }
            if (Array.isArray(node)) {
                node.forEach((item, index) => walk(item, `${path}[${index}]`));
                return;
            }
            if (typeof node !== 'object') return;
            Object.entries(node).forEach(([key, value]) => walk(value, path ? `${path}.${key}` : key));
        };
        walk(body, 'body');
        console.info('[yuzuki-Memory] final request variable locations', hits.length ? hits : 'none');
        console.info('[yuzuki-Memory] final request variable order', hits.length
            ? hits.map((hit) => `${hit.path}: ${(hit.matches || []).join(' -> ')}`).join(' | ')
            : 'none');
        return hits;
    }

    function isRequestLike(value) {
        return typeof Request !== 'undefined' && value instanceof Request;
    }

    async function readRequestBody(request) {
        try {
            return await request.clone().text();
        } catch (_error) {
            return '';
        }
    }

    async function sanitizeTransportFetchArgs(args, options = {}) {
        const input = args[0];
        const requestInput = isRequestLike(input) ? input : null;
        const requestOptions = args[1] || {};
        const bodyText = requestInput ? await readRequestBody(requestInput) : requestOptions.body;
        const sanitized = sanitizeTransportBodyText(bodyText);
        if (!sanitized.parsed || sanitized.removed <= 0) {
            return { args, ...sanitized, changed: false };
        }

        try {
            if (requestInput) {
                const nextRequest = new Request(requestInput, { body: sanitized.bodyText });
                if (options.markProcessed === true) {
                    processedRequestInputs?.add(nextRequest);
                    markRequestFlag(nextRequest, FETCH_PROCESSED_FLAG);
                }
                if (requestInput[FETCH_PREVIEW_FLAG] === true || previewRequestInputs?.has(requestInput)) {
                    previewRequestInputs?.add(nextRequest);
                    markRequestFlag(nextRequest, FETCH_PREVIEW_FLAG);
                }
                return { args: [nextRequest, null], ...sanitized, changed: true };
            }

            const nextOptions = { ...requestOptions, body: sanitized.bodyText };
            if (options.markProcessed === true) {
                Object.defineProperty(nextOptions, FETCH_PROCESSED_FLAG, { value: true });
            }
            if (requestOptions[FETCH_PREVIEW_FLAG] === true) {
                Object.defineProperty(nextOptions, FETCH_PREVIEW_FLAG, { value: true });
            }
            return { args: [input, nextOptions], ...sanitized, changed: true };
        } catch (error) {
            return { args, ...sanitized, changed: false, error };
        }
    }

    async function applyPreRequestHiding() {
        if (!YuzukiMemory.FloorHider?.applyConfiguredHiding) return null;
        try {
            return await YuzukiMemory.FloorHider.applyConfiguredHiding();
        } catch (error) {
            console.warn('[yuzuki-Memory] 发送前隐藏楼层失败。', error);
            return { success: false, error: String(error?.message || error || '发送前隐藏楼层失败') };
        }
    }

    async function processJsonBody(url, options, bodyText, requestSource = null, processingOptions = {}) {
        if (!isTextGenerationRequest(url, options) || typeof bodyText !== 'string' || !bodyText.trim()) return null;
        bindGenerationEvents();
        const rawBody = JSON.parse(bodyText);
        const injectionDecision = classifyMemoryInjectionRequest(rawBody);
        const { phonePermissions } = injectionDecision;
        if (phonePermissions) {
            console.info('[yuzuki-Memory] phone request memory permissions detected', phonePermissions);
        }
        const isDryRunLike = !!(rawBody?.dryRun || rawBody?.isDryRun || rawBody?.quiet || rawBody?.bg || rawBody?.no_update);
        const isPreviewCapture = !injectionDecision.allowed || isDryRunLike || isDryRunGenerationActive();
        if (!injectionDecision.allowed) {
            sanitizeMemoryFromBody(rawBody);
            console.info('[yuzuki-Memory] memory injection skipped for background request.', {
                reason: injectionDecision.reason,
            });
        }
        if (!isPreviewCapture) await applyPreRequestHiding();
        const hiddenContextInfo = getHiddenContextInfo();
        const markedContextFloors = markContextFloorsInBody(rawBody, hiddenContextInfo);
        if (hiddenContextInfo.floorLimit) {
            console.info('[yuzuki-Memory] real chat floors identified before request injection.', {
                matched: markedContextFloors.matched,
                pendingUser: markedContextFloors.pending,
                keepFloors: hiddenContextInfo.floorLimit.keepFloors,
            });
        }
        removeHiddenMessagesFromBody(rawBody, hiddenContextInfo);
        if (!isPreviewCapture) {
            YuzukiMemory.BranchSnapshot?.prepareBeforeRequest?.();
        }
        const hasMemoryDataVariable = bodyContainsMemoryDataVariable(rawBody);
        const hasVectorVariable = bodyContainsVectorVariable(rawBody);
        const hasAnyMemoryVariable = bodyContainsAnyMemoryVariable(rawBody);
        const hasMemoryInjectionMarkers = bodyContainsMemoryInjectionMarkers(rawBody);
        const scanTargets = getRequestArrays(rawBody).map((target) => `${target.key}:${target.items.length}`);
        console.info(`[yuzuki-Memory] final request variable scan memory=${hasMemoryDataVariable} vector=${hasVectorVariable} arrays=${scanTargets.join(',') || 'none'} promptString=${typeof rawBody.prompt === 'string'}`);
        console.info('[yuzuki-Memory] final request variable scan detail', {
            hasMemoryDataVariable,
            hasVectorVariable,
            hasAnyMemoryVariable,
            hasMemoryInjectionMarkers,
            arrays: scanTargets,
            promptString: typeof rawBody.prompt === 'string',
        });
        logVariableLocations(rawBody);
        const shouldDeferMemoryAnchorsToVariableInjector = hasVectorVariable && YuzukiMemory.EmbeddingClient?.loadSettings?.()?.enabled === true;
        if (
            injectionDecision.allowed
            &&
            typeof YuzukiMemory.PromptReadyInjector?.processPromptReadyChatSync === 'function'
            && (hasAnyMemoryVariable || !hasMemoryInjectionMarkers)
            && !shouldDeferMemoryAnchorsToVariableInjector
        ) {
            getRequestArrays(rawBody).forEach((target) => {
                YuzukiMemory.PromptReadyInjector.processPromptReadyChatSync(target.items, {
                    disableFallback: hasMemoryDataVariable,
                    commitTimedPromptState: true,
                });
            });
        } else if (shouldDeferMemoryAnchorsToVariableInjector) {
            console.info('[yuzuki-Memory] defer memory anchors to VariableInjector because vector recall may enrich character profile.');
        } else if (hasMemoryInjectionMarkers) {
            console.info('[yuzuki-Memory] final request already contains memory injections; skip prompt-ready fallback to preserve anchor order.');
        }
        if (injectionDecision.allowed && typeof YuzukiMemory.PromptReadyInjector?.processTimedPromptInjection === 'function') {
            getRequestArrays(rawBody).forEach((target) => {
                YuzukiMemory.PromptReadyInjector.processTimedPromptInjection(target.items, {
                    commitTimedPromptState: true,
                });
            });
        }
        if (phonePermissions) {
            getRequestArrays(rawBody).forEach((target) => {
                YuzukiMemory.PromptReadyInjector?.applyPhoneMemoryPermissions?.(target.items, phonePermissions);
            });
        }
        const body = injectionDecision.allowed && YuzukiMemory.VariableInjector?.processBody
            ? await YuzukiMemory.VariableInjector.processBody(rawBody, {
                getVectorText: getVectorInjectionText,
                disableVectorInjection: phonePermissions ? !phonePermissions.allowVector : false,
                disableVectorFallbackInjection: phonePermissions ? !phonePermissions.allowVector : false,
                disableMemoryPromptInjection: phonePermissions ? !phonePermissions.allowPrompt : false,
                disableSummaryInjection: phonePermissions ? !phonePermissions.allowSummary : false,
                disableTableInjection: phonePermissions ? !phonePermissions.allowTable : false,
                // Some presets merge world info and prompts into one system/user message.
                // A raw MEMORY anchor there does not guarantee the anchor survived and
                // produced marked memory messages, so let VariableInjector fall back
                // after it checks the final body for existing memory data.
                preserveUnresolvedVectorAnchors: true,
            })
            : rawBody;
        const repositionedPhoneMemoryCount = repositionPhoneMemoryMessages(body, phonePermissions);
        if (repositionedPhoneMemoryCount > 0) {
            console.info('[yuzuki-Memory] 已将小手机记忆上下文移动到角色信息之前。', {
                messages: repositionedPhoneMemoryCount,
            });
        }
        const hasYuzukiVector = bodyContainsYuzukiVector(body);
        if (processingOptions.captureBeforeDownstream !== false) {
            void captureFromBody(body, url, { preview: isPreviewCapture });
        }
        const removedTransportMetadata = stripTransportMessageMetadata(body);
        if (removedTransportMetadata > 0) {
            console.info('[yuzuki-Memory] 已清理最终请求中的插件内部消息标记。', {
                fields: removedTransportMetadata,
            });
        }
        const nextBody = JSON.stringify(body);
        if (hasYuzukiVector) {
            console.info('[yuzuki-Memory Vector] 最终请求体已包含新版向量记忆');
        } else if (nextBody.includes('{{VECTOR_MEMORY}}')) {
            console.warn('[yuzuki-Memory Vector] 最终请求体仍包含 {{VECTOR_MEMORY}}，说明变量没有被替换');
        } else {
            console.info('[yuzuki-Memory Vector] 最终请求体没有新版向量记忆');
        }
        if (requestSource) {
            return [new Request(requestSource, { body: nextBody }), null, { preview: isPreviewCapture }];
        }
        return [null, { ...options, body: nextBody }, { preview: isPreviewCapture }];
    }

    async function processFetchArgs(args) {
        const input = args[0];
        const requestInput = isRequestLike(input) ? input : null;
        const url = requestInput ? requestInput.url : (input ? input.toString() : '');
        const options = args[1] || {};
        const alreadyProcessed = (
            options?.[FETCH_PROCESSED_FLAG] === true
            || requestInput?.[FETCH_PROCESSED_FLAG] === true
            || (requestInput && processedRequestInputs?.has(requestInput))
        );
        try {
            if (alreadyProcessed) {
                const sanitized = await sanitizeTransportFetchArgs(args, { markProcessed: true });
                if (sanitized.changed) {
                    console.info('[yuzuki-Memory] 已在重复请求包装中补充清理插件内部消息标记。', {
                        fields: sanitized.removed,
                    });
                }
                return sanitized.args;
            }
            if (requestInput && !options.body) {
                const requestOptions = { ...options, method: requestInput.method, headers: options.headers || requestInput.headers };
                const processed = await processJsonBody(
                    url,
                    requestOptions,
                    await readRequestBody(requestInput),
                    requestInput,
                    { captureBeforeDownstream: false }
                );
                if (processed?.[0] && isRequestLike(processed[0])) {
                    processedRequestInputs?.add(processed[0]);
                    markRequestFlag(processed[0], FETCH_PROCESSED_FLAG);
                    if (processed?.[2]?.preview === true) {
                        previewRequestInputs?.add(processed[0]);
                        markRequestFlag(processed[0], FETCH_PREVIEW_FLAG);
                    }
                }
                return processed ? [processed[0], processed[1]] : args;
            }
            const processed = await processJsonBody(url, options, options.body, null, {
                captureBeforeDownstream: false,
            });
            if (!processed) return args;
            if (processed[1] && typeof processed[1] === 'object') {
                Object.defineProperty(processed[1], FETCH_PROCESSED_FLAG, { value: true });
                Object.defineProperty(processed[1], FETCH_PREVIEW_FLAG, { value: processed?.[2]?.preview === true });
            }
            return [input, processed[1]];
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to process request body.', error);
            const sanitized = await sanitizeTransportFetchArgs(args, { markProcessed: true });
            if (sanitized.changed) {
                console.warn('[yuzuki-Memory] 注入处理异常，发送前仍已清理插件内部消息标记。', {
                    fields: sanitized.removed,
                });
                return sanitized.args;
            }
            return args;
        }
    }

    function isCurrentFetchProbeInstalled() {
        return typeof window.fetch === 'function' && window.fetch[FETCH_WRAPPER_FLAG] === true;
    }

    function getCurrentFetchAccessor() {
        try {
            const descriptor = Object.getOwnPropertyDescriptor(window, 'fetch');
            if (!descriptor || typeof descriptor.get !== 'function' || typeof descriptor.set !== 'function') return null;
            return descriptor;
        } catch (_error) {
            return null;
        }
    }

    function isRegisteredWithCurrentFetchAccessor() {
        const accessor = getCurrentFetchAccessor();
        const registration = window[FETCH_REGISTRATION_KEY];
        return !!(
            accessor
            && registration?.wrapper?.[FETCH_WRAPPER_FLAG] === true
            && registration.instanceId === FETCH_INSTANCE_ID
            && registration.accessorGet === accessor.get
            && registration.accessorSet === accessor.set
        );
    }

    function adoptWorldbookFetchAccessorRegistration() {
        const accessor = getCurrentFetchAccessor();
        const registration = window[FETCH_REGISTRATION_KEY];
        const worldbookPatch = window.__wbmCacheInspectorPatchState;
        if (
            !accessor
            || worldbookPatch?.fetchAccessorInstalled !== true
            || registration?.wrapper?.[FETCH_WRAPPER_FLAG] !== true
            || registration.instanceId !== FETCH_INSTANCE_ID
        ) {
            return false;
        }
        // The cache monitor captures the current fetch before installing its
        // accessor, so our existing wrapper is already in its delegate chain.
        // Updating metadata avoids inserting a second Yuzuki wrapper.
        registration.accessorGet = accessor.get;
        registration.accessorSet = accessor.set;
        return true;
    }

    function markRequestFlag(request, flag) {
        if (!request || typeof request !== 'object') return;
        try {
            Object.defineProperty(request, flag, { value: true, configurable: true });
        } catch (_error) {
            // WeakSet tracking remains available for non-extensible Request objects.
        }
    }

    async function captureAfterDownstream(args, url) {
        const input = args[0];
        const requestInput = isRequestLike(input) ? input : null;
        const options = args[1] || {};
        if (
            requestInput
                ? requestInput[FETCH_FINAL_CAPTURED_FLAG] === true || finalCapturedRequestInputs?.has(requestInput)
                : options?.[FETCH_FINAL_CAPTURED_FLAG] === true
        ) {
            return null;
        }
        const bodyText = requestInput ? await readRequestBody(requestInput) : options.body;
        if (typeof bodyText !== 'string' || !bodyText.trim()) return null;
        try {
            const body = JSON.parse(bodyText);
            if (requestInput) {
                finalCapturedRequestInputs?.add(requestInput);
                markRequestFlag(requestInput, FETCH_FINAL_CAPTURED_FLAG);
            } else {
                try {
                    Object.defineProperty(options, FETCH_FINAL_CAPTURED_FLAG, { value: true });
                } catch (_error) {
                    // A frozen RequestInit can still be captured; it may only be reported twice on wrapper re-entry.
                }
            }
            const preview = requestInput
                ? requestInput[FETCH_PREVIEW_FLAG] === true || previewRequestInputs?.has(requestInput) === true
                : options?.[FETCH_PREVIEW_FLAG] === true;
            void captureFromBody(body, url, {
                preview,
                downstreamFinal: true,
            });
            return null;
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to capture downstream request body.', error);
            return null;
        }
    }

    function installFetchProbe(options = {}) {
        if (typeof window.fetch !== 'function') return;
        if (
            isCurrentFetchProbeInstalled()
            || isRegisteredWithCurrentFetchAccessor()
            || adoptWorldbookFetchAccessorRegistration()
        ) {
            YuzukiMemory.RequestProbe.installed = true;
            return;
        }
        if (YuzukiMemory.RequestProbe?.installed && options.force !== true) return;
        bindGenerationEvents();
        const baseFetch = window.fetch;
        const accessor = getCurrentFetchAccessor();
        originalFetch = baseFetch;
        const wrappedFetch = async function (...args) {
            const nextArgs = await processFetchArgs(args);
            const input = nextArgs[0];
            const requestInput = isRequestLike(input) ? input : null;
            const url = requestInput ? requestInput.url : (input ? input.toString() : '');
            const options = nextArgs[1] || {};
            const shouldTrack = isExternalTextGenerationRequest(url, options);
            if (shouldTrack) markChatRequestStarted();
            try {
                const response = await baseFetch.apply(this, nextArgs);
                if (shouldTrack) await captureAfterDownstream(nextArgs, url);
                return response;
            } catch (error) {
                if (shouldTrack) await captureAfterDownstream(nextArgs, url);
                throw error;
            } finally {
                if (shouldTrack) markChatRequestFinished();
            }
        };
        Object.defineProperty(wrappedFetch, FETCH_WRAPPER_FLAG, {
            value: true,
            configurable: true,
        });
        window.fetch = wrappedFetch;
        window[FETCH_REGISTRATION_KEY] = {
            wrapper: wrappedFetch,
            instanceId: FETCH_INSTANCE_ID,
            accessorGet: accessor?.get || null,
            accessorSet: accessor?.set || null,
        };
        YuzukiMemory.RequestProbe.installed = true;
    }

    function ensureFetchProbeInstalled() {
        installFetchProbe({ force: true });
    }

    function installXhrProbe() {
        if (YuzukiMemory.RequestProbe?.xhrInstalled || typeof window.XMLHttpRequest !== 'function') return;
        const proto = window.XMLHttpRequest.prototype;
        if (!proto?.open || !proto?.send) return;
        bindGenerationEvents();
        originalXhrOpen = proto.open;
        originalXhrSend = proto.send;
        originalXhrSetRequestHeader = proto.setRequestHeader;

        proto.open = function (method, url, ...rest) {
            this.__yzmRequestProbe = {
                method: String(method || 'GET').toUpperCase(),
                url: url ? String(url) : '',
                async: rest.length > 0 ? rest[0] !== false : true,
                headers: {},
            };
            return originalXhrOpen.call(this, method, url, ...rest);
        };

        if (typeof originalXhrSetRequestHeader === 'function') {
            proto.setRequestHeader = function (name, value) {
                if (this.__yzmRequestProbe?.headers) {
                    this.__yzmRequestProbe.headers[String(name || '')] = String(value ?? '');
                }
                return originalXhrSetRequestHeader.call(this, name, value);
            };
        }

        proto.send = function (body = null) {
            const meta = this.__yzmRequestProbe || {};
            const url = meta.url || '';
            const options = {
                method: meta.method || 'GET',
                headers: meta.headers || {},
                body,
            };
            if (meta.async === false || !isTextGenerationRequest(url, options) || typeof body !== 'string' || !body.trim()) {
                return originalXhrSend.call(this, body);
            }

            processJsonBody(url, options, body)
                .then((processed) => {
                    const nextOptions = processed?.[1];
                    const nextBody = nextOptions?.body ?? body;
                    const shouldTrack = isExternalTextGenerationRequest(url, nextOptions || options);
                    if (shouldTrack) {
                        markChatRequestStarted();
                        this.addEventListener('loadend', markChatRequestFinished, { once: true });
                    }
                    originalXhrSend.call(this, nextBody);
                })
                .catch((error) => {
                    console.warn('[yuzuki-Memory] Failed to process XHR request body.', error);
                    const sanitized = sanitizeTransportBodyText(body);
                    const fallbackBody = sanitized.removed > 0 ? sanitized.bodyText : body;
                    if (sanitized.removed > 0) {
                        console.warn('[yuzuki-Memory] XHR 注入处理异常，发送前仍已清理插件内部消息标记。', {
                            fields: sanitized.removed,
                        });
                    }
                    const shouldTrack = isExternalTextGenerationRequest(url, options);
                    if (shouldTrack) {
                        markChatRequestStarted();
                        this.addEventListener('loadend', markChatRequestFinished, { once: true });
                    }
                    originalXhrSend.call(this, fallbackBody);
                });
            return undefined;
        };

        YuzukiMemory.RequestProbe.xhrInstalled = true;
    }

    function copyRequestDataForRead(data) {
        if (!data) return null;
        return {
            ...data,
            messages: Array.isArray(data.messages)
                ? data.messages.map((message) => ({
                    ...message,
                    flags: message?.flags ? { ...message.flags } : {},
                }))
                : [],
            phonePermissions: data.phonePermissions ? { ...data.phonePermissions } : null,
        };
    }

    function getLastRequestData() {
        return copyRequestDataForRead(lastRequestData);
    }

    function getLastPreviewRequestData() {
        return copyRequestDataForRead(lastPreviewRequestData);
    }

    function getLatestRequestData() {
        const realTimestamp = Number(lastRequestData?.timestamp || 0);
        const previewTimestamp = Number(lastPreviewRequestData?.timestamp || 0);
        return copyRequestDataForRead(previewTimestamp > realTimestamp ? lastPreviewRequestData : lastRequestData);
    }

    function getLastStoryDirectorRequestData() {
        const currentSessionId = YuzukiMemory.Storage?.getCurrentSessionId?.() || '';
        if (!lastStoryDirectorRequestData || !currentSessionId
            || lastStoryDirectorRequestData.sessionId !== currentSessionId) return null;
        return copyRequestDataForRead(lastStoryDirectorRequestData);
    }

    function clearStoryDirectorRequestData(sessionId = YuzukiMemory.Storage?.getCurrentSessionId?.() || '') {
        const targetSessionId = String(sessionId || '');
        if (lastStoryDirectorRequestData && targetSessionId
            && lastStoryDirectorRequestData.sessionId !== targetSessionId) return false;
        storyDirectorCaptureSequence += 1;
        lastStoryDirectorRequestData = null;
        window.dispatchEvent(new CustomEvent('yzm-memory-request-probe-updated', {
            detail: { storyDirector: true, cleared: true, sessionId: targetSessionId },
        }));
        return true;
    }

    YuzukiMemory.RequestProbe = Object.assign(YuzukiMemory.RequestProbe || {}, {
        installed: false,
        captureFromBody,
        captureFromPromptReady,
        ensureFetchProbeInstalled,
        getVectorInjectionText,
        classifyMemoryInjectionRequest,
        repositionPhoneMemoryMessages,
        stripTransportMessageMetadata,
        sanitizeTransportBodyText,
        shouldInjectMemory: (body) => classifyMemoryInjectionRequest(body).allowed,
        processFetchArgs,
        getLastRequestData,
        getLastPreviewRequestData,
        getLatestRequestData,
        getLastStoryDirectorRequestData,
        clearStoryDirectorRequestData,
        getChatRequestState: () => ({
            activeCount: activeChatRequestCount,
            lastFinishedAt: lastChatRequestFinishedAt,
            foregroundGenerationActive,
        }),
    });

    installFetchProbe();
    installXhrProbe();
})();

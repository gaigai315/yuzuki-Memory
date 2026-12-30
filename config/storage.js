(function () {
    'use strict';

    const YuzukiMemory = window.YuzukiMemory = window.YuzukiMemory || {};
    const STORAGE_PREFIX = 'yzm_memory_chat_state:';
    const CHAT_METADATA_KEY = 'yuzukiMemory';
    const GLOBAL_TABLE_COLUMNS_STORAGE_KEY = 'yzm_memory_global_table_columns';
    const VERSION = 1;
    const FLOOR_SCOPE_VERSION = 1;
    const SESSION_POLL_MS = 800;
    const CHAT_SAVE_DEBOUNCE_MS = 500;
    let activeSessionId = null;
    let pollTimer = null;
    let sessionSwitching = false;
    let chatSaveTimer = null;
    let pendingMetadataSave = null;
    let chatSaveRevision = 0;
    let chatSaveEventSource = null;
    let verifiedChatSaveTarget = null;
    let pendingChatVerification = null;
    let verifiedChatMessageCount = 0;
    const quotaBlockedSessions = new Set();

    function getContext() {
        if (typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function') {
            return SillyTavern.getContext();
        }
        return null;
    }

    function uniqueValues(values) {
        const seen = new Set();
        return values
            .map((value) => String(value ?? '').trim())
            .filter(Boolean)
            .filter((value) => {
                if (seen.has(value)) return false;
                seen.add(value);
                return true;
            });
    }

    function stablePlotSource(value) {
        if (Array.isArray(value)) return `[${value.map(stablePlotSource).join(',')}]`;
        if (!value || typeof value !== 'object') return JSON.stringify(value ?? null);
        return `{${Object.keys(value).sort().filter((key) => (
            value[key] !== undefined && value[key] !== null && value[key] !== ''
        )).map((key) => `${JSON.stringify(key)}:${stablePlotSource(value[key])}`).join(',')}}`;
    }

    function getDeletedPlotItemProvenanceKey(sourceRange, floorScope) {
        if (!sourceRange || typeof sourceRange !== 'object') return '';
        if (!Number.isFinite(Number(sourceRange.start)) || !Number.isFinite(Number(sourceRange.end))) return '';
        const scope = floorScope || sourceRange.floorScope || null;
        const scopeId = scope && typeof scope === 'object'
            ? String(scope.id || scope.scopeId || scope.sessionId || '').trim()
            : String(scope || '').trim();
        const scopeKey = scopeId ? `id:${scopeId}` : stablePlotSource(scope);
        return JSON.stringify([Number(sourceRange.start), Number(sourceRange.end), scopeKey]);
    }

    function normalizeDeletedPlotItemIdentities(rawValue) {
        const byKey = new Map();
        (Array.isArray(rawValue) ? rawValue : []).forEach((rawIdentity) => {
            if (!rawIdentity || typeof rawIdentity !== 'object') return;
            const id = String(rawIdentity.id || rawIdentity.lineId || '').trim();
            const kind = String(rawIdentity.kind || '').trim() === 'branch' ? 'branch' : 'main';
            const text = String(rawIdentity.text || rawIdentity.raw || '').replace(/\s+/g, ' ').trim();
            const source = String(rawIdentity.source || '').trim();
            const sourceRange = rawIdentity.sourceRange && typeof rawIdentity.sourceRange === 'object'
                ? clone(rawIdentity.sourceRange)
                : null;
            const floorScope = rawIdentity.floorScope && typeof rawIdentity.floorScope === 'object'
                ? normalizeFloorScope(rawIdentity.floorScope)
                : null;
            const legacyIndexValue = rawIdentity.legacyIndex;
            const legacyIndex = legacyIndexValue !== undefined
                && legacyIndexValue !== null
                && legacyIndexValue !== ''
                && Number.isInteger(Number(legacyIndexValue))
                && Number(legacyIndexValue) >= 0
                ? Number(legacyIndexValue)
                : null;
            if (!id && !text) return;
            const provenance = getDeletedPlotItemProvenanceKey(sourceRange, floorScope);
            const isLegacyUnanchored = rawIdentity.legacyUnanchored === true
                && legacyIndex !== null
                && source !== 'manual';
            const key = id
                ? `id:${id}`
                : (provenance
                    ? `source:${kind}|${text}|${provenance}`
                    : (isLegacyUnanchored ? `legacy:${kind}|${legacyIndex}|${text}` : ''));
            if (!key) return;
            byKey.set(key, {
                id,
                kind,
                text,
                ...(sourceRange ? { sourceRange } : {}),
                ...(floorScope ? { floorScope } : {}),
                ...(source ? { source } : {}),
                ...(rawIdentity.legacyUnanchored === true ? {
                    legacyUnanchored: true,
                    ...(legacyIndex !== null ? { legacyIndex } : {}),
                } : {}),
                deletedAt: Math.max(0, Math.round(Number(rawIdentity.deletedAt) || 0)),
            });
        });
        return [...byKey.values()];
    }

    function getChatMetadataSources(context = getContext()) {
        const sources = [];
        const append = (metadata) => {
            if (!metadata || typeof metadata !== 'object' || sources.includes(metadata)) return;
            sources.push(metadata);
        };
        append(context?.chatMetadata);
        append(window.chat_metadata);
        return sources;
    }

    function getChatMetadataValue(name, context = getContext()) {
        for (const metadata of getChatMetadataSources(context)) {
            const value = metadata?.[name];
            if (value !== undefined && value !== null && String(value).trim() !== '') return value;
        }
        return undefined;
    }

    function getCurrentSessionParts(context = getContext()) {
        if (!context) return null;

        const chatId = context.chatId || getChatMetadataValue('file_name', context) || context.chat?.file_name;
        if (!chatId) return null;

        const character = Array.isArray(context.characters) ? context.characters[context.characterId] : null;
        const characterIds = uniqueValues([
            context.characterId,
            character?.avatar,
            character?.name,
            context.name2,
            context.characterName,
        ]);

        return {
            chatId: String(chatId),
            groupId: context.groupId ? String(context.groupId) : '',
            characterIds,
        };
    }

    function getSessionAliases(parts) {
        if (!parts) return [];

        if (parts.groupId) {
            return uniqueValues([
                `group:${parts.groupId}:${parts.chatId}`,
                `Group_${parts.groupId}_${parts.chatId}`,
                `chat:${parts.chatId}`,
                parts.chatId,
            ]);
        }

        const aliases = parts.characterIds.flatMap((characterId) => [
            `char:${characterId}:${parts.chatId}`,
            `${characterId}_${parts.chatId}`,
        ]);
        aliases.push(`chat:${parts.chatId}`, parts.chatId);
        return uniqueValues(aliases);
    }

    function getCurrentSessionAliases() {
        return getSessionAliases(getCurrentSessionParts());
    }

    function getCurrentSessionId() {
        return getCurrentSessionAliases()[0] || null;
    }

    function cleanFloorScopeLabel(value) {
        return String(value || '')
            .replace(/\.(?:jsonl?|txt)$/i, '')
            .trim()
            .slice(0, 120);
    }

    function getSessionFloorScopeLabel(sessionId = getCurrentSessionId()) {
        const parts = getCurrentSessionParts();
        const aliases = getSessionAliases(parts);
        if (parts?.chatId && aliases.includes(String(sessionId || ''))) {
            return cleanFloorScopeLabel(parts.chatId) || '当前会话';
        }
        return cleanFloorScopeLabel(extractSessionChatId(sessionId)) || '记忆会话';
    }

    function createFloorScope(id, options = {}) {
        const scopeId = String(id || '').trim();
        if (!scopeId) return null;
        return {
            id: scopeId,
            label: cleanFloorScopeLabel(options.label) || getSessionFloorScopeLabel(scopeId),
            kind: String(options.kind || 'session').trim() || 'session',
        };
    }

    function normalizeFloorScope(scope, fallback = null) {
        const source = scope && typeof scope === 'object'
            ? scope
            : (scope ? { id: scope } : {});
        const fallbackSource = fallback && typeof fallback === 'object'
            ? fallback
            : (fallback ? { id: fallback } : {});
        const id = String(source.id || source.scopeId || fallbackSource.id || fallbackSource.scopeId || '').trim();
        if (!id) return null;
        return createFloorScope(id, {
            label: source.label || source.scopeLabel || fallbackSource.label || fallbackSource.scopeLabel,
            kind: source.kind || fallbackSource.kind || 'session',
        });
    }

    function getCurrentFloorScope(sessionId = getCurrentSessionId()) {
        const id = String(sessionId || '').trim();
        return id ? createFloorScope(id, { label: getSessionFloorScopeLabel(id), kind: 'session' }) : null;
    }

    function createLegacyFloorScope(sessionId = getCurrentSessionId(), options = {}) {
        const ownerId = String(sessionId || 'unknown').trim() || 'unknown';
        const suffix = String(options.suffix || 'pre-scope').trim() || 'pre-scope';
        return createFloorScope(`legacy:${ownerId}:${suffix}`, {
            label: options.label || '升级前记忆',
            kind: options.kind || 'legacy',
        });
    }

    function isSameFloorScope(left, right) {
        const leftScope = normalizeFloorScope(left);
        const rightScope = normalizeFloorScope(right);
        return !!leftScope && !!rightScope && leftScope.id === rightScope.id;
    }

    function formatFloorScopeLabel(scope, currentScope = getCurrentFloorScope()) {
        const normalized = normalizeFloorScope(scope);
        if (!normalized) return '';
        if (isSameFloorScope(normalized, currentScope)) return '本篇';
        const label = cleanFloorScopeLabel(normalized.label);
        return label && label !== '前篇' ? `前篇·${label}` : '前篇';
    }

    function getRecordFloorScope(record, fallback = null) {
        return normalizeFloorScope(
            record?.floorScope
            || record?.meta?.yzmMemoryTask?.floorScope,
            fallback
        );
    }

    function ensureRecordFloorScope(record, fallback = null) {
        if (!record || typeof record !== 'object') return record;
        const recordScope = getRecordFloorScope(record, fallback);
        if (recordScope) record.floorScope = recordScope;
        const task = record?.meta?.yzmMemoryTask;
        if (task && typeof task === 'object' && (task.range || task.floorScope)) {
            task.floorScope = normalizeFloorScope(task.floorScope, recordScope);
        }
        if (Array.isArray(record.summarySegments)) {
            record.summarySegments = record.summarySegments.map((segment) => ({
                ...segment,
                floorScope: normalizeFloorScope(segment?.floorScope, recordScope),
            }));
        }
        if (record.plotItemMeta && typeof record.plotItemMeta === 'object') {
            ['main', 'branch'].forEach((kind) => {
                if (!Array.isArray(record.plotItemMeta[kind])) return;
                record.plotItemMeta[kind] = record.plotItemMeta[kind].map((meta) => ({
                    ...(meta && typeof meta === 'object' ? meta : {}),
                    floorScope: normalizeFloorScope(meta?.floorScope, recordScope),
                }));
            });
        }
        return record;
    }

    function getStorageKey(sessionId = getCurrentSessionId()) {
        if (!sessionId) return null;
        return `${STORAGE_PREFIX}${encodeURIComponent(sessionId)}`;
    }

    function getStorageKeys(sessionId = getCurrentSessionId()) {
        const aliases = sessionId === getCurrentSessionId()
            ? getCurrentSessionAliases()
            : uniqueValues([sessionId, getLegacyChatSessionId(sessionId)]);
        return aliases.map((id) => getStorageKey(id)).filter(Boolean);
    }

    function getPrimaryStorageKey(sessionId = getCurrentSessionId()) {
        return getStorageKey(sessionId) || getStorageKeys(sessionId)[0] || null;
    }

    function isQuotaExceeded(error) {
        return error?.name === 'QuotaExceededError' || error?.code === 22;
    }

    function cleanupLocalStorageForQuota(sessionId = getCurrentSessionId(), options = {}) {
        let cleaned = 0;
        const primaryKey = getPrimaryStorageKey(sessionId);
        const keepCurrent = options.keepCurrent !== false;
        const keepKeys = new Set(keepCurrent ? [primaryKey].filter(Boolean) : []);
        try {
            Object.keys(localStorage).forEach((key) => {
                const shouldRemove = key.startsWith('yzm_memory_branch_snapshots:')
                    || (key.startsWith(STORAGE_PREFIX) && !keepKeys.has(key));
                if (!shouldRemove) return;
                localStorage.removeItem(key);
                cleaned += 1;
            });
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to cleanup localStorage quota pressure.', error);
        }
        return cleaned;
    }

    function cleanupMemoryCache(options = {}) {
        const sessionId = options.sessionId || getCurrentSessionId();
        const cleaned = cleanupLocalStorageForQuota(sessionId, { keepCurrent: options.keepCurrent !== false });
        if (options.keepCurrent === false && sessionId) quotaBlockedSessions.delete(sessionId);
        return {
            cleaned,
            sessionId,
            keptCurrent: options.keepCurrent !== false,
        };
    }

    function writePayloadToLocalStorage(keys, payload, sessionId) {
        const serialized = JSON.stringify(payload);
        try {
            keys.forEach((candidateKey) => {
                localStorage.setItem(candidateKey, serialized);
            });
            return true;
        } catch (error) {
            if (!isQuotaExceeded(error)) throw error;
            const cleaned = cleanupLocalStorageForQuota(sessionId);
            console.warn('[yuzuki-Memory] localStorage quota exceeded; cleaned stale memory cache and retrying.', { cleaned });
            keys.forEach((candidateKey) => {
                localStorage.setItem(candidateKey, serialized);
            });
            return true;
        }
    }

    function tryWritePayloadToLocalStorage(keys, payload, sessionId) {
        if (sessionId && quotaBlockedSessions.has(sessionId)) return false;
        try {
            const saved = writePayloadToLocalStorage(keys, payload, sessionId);
            if (saved && sessionId) quotaBlockedSessions.delete(sessionId);
            return saved;
        } catch (error) {
            if (!isQuotaExceeded(error)) throw error;
            if (sessionId) quotaBlockedSessions.add(sessionId);
            console.warn('[yuzuki-Memory] localStorage quota still exceeded; chat metadata save will be used as primary storage.', {
                sessionId,
                payloadLength: JSON.stringify(payload).length,
            });
            return false;
        }
    }

    function readChatMetadataState() {
        const context = getContext();
        return pickNewestState(getChatMetadataSources(context)
            .map((metadata) => metadata?.[CHAT_METADATA_KEY])
            .filter((state) => state && typeof state === 'object'));
    }

    function getChatMetadataTargets(context = getContext()) {
        const sources = getChatMetadataSources(context);
        if (sources.length || !context) return sources;

        try {
            context.chatMetadata = {};
            return getChatMetadataSources(context);
        } catch (error) {
            console.warn('[yuzuki-Memory] Chat metadata is not assignable in this SillyTavern build.', error);
            return [];
        }
    }

    function cancelPendingChatSave() {
        window.clearTimeout(chatSaveTimer);
        chatSaveTimer = null;
        pendingMetadataSave = null;
        pendingChatVerification?.controller?.abort();
        pendingChatVerification = null;
        verifiedChatSaveTarget = null;
        verifiedChatMessageCount = 0;
        chatSaveRevision += 1;
    }

    function bindChatSaveGuard() {
        const context = getContext();
        const source = context?.eventSource || window.eventSource;
        const types = context?.eventTypes || context?.event_types || window.event_types;
        if (!source?.on || source === chatSaveEventSource) return;
        chatSaveEventSource = source;
        source.on(types?.CHAT_CHANGED || 'chat_changed', cancelPendingChatSave);
    }

    function captureChatSaveTarget(context = getContext()) {
        bindChatSaveGuard();
        return {
            revision: chatSaveRevision,
            sessionId: getSessionAliases(getCurrentSessionParts(context))[0] || null,
            chatId: context?.chatId,
            characterId: context?.characterId,
            groupId: context?.groupId,
            chat: context?.chat,
            firstMessage: context?.chat?.[0],
            messageCount: context?.chat?.length || 0,
            metadata: getChatMetadataSources(context),
        };
    }

    function isChatSaveTargetCurrent(target, context = getContext()) {
        if (!target?.sessionId || target.revision !== chatSaveRevision) return false;
        return target.sessionId === (getSessionAliases(getCurrentSessionParts(context))[0] || null)
            && target.chatId === context?.chatId
            && target.characterId === context?.characterId
            && target.groupId === context?.groupId
            && target.chat === context?.chat
            && target.firstMessage === context?.chat?.[0]
            && target.messageCount <= (context?.chat?.length || 0)
            && target.metadata.every((metadata) => getChatMetadataSources(context).includes(metadata));
    }

    async function verifyPersistedChat(target, context) {
        if (Array.isArray(context?.chat) && !context.chat.length) return false;
        // Native SillyTavern exposes authenticated request headers. Other hosts keep
        // the target guard, without assuming that they implement these endpoints.
        if (typeof context?.getRequestHeaders !== 'function') return true;
        if (!Array.isArray(context.chat) || !target.chatId) return false;
        if (verifiedChatSaveTarget && isChatSaveTargetCurrent(verifiedChatSaveTarget, context)
            && target.messageCount >= verifiedChatMessageCount) return true;

        const character = context.characters?.[context.characterId];
        if (!target.groupId && !character?.avatar) return false;
        if (pendingChatVerification?.target.messageCount === target.messageCount
            && isChatSaveTargetCurrent(pendingChatVerification.target, context)) {
            return pendingChatVerification.result;
        }
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const pending = { target, controller, result: readPersistedChat(target, context, character, controller) };
        pendingChatVerification = pending;
        try {
            return await pending.result;
        } finally {
            if (pendingChatVerification === pending) pendingChatVerification = null;
        }
    }

    async function readPersistedChat(target, context, character, controller) {
        const endpoint = target.groupId ? '/api/chats/group/get' : '/api/chats/get';
        const body = target.groupId
            ? { id: target.chatId }
            : { ch_name: character.name, file_name: target.chatId, avatar_url: character.avatar };
        const timeout = controller ? window.setTimeout(() => controller.abort(), 10000) : null;
        let persisted;
        try {
            const response = await (window.fetch || fetch)(endpoint, {
                method: 'POST',
                headers: context.getRequestHeaders(),
                cache: 'no-store',
                body: JSON.stringify(body),
                ...(controller ? { signal: controller.signal } : {}),
            });
            if (!response.ok) throw new Error(`聊天保存前核对失败 (${response.status})`);
            persisted = await response.json();
        } finally {
            if (timeout !== null) window.clearTimeout(timeout);
        }
        if (!Array.isArray(persisted)) throw new Error('聊天保存前核对返回了无效数据');
        if (!isChatSaveTargetCurrent(target)) return false;
        // Native JSONL responses include the header as their first array element.
        const persistedMessageCount = Math.max(0, persisted.length - 1);
        if (persistedMessageCount > target.messageCount) {
            console.warn('[yuzuki-Memory SaveGuard] Refused to overwrite a longer saved chat.', {
                persistedMessageCount,
                currentMessageCount: target.messageCount,
            });
            return false;
        }
        verifiedChatSaveTarget = target;
        verifiedChatMessageCount = target.messageCount;
        return true;
    }

    async function waitForNativeSave(target) {
        const startedAt = Date.now();
        while (YuzukiMemory.settingsBridge?.isChatSaving?.()) {
            if (sessionSwitching || !isChatSaveTargetCurrent(target)) return false;
            if (Date.now() - startedAt >= 10000) throw new Error('等待酒馆完成保存超时');
            await new Promise((resolve) => window.setTimeout(resolve, 100));
        }
        return !sessionSwitching && isChatSaveTargetCurrent(target);
    }

    async function saveChatForTarget(target, options = {}) {
        const context = getContext();
        if (sessionSwitching || !isChatSaveTargetCurrent(target, context)
            || (activeSessionId && target.sessionId !== activeSessionId)) return false;
        try {
            // SillyTavern 1.19 saveMetadata delegates to saveChatConditional and writes
            // the entire chat too. Loading state must not call either save API.
            if (options.allowFullChat === false) return false;
            if (Array.isArray(context?.chat) && !context.chat.length) return false;
            // The native save API waits internally and then reads live chat globals.
            // Wait here instead, so a queued save can still be cancelled on a switch.
            if (YuzukiMemory.settingsBridge?.isChatSaving?.()
                && !await waitForNativeSave(target)) return false;
            if (typeof context?.getRequestHeaders === 'function'
                && !await verifyPersistedChat(target, context)) return false;
            if (YuzukiMemory.settingsBridge?.isChatSaving?.()
                && !await waitForNativeSave(target)) return false;
            if (sessionSwitching || !isChatSaveTargetCurrent(target)) return false;
            if (options.metadataOnly && typeof context?.saveMetadata === 'function') {
                await context.saveMetadata();
                return true;
            }
            if (typeof context?.saveChat === 'function') {
                await context.saveChat();
                return true;
            }
            if (typeof window.saveChatConditional === 'function') {
                await window.saveChatConditional();
                return true;
            }
            if (typeof window.saveChat === 'function') {
                await window.saveChat();
                return true;
            }
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to save guarded chat changes.', error);
        }
        return false;
    }

    function scheduleChatSave(context = getContext(), immediate = false, allowFullChat = true) {
        window.clearTimeout(chatSaveTimer);
        const target = captureChatSaveTarget(context);
        allowFullChat = allowFullChat && !sessionSwitching;
        target.allowFullChat = allowFullChat;
        pendingMetadataSave = target;
        // Migrations may update local state during a switch, but must wait for readiness to save.
        if (sessionSwitching) return;
        if (immediate) {
            pendingMetadataSave = null;
            void saveChatForTarget(target, { metadataOnly: true, allowFullChat });
            return;
        }
        chatSaveTimer = window.setTimeout(() => {
            chatSaveTimer = null;
            pendingMetadataSave = null;
            void saveChatForTarget(target, { metadataOnly: true, allowFullChat });
        }, CHAT_SAVE_DEBOUNCE_MS);
    }

    function writeChatMetadataState(state, options = {}) {
        const context = getContext();
        const metadataTargets = getChatMetadataTargets(context);
        if (!metadataTargets.length) return false;
        metadataTargets.forEach((metadata) => {
            metadata[CHAT_METADATA_KEY] = state;
        });
        scheduleChatSave(context, !!options.immediate, options.allowFullChat !== false);
        return true;
    }

    function countRecords(state) {
        if (!state?.records || typeof state.records !== 'object') return 0;
        return Object.values(state.records).reduce((sum, records) => sum + (Array.isArray(records) ? records.length : 0), 0);
    }

    function countMeaningfulRecords(state) {
        if (!state?.records || typeof state.records !== 'object') return 0;
        return Object.entries(state.records).reduce((sum, [tableId, records]) => {
            if (!Array.isArray(records)) return sum;
            return sum + records.filter((record) => {
                const values = record?.values && typeof record.values === 'object' ? record.values : {};
                return Object.entries(values).some(([field, value]) => {
                    const text = String(value || '').trim();
                    if (!text) return false;
                    if (tableId === 'memory_summary' && field === '总结标题' && /^(?:主[线線]|支[线線])(?:[总總][结結])/.test(text)) return false;
                    return true;
                });
            }).length;
        }, 0);
    }

    function getTimestamp(state) {
        return Number(state?.updatedAt || state?.ts || 0);
    }

    function pickNewestState(candidates) {
        return candidates
            .filter((state) => state && typeof state === 'object')
            .sort((a, b) => getTimestamp(b) - getTimestamp(a))[0] || null;
    }

    function pickBestState(candidates) {
        const valid = candidates
            .filter((state) => state && typeof state === 'object')
            .sort((a, b) => getTimestamp(b) - getTimestamp(a));
        if (!valid.length) return null;

        const newest = valid[0];
        const newestCount = countMeaningfulRecords(newest);
        const richest = [...valid].sort((a, b) => countMeaningfulRecords(b) - countMeaningfulRecords(a))[0];
        const richestCount = countMeaningfulRecords(richest);
        if (richest !== newest && richestCount > 0 && newestCount === 0 && newest?.saveOrigin !== 'manual') {
            console.warn('[yuzuki-Memory] Empty newest state ignored; using richer saved chat memory.', {
                newestUpdatedAt: getTimestamp(newest),
                richestUpdatedAt: getTimestamp(richest),
                newestCount,
                richestCount,
            });
            return richest;
        }
        return newest;
    }

    function getManualEditTimestamp(state) {
        const explicit = Number(state?.manualEditedAt || 0);
        if (explicit > 0) return explicit;
        return state?.saveOrigin === 'manual' ? getTimestamp(state) : 0;
    }

    function getWorldbookSelectionTimestamp(state) {
        const selection = state?.settings?.worldbookSelection;
        const explicit = Number(selection?.updatedAt || 0);
        return explicit > 0 ? explicit : getManualEditTimestamp(state);
    }

    function getStoryDirectorEnabledTimestamp(state) {
        const explicit = Number(state?.storyDirector?.enabledUpdatedAt || 0);
        return explicit > 0 ? explicit : 0;
    }

    function recoverNewerManualWorldbookSelection(metadataState, localStates = []) {
        if (!metadataState || typeof metadataState !== 'object') {
            return { state: metadataState, recovered: false };
        }
        const localState = localStates
            .filter((state) => state?.settings?.worldbookSelection && typeof state.settings.worldbookSelection === 'object')
            .sort((left, right) => getWorldbookSelectionTimestamp(right) - getWorldbookSelectionTimestamp(left))[0] || null;
        if (!localState) return { state: metadataState, recovered: false };

        const localSelectionAt = getWorldbookSelectionTimestamp(localState);
        const metadataSelectionAt = getWorldbookSelectionTimestamp(metadataState);
        if (!localSelectionAt || localSelectionAt <= metadataSelectionAt) {
            return { state: metadataState, recovered: false };
        }

        return {
            state: {
                ...metadataState,
                manualEditedAt: Math.max(getManualEditTimestamp(metadataState), getManualEditTimestamp(localState)),
                settings: {
                    ...(metadataState.settings || {}),
                    worldbookSelection: clone(localState.settings.worldbookSelection),
                },
            },
            recovered: true,
        };
    }

    function recoverNewerStoryDirectorEnabled(metadataState, localStates = []) {
        if (!metadataState || typeof metadataState !== 'object') {
            return { state: metadataState, recovered: false };
        }
        const localState = localStates
            .filter((state) => typeof state?.storyDirector?.enabled === 'boolean')
            .sort((left, right) => getStoryDirectorEnabledTimestamp(right) - getStoryDirectorEnabledTimestamp(left))[0] || null;
        if (!localState) return { state: metadataState, recovered: false };

        const localEnabledAt = getStoryDirectorEnabledTimestamp(localState);
        const metadataEnabledAt = getStoryDirectorEnabledTimestamp(metadataState);
        if (!localEnabledAt || localEnabledAt <= metadataEnabledAt) {
            return { state: metadataState, recovered: false };
        }

        const enabled = localState.storyDirector.enabled === true;
        const metadataDirector = metadataState.storyDirector && typeof metadataState.storyDirector === 'object'
            ? metadataState.storyDirector
            : {};
        return {
            state: {
                ...metadataState,
                manualEditedAt: Math.max(getManualEditTimestamp(metadataState), getManualEditTimestamp(localState)),
                storyDirector: {
                    ...metadataDirector,
                    enabled,
                    enabledUpdatedAt: localEnabledAt,
                    pendingCard: enabled ? String(metadataDirector.pendingCard || '') : '',
                    source: enabled && metadataDirector.source && typeof metadataDirector.source === 'object'
                        ? metadataDirector.source
                        : null,
                    status: enabled
                        ? (metadataDirector.status === 'disabled' ? 'idle' : String(metadataDirector.status || 'idle'))
                        : 'disabled',
                    lastError: enabled ? String(metadataDirector.lastError || '') : '',
                },
            },
            recovered: true,
        };
    }

    function extractSessionChatId(sessionId) {
        const text = String(sessionId || '');
        if (text.startsWith('char:')) return text.split(':').slice(2).join(':');
        if (text.startsWith('group:')) return text.split(':').slice(2).join(':');
        if (text.startsWith('chat:')) return text.slice(5);
        const parts = getCurrentSessionParts();
        return parts && text.endsWith(`_${parts.chatId}`) ? parts.chatId : text;
    }

    function isCompatibleStateSession(state, sessionId) {
        if (!state || typeof state !== 'object') return false;
        const aliases = uniqueValues([sessionId, ...getCurrentSessionAliases()]);
        const stateIds = uniqueValues([state.sessionId, state.id, ...(Array.isArray(state.sessionAliases) ? state.sessionAliases : [])]);
        if (!stateIds.length) return true;
        if (stateIds.some((id) => aliases.includes(id))) return true;
        const targetChatId = extractSessionChatId(sessionId);
        return !!targetChatId && stateIds.some((id) => extractSessionChatId(id) === targetChatId);
    }

    function isMigratableChatMetadataState(state, sessionId) {
        if (!state || typeof state !== 'object' || !sessionId) return false;
        if (isCompatibleStateSession(state, sessionId)) return true;
        const hasTables = Array.isArray(state.tables) && state.tables.length > 0;
        const hasRecords = countRecords(state) > 0 || countMeaningfulRecords(state) > 0;
        if (!hasTables && !hasRecords) return false;

        const stateIds = uniqueValues([state.sessionId, state.id, ...(Array.isArray(state.sessionAliases) ? state.sessionAliases : [])]);
        const currentAliases = getCurrentSessionAliases();
        if (!currentAliases.includes(sessionId)) return false;
        console.info('[yuzuki-Memory] Chat metadata session mismatch treated as branch/create-chat migration.', {
            from: stateIds,
            to: sessionId,
        });
        return true;
    }

    function getBranchParentSessionAliases(sessionId) {
        if (!sessionId || sessionId !== getCurrentSessionId()) return [];
        const context = getContext();
        const parts = getCurrentSessionParts(context);
        const parentChatId = String(getChatMetadataValue('main_chat', context) || '').trim();
        if (!parts || !parentChatId || parentChatId === parts.chatId) return [];
        return getSessionAliases({ ...parts, chatId: parentChatId });
    }

    function loadBranchParentState(sessionId) {
        const parentAliases = getBranchParentSessionAliases(sessionId);
        if (!parentAliases.length) return null;

        const parentAliasSet = new Set(parentAliases);
        const candidates = parentAliases
            .map((parentSessionId) => {
                try {
                    const key = getStorageKey(parentSessionId);
                    const raw = key ? localStorage.getItem(key) : '';
                    if (!raw) return null;
                    const parsed = JSON.parse(raw);
                    const stateIds = uniqueValues([
                        parsed?.sessionId,
                        parsed?.id,
                        ...(Array.isArray(parsed?.sessionAliases) ? parsed.sessionAliases : []),
                    ]);
                    return !stateIds.length || stateIds.some((id) => parentAliasSet.has(id)) ? parsed : null;
                } catch (error) {
                    console.warn('[yuzuki-Memory] Failed to read branch parent cache.', {
                        parentSessionId,
                        error,
                    });
                    return null;
                }
            })
            .filter(Boolean);

        const inherited = pickBestState(candidates);
        if (inherited) {
            console.info('[yuzuki-Memory] Inheriting memory state from branch parent.', {
                from: inherited.sessionId || parentAliases[0],
                to: sessionId,
            });
        }
        return inherited;
    }

    function rebaseInheritedFloorBoundRecord(record, sourceFloorScope, targetFloorScope) {
        if (!record || typeof record !== 'object' || !sourceFloorScope || !targetFloorScope) return record;
        const recordScope = getRecordFloorScope(record, sourceFloorScope);
        const rebaseScope = (scope, fallback = recordScope) => {
            const normalized = normalizeFloorScope(scope, fallback);
            return normalized?.kind === 'session' && isSameFloorScope(normalized, sourceFloorScope)
                ? clone(targetFloorScope) : normalized;
        };
        record.floorScope = rebaseScope(record.floorScope, recordScope);

        const task = record?.meta?.yzmMemoryTask;
        if (task && typeof task === 'object') {
            task.floorScope = rebaseScope(task.floorScope, recordScope);
            if (task.range && typeof task.range === 'object') {
                task.range = {
                    ...task.range,
                    floorScope: rebaseScope(task.range.floorScope, task.floorScope),
                };
            }
        }

        if (Array.isArray(record.summarySegments)) {
            record.summarySegments = record.summarySegments.map((segment) => {
                const segmentScope = rebaseScope(segment?.floorScope, record.floorScope);
                return {
                    ...(segment && typeof segment === 'object' ? segment : {}),
                    floorScope: segmentScope,
                    ...(segment?.range && typeof segment.range === 'object' ? {
                        range: {
                            ...segment.range,
                            floorScope: rebaseScope(segment.range.floorScope, segmentScope),
                        },
                    } : {}),
                };
            });
        }

        if (record.plotItemMeta && typeof record.plotItemMeta === 'object') {
            ['main', 'branch'].forEach((kind) => {
                if (!Array.isArray(record.plotItemMeta[kind])) return;
                record.plotItemMeta[kind] = record.plotItemMeta[kind].map((meta) => {
                    const metaScope = rebaseScope(meta?.floorScope, record.floorScope);
                    return {
                        ...(meta && typeof meta === 'object' ? meta : {}),
                        floorScope: metaScope,
                        ...(meta?.sourceRange && typeof meta.sourceRange === 'object' ? {
                            sourceRange: {
                                ...meta.sourceRange,
                                floorScope: rebaseScope(meta.sourceRange.floorScope, metaScope),
                            },
                        } : {}),
                    };
                });
            });
        }
        rebaseExplicitFloorScopes(
            record.deletedPlotItemIdentities,
            sourceFloorScope,
            targetFloorScope,
        );
        return record;
    }

    function rebaseExplicitFloorScopes(value, sourceFloorScope, targetFloorScope) {
        if (!value || typeof value !== 'object') return value;
        if (Array.isArray(value)) {
            value.forEach((item) => rebaseExplicitFloorScopes(item, sourceFloorScope, targetFloorScope));
            return value;
        }
        Object.entries(value).forEach(([key, child]) => {
            if (key === 'floorScope') {
                const normalized = normalizeFloorScope(child);
                if (normalized?.kind === 'session' && isSameFloorScope(normalized, sourceFloorScope)) {
                    value[key] = clone(targetFloorScope);
                }
                return;
            }
            rebaseExplicitFloorScopes(child, sourceFloorScope, targetFloorScope);
        });
        return value;
    }

    function rebaseSessionFloorScopes(state, sessionId) {
        if (!state || typeof state !== 'object' || !sessionId) return state;
        const inherited = clone(state);
        const sourceFloorScope = normalizeFloorScope(
            inherited.currentFloorScope,
            getCurrentFloorScope(inherited.sessionId),
        );
        const targetFloorScope = getCurrentFloorScope(sessionId);
        if (!sourceFloorScope || !targetFloorScope) return inherited;

        // 在覆盖会话 ID 前迁移本篇来源；角色编号、会话名称和分支变化都可能改变 ID。
        // 只认原状态自己的会话及别名，不按楼层、名称或可见性猜测导入记录的归属。
        const sourceIds = uniqueValues([
            sourceFloorScope.id,
            inherited.sessionId,
            ...(Array.isArray(inherited.sessionAliases) ? inherited.sessionAliases : []),
        ]).filter((id) => extractSessionChatId(id) === extractSessionChatId(sourceFloorScope.id));
        sourceIds.forEach((sourceId) => {
            const sourceScope = getCurrentFloorScope(sourceId);
            if (isSameFloorScope(sourceScope, targetFloorScope)) return;

            ['memory_summary', 'plot_summary'].forEach((tableId) => {
                (inherited.records?.[tableId] || []).forEach((record) => (
                    rebaseInheritedFloorBoundRecord(record, sourceScope, targetFloorScope)
                ));
            });
            (inherited.floorLedger?.baselineRecords?.plot_summary || []).forEach((record) => (
                rebaseInheritedFloorBoundRecord(record, sourceScope, targetFloorScope)
            ));
            Object.values(inherited.floorLedger?.entries || {}).forEach((entry) => (
                rebaseExplicitFloorScopes(entry, sourceScope, targetFloorScope)
            ));
        });
        inherited.currentFloorScope = clone(targetFloorScope);
        return inherited;
    }

    function stampSession(state, sessionId) {
        if (!state || typeof state !== 'object') return state;
        return Object.assign({}, state, {
            sessionId,
            sessionAliases: getCurrentSessionAliases(),
        });
    }

    function getDebugInfo(sessionId = getCurrentSessionId(), fallbackState = null) {
        const key = getStorageKey(sessionId);
        let parsed = null;
        let rawLength = 0;
        try {
            const raw = key ? localStorage.getItem(key) : '';
            rawLength = raw ? raw.length : 0;
            parsed = raw ? JSON.parse(raw) : null;
        } catch (error) {
            parsed = { error: String(error?.message || error) };
        }
        const state = fallbackState ? normalizeState(parsed, fallbackState) : parsed;
        return {
            sessionId,
            key,
            rawLength,
            chatMetadataRecordCounts: readChatMetadataState()?.records && typeof readChatMetadataState().records === 'object'
                ? Object.fromEntries(Object.entries(readChatMetadataState().records).map(([tableId, records]) => [tableId, Array.isArray(records) ? records.length : 0]))
                : {},
            tableIds: Array.isArray(state?.tables) ? state.tables.map((table) => table.id) : [],
            recordCounts: state?.records && typeof state.records === 'object'
                ? Object.fromEntries(Object.entries(state.records).map(([tableId, records]) => [tableId, Array.isArray(records) ? records.length : 0]))
                : {},
            activeRecordIds: state?.activeRecordIds || {},
            updatedAt: state?.updatedAt || 0,
            saveOrigin: state?.saveOrigin || '',
        };
    }

    function getLegacyChatSessionId(sessionId) {
        const parts = String(sessionId || '').split(':');
        if (parts[0] !== 'char' || parts.length < 3) return null;
        return `chat:${parts.slice(2).join(':')}`;
    }

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function cleanColumnName(column) {
        return String(column || '').trim().replace(/^[#*]+/, '').trim();
    }

    function normalizeColumnDefinition(column) {
        const value = String(column || '').trim();
        if (!value) return '';
        const match = value.match(/^([#*]+)\s*(.*)$/);
        if (!match) return value;
        const modifiers = Array.from(new Set(match[1].split(''))).join('');
        const name = match[2].trim();
        return name ? `${modifiers}${name}` : '';
    }

    function normalizeGlobalTableColumnEntry(rawEntry, fallbackIndex = 0) {
        const source = typeof rawEntry === 'string'
            ? { definition: rawEntry, index: fallbackIndex }
            : (rawEntry && typeof rawEntry === 'object' ? rawEntry : {});
        const definition = normalizeColumnDefinition(source.definition ?? source.column ?? source.name);
        if (!definition) return null;
        const index = Number(source.index);
        const section = Number(source.section);
        const sectionIndex = Number(source.sectionIndex);
        return {
            definition,
            index: Number.isInteger(index) && index >= 0 ? index : fallbackIndex,
            ...(Number.isInteger(section) && section >= 0 && section <= 3 ? { section } : {}),
            ...(Number.isInteger(sectionIndex) && sectionIndex >= 0 ? { sectionIndex } : {}),
        };
    }

    function normalizeGlobalTableColumnsMap(rawValue = {}) {
        const source = rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue) ? rawValue : {};
        return Object.fromEntries(Object.entries(source).map(([tableId, rawEntries]) => {
            const seen = new Set();
            const entries = (Array.isArray(rawEntries) ? rawEntries : [])
                .map(normalizeGlobalTableColumnEntry)
                .filter((entry) => {
                    const name = cleanColumnName(entry?.definition);
                    if (!name || seen.has(name)) return false;
                    seen.add(name);
                    return true;
                });
            return [String(tableId || '').trim(), entries];
        }).filter(([tableId, entries]) => tableId && entries.length));
    }

    function getGlobalTableColumnsMap() {
        try {
            const rawValue = YuzukiMemory.GlobalSettings?.get?.(GLOBAL_TABLE_COLUMNS_STORAGE_KEY, {})
                ?? JSON.parse(localStorage.getItem(GLOBAL_TABLE_COLUMNS_STORAGE_KEY) || '{}');
            return normalizeGlobalTableColumnsMap(rawValue);
        } catch (_error) {
            return {};
        }
    }

    function getGlobalTableColumns(tableId) {
        const id = String(tableId || '').trim();
        return clone(getGlobalTableColumnsMap()[id] || []);
    }

    function setGlobalTableColumns(tableId, entries = []) {
        const id = String(tableId || '').trim();
        if (!id) return [];
        const normalized = normalizeGlobalTableColumnsMap({ [id]: entries })[id] || [];
        const next = getGlobalTableColumnsMap();
        if (normalized.length) next[id] = normalized;
        else delete next[id];
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(GLOBAL_TABLE_COLUMNS_STORAGE_KEY, next);
        } else {
            try {
                localStorage.setItem(GLOBAL_TABLE_COLUMNS_STORAGE_KEY, JSON.stringify(next));
            } catch (_error) {
                // Global columns remain available for the current session if persistence is blocked.
            }
        }
        return clone(normalized);
    }

    function normalizeDirectCharacterStatusBreaks(table, columnCount) {
        if (table?.id !== 'character_status') return null;
        const breaks = Array.isArray(table?.characterStatusBreaks)
            ? table.characterStatusBreaks.map(Number)
            : [];
        if (breaks.length !== 3 || !breaks.every(Number.isInteger)) return null;
        const [headerEnd, overviewEnd, attributeEnd] = breaks;
        if (headerEnd < 1 || overviewEnd < headerEnd || attributeEnd < overviewEnd || attributeEnd > columnCount) return null;
        return [headerEnd, overviewEnd, attributeEnd];
    }

    function mergeGlobalTableColumns(table, columns, characterStatusBreaks = null) {
        const definitions = [];
        const seen = new Set();
        (Array.isArray(columns) ? columns : []).map(normalizeColumnDefinition).filter(Boolean).forEach((definition) => {
            const name = cleanColumnName(definition);
            if (!name || seen.has(name)) return;
            seen.add(name);
            definitions.push(definition);
        });
        const entries = getGlobalTableColumns(table?.id).sort((left, right) => left.index - right.index);
        const breaks = Array.isArray(characterStatusBreaks) ? [...characterStatusBreaks] : null;

        entries.forEach((entry) => {
            const name = cleanColumnName(entry.definition);
            const existingIndex = definitions.findIndex((definition) => cleanColumnName(definition) === name);
            if (existingIndex >= 0) {
                definitions[existingIndex] = entry.definition;
                return;
            }

            let insertIndex = Math.min(Math.max(0, entry.index), definitions.length);
            if (table?.id === 'character_status' && breaks && Number.isInteger(entry.section)) {
                const starts = [0, breaks[0], breaks[1], breaks[2]];
                const ends = [breaks[0], breaks[1], breaks[2], definitions.length];
                const section = entry.section;
                const offset = Math.min(Math.max(0, Number(entry.sectionIndex) || 0), Math.max(0, ends[section] - starts[section]));
                insertIndex = starts[section] + offset;
                for (let index = section; index < breaks.length; index += 1) breaks[index] += 1;
            }
            definitions.splice(insertIndex, 0, entry.definition);
        });

        return {
            columns: definitions,
            characterStatusBreaks: breaks,
        };
    }

    function applyGlobalTableColumnsToState(state) {
        if (!state || !Array.isArray(state.tables)) return state;
        state.tables = state.tables.map((table) => {
            if (!table || !table.id) return table;
            const currentBreaks = normalizeDirectCharacterStatusBreaks(table, Array.isArray(table.columns) ? table.columns.length : 0);
            const merged = mergeGlobalTableColumns(table, table.columns, currentBreaks);
            return {
                ...table,
                columns: merged.columns,
                ...(merged.characterStatusBreaks ? { characterStatusBreaks: merged.characterStatusBreaks } : {}),
            };
        });
        return state;
    }

    function getSummaryFieldAliases(field) {
        const aliases = {
            总结标题: ['总结标题', '标题', 'title', 'name'],
            核心角色: ['核心角色', '角色名', '主视角', 'character'],
            楼层数: ['楼层数', '楼层范围', '楼层', 'range', 'floors'],
            总结内容: ['总结内容', 'summary', 'content', '内容', '正文', '时间线'],
            未解决问题: ['未解决问题', 'unresolved', '问题'],
            备注: ['备注', 'remark', 'note', 'notes'],
        };
        return aliases[field] || [field];
    }

    function parseSummaryOrderRange(value) {
        const matches = [...String(value || '').matchAll(/(\d+)\s*(?:-|~|－|—|至|到)\s*(\d+)/g)];
        if (!matches.length) return null;
        return matches.reduce((earliest, match) => {
            const first = Math.max(0, Math.round(Number(match[1]) || 0));
            const second = Math.max(0, Math.round(Number(match[2]) || 0));
            const range = { start: Math.min(first, second), end: Math.max(first, second) };
            if (!earliest || range.start < earliest.start || (range.start === earliest.start && range.end < earliest.end)) {
                return range;
            }
            return earliest;
        }, null);
    }

    function getSummaryOrderRange(source) {
        if (Array.isArray(source?.summarySegments) && source.summarySegments.length) {
            const segmentRanges = source.summarySegments.map((segment) => getSummaryOrderRange(segment)).filter(Boolean);
            if (segmentRanges.length) {
                return segmentRanges.reduce((earliest, range) => (
                    range.start < earliest.start || (range.start === earliest.start && range.end < earliest.end)
                        ? range
                        : earliest
                ));
            }
        }
        if (source?.floor !== undefined) {
            const floorRange = parseSummaryOrderRange(source.floor);
            if (floorRange) return floorRange;
        }
        const values = source?.values && typeof source.values === 'object' ? source.values : {};
        const valueRange = parseSummaryOrderRange(getFirstDefinedValue(values, '楼层数'));
        if (valueRange) return valueRange;
        const storedRange = source?.range || source?.meta?.yzmMemoryTask?.range;
        const storedStart = Number(storedRange?.start);
        const storedEnd = Number(storedRange?.end);
        if (Number.isFinite(storedStart) && Number.isFinite(storedEnd) && storedEnd > storedStart) {
            return { start: Math.max(0, storedStart), end: Math.max(storedStart, storedEnd) };
        }
        return null;
    }

    function getSummaryOrderScope(source, fallback = null) {
        return normalizeFloorScope(
            source?.floorScope
            || source?.range?.floorScope
            || source?.meta?.yzmMemoryTask?.floorScope
            || source?.meta?.yzmMemoryTask?.range?.floorScope,
            fallback,
        );
    }

    function sortSummaryItems(items = [], options = {}) {
        const source = Array.isArray(items) ? items : [];
        const scopeOrder = new Map();
        const prepared = source.map((item, index) => {
            const fallbackScope = options.getFallbackScope?.(item) || null;
            const scope = getSummaryOrderScope(item, fallbackScope);
            const scopeKey = String(scope?.id || scope?.label || scope?.kind || '');
            if (!scopeOrder.has(scopeKey)) scopeOrder.set(scopeKey, scopeOrder.size);
            return { item, index, scopeKey, range: getSummaryOrderRange(item) };
        });
        prepared.sort((left, right) => {
            const scopeDelta = (scopeOrder.get(left.scopeKey) || 0) - (scopeOrder.get(right.scopeKey) || 0);
            if (scopeDelta) return scopeDelta;
            const leftStart = left.range?.start ?? Number.MAX_SAFE_INTEGER;
            const rightStart = right.range?.start ?? Number.MAX_SAFE_INTEGER;
            if (leftStart !== rightStart) return leftStart - rightStart;
            const leftEnd = left.range?.end ?? Number.MAX_SAFE_INTEGER;
            const rightEnd = right.range?.end ?? Number.MAX_SAFE_INTEGER;
            if (leftEnd !== rightEnd) return leftEnd - rightEnd;
            return left.index - right.index;
        });
        return prepared.map((entry) => entry.item);
    }

    function sortSummarySegments(segments = [], fallbackScope = null) {
        return sortSummaryItems(segments, { getFallbackScope: () => fallbackScope });
    }

    function syncOrderedSummarySegments(record) {
        if (!Array.isArray(record?.summarySegments) || !record.summarySegments.length) return record;
        const recordScope = getRecordFloorScope(record);
        record.summarySegments = sortSummarySegments(record.summarySegments, recordScope);
        record.values = record.values && typeof record.values === 'object' ? record.values : {};
        record.values.楼层数 = record.summarySegments.map((segment) => String(segment?.floor || '').trim()).filter(Boolean).join('\n');
        record.values.总结内容 = record.summarySegments.map((segment) => String(segment?.summary || '').trim()).filter(Boolean).join('\n');
        const unresolved = record.summarySegments.map((segment) => String(segment?.unresolved || '').trim()).filter(Boolean);
        const remarks = record.summarySegments.map((segment) => String(segment?.remark || '').trim()).filter(Boolean);
        if (unresolved.length) record.values.未解决问题 = unresolved.join('\n');
        if (remarks.length) record.values.备注 = remarks.join('\n');
        return record;
    }

    function hasManualSummaryOrder(records) {
        return Array.isArray(records) && records.some((record) => Number.isInteger(record?.summaryAutoIndex));
    }

    // The array carries the manual order. Retain the original scope and tie order for reset.
    function setSummaryOrder(records, orderedIds = null) {
        const byId = new Map(records.map((record) => [record.id, record]));
        if (orderedIds === null) {
            const restored = [...records].sort((a, b) =>
                (a.summaryAutoIndex ?? Infinity) - (b.summaryAutoIndex ?? Infinity));
            restored.forEach((record) => delete record.summaryAutoIndex);
            return sortSummaryRecords(restored);
        }
        if (orderedIds.length !== records.length || new Set(orderedIds).size !== records.length
            || orderedIds.some((id) => !byId.has(id))) return null;
        rememberSummaryIndexes(records);
        return orderedIds.map((id) => byId.get(id));
    }

    function rememberSummaryIndexes(records) {
        let next = records.reduce((max, record) => Math.max(max, record.summaryAutoIndex ?? -1), -1) + 1;
        records.forEach((record) => { record.summaryAutoIndex ??= next++; });
    }

    function sortSummaryRecords(records = []) {
        if (hasManualSummaryOrder(records)) return [...records];
        return sortSummaryItems(records, {
            getFallbackScope: (record) => getRecordFloorScope(record),
        });
    }

    function sortSummaryRecordsInState(state) {
        if (!state?.records || !Array.isArray(state.records.memory_summary)) return state;
        if (hasManualSummaryOrder(state.records.memory_summary)) rememberSummaryIndexes(state.records.memory_summary);
        state.records.memory_summary = sortSummaryRecords(
            state.records.memory_summary.map((record) => syncOrderedSummarySegments(record)),
        );
        return state;
    }

    function getFirstDefinedValue(source, field) {
        for (const name of getSummaryFieldAliases(field)) {
            const value = String(source?.[name] ?? '').trim();
            if (value) return value;
        }
        return '';
    }

    function stripStoredSummaryHeading(value, kind, character = '') {
        let source = String(value || '').trim();
        const expectedKind = kind === 'branch' ? '支线' : '主线';
        const expectedCharacter = String(character || '').trim().toLowerCase();
        while (source) {
            const match = source.match(/^【\s*(主[线線]|支[线線])(?:[总總][结結]|[剧劇]情)\s*(?:[:：\-－—]\s*([^】]+?))?\s*】\s*/);
            if (!match || match[1].replace(/線/g, '线') !== expectedKind) break;
            const headingCharacter = String(match[2] || '').trim().toLowerCase();
            if (expectedKind === '支线' && headingCharacter && headingCharacter !== expectedCharacter) break;
            source = source.slice(match[0].length).trim();
        }
        return source;
    }

    function normalizeStoredSummaryRecord(record, values) {
        const kind = /支[线線]/.test(String(values?.总结标题 || '')) ? 'branch' : 'main';
        const character = String(values?.核心角色 || '').trim();
        values.总结内容 = stripStoredSummaryHeading(values.总结内容, kind, character);
        const summarySegments = Array.isArray(record?.summarySegments)
            ? record.summarySegments.map((segment) => ({
                ...segment,
                summary: stripStoredSummaryHeading(segment?.summary, kind, character),
            }))
            : record?.summarySegments;
        return syncOrderedSummarySegments({
            ...record,
            values,
            ...(Array.isArray(summarySegments) ? { summarySegments } : {}),
        });
    }

    function normalizeTableColumns(table, fallback, options = {}) {
        const rawColumns = Array.isArray(table?.columns)
            ? table.columns.map(normalizeColumnDefinition).filter(Boolean)
            : ['名称', '内容'];
        const fallbackTable = Array.isArray(fallback?.tables)
            ? fallback.tables.find((entry) => entry.id === table?.id)
            : null;
        if (!fallbackTable) return rawColumns;

        const fallbackColumns = Array.isArray(fallbackTable.columns) ? fallbackTable.columns : [];
        // A global custom-table definition is only the template for sessions that do not
        // have the table yet. Existing sessions own their local structure; cross-session
        // additions are merged separately through the explicit [column] syntax.
        if (String(table?.id || '').startsWith('custom_')) return rawColumns;
        const legacyCharacterStatusColumns = ['角色名', '好感度', '疲劳值', '力量', '敏捷', '智力', '魅力', '幸运', '#奇遇', '剧情规划'];
        const usesLegacyCharacterStatusDefault = table?.id === 'character_status'
            && Number(options.rawDefaultRevision || 1) < 16
            && rawColumns.length === legacyCharacterStatusColumns.length
            && rawColumns.every((column, index) => column === legacyCharacterStatusColumns[index]);
        if (usesLegacyCharacterStatusDefault) return [...fallbackColumns];
        const rawNames = rawColumns.map(cleanColumnName);
        const fallbackNames = fallbackColumns.map(cleanColumnName);
        const matchesDefaultShape = rawNames.length === fallbackNames.length
            && rawNames.every((name, index) => name === fallbackNames[index]);
        if (table?.id === 'plot_summary' && matchesDefaultShape) return [...fallbackColumns];
        if (table?.id === 'memory_summary') {
            return [...fallbackColumns];
        }
        const usesUnmodifiedDefaultColumns = matchesDefaultShape
            && rawColumns.every((column, index) => column === rawNames[index]);
        if (table?.id === 'character_profile'
            && Number(options.rawDefaultRevision || 1) < 14
            && usesUnmodifiedDefaultColumns) {
            return [...fallbackColumns];
        }
        const allRawColumnsPrefixed = rawColumns.length > 0 && rawColumns.every((column) => column.startsWith('#'));
        return matchesDefaultShape && allRawColumnsPrefixed ? [...fallbackColumns] : rawColumns;
    }

    function normalizeCharacterStatusBreaks(table, columns, fallbackTable = null) {
        if (table?.id !== 'character_status') return null;
        const validate = (value) => {
            const breaks = Array.isArray(value) ? value.map(Number) : [];
            if (breaks.length !== 3) return null;
            const [headerEnd, overviewEnd, attributeEnd] = breaks;
            if (![headerEnd, overviewEnd, attributeEnd].every(Number.isInteger)) return null;
            if (headerEnd < 1 || overviewEnd < headerEnd || attributeEnd < overviewEnd || attributeEnd > columns.length) return null;
            return [headerEnd, overviewEnd, attributeEnd];
        };
        const fallbackBreaks = validate(fallbackTable?.characterStatusBreaks);
        const fallbackColumns = Array.isArray(fallbackTable?.columns) ? fallbackTable.columns : [];
        const matchesFallback = columns.length === fallbackColumns.length
            && columns.every((column, index) => cleanColumnName(column) === cleanColumnName(fallbackColumns[index]));
        const stored = validate(table?.characterStatusBreaks);
        if (stored) return stored;

        const legacyBreaks = Array.isArray(table?.characterStatusBreaks)
            ? table.characterStatusBreaks.map(Number)
            : [];
        if (legacyBreaks.length === 2) {
            const [overviewEnd, attributeEnd] = legacyBreaks;
            const validLegacy = [overviewEnd, attributeEnd].every(Number.isInteger)
                && overviewEnd >= 1
                && attributeEnd >= overviewEnd
                && attributeEnd <= columns.length;
            if (validLegacy) return matchesFallback && fallbackBreaks
                ? fallbackBreaks
                : [1, overviewEnd, attributeEnd];
        }
        return matchesFallback ? fallbackBreaks : null;
    }

    function normalizeStoryDirectorState(rawValue, fallbackValue = {}, options = {}) {
        const source = rawValue && typeof rawValue === 'object' ? rawValue : {};
        const fallback = fallbackValue && typeof fallbackValue === 'object' ? fallbackValue : {};
        const storedLedgerVersion = Object.prototype.hasOwnProperty.call(source, 'ledgerVersion')
            ? Math.max(0, Math.round(Number(source.ledgerVersion) || 0))
            : 0;
        const legacyLedger = storedLedgerVersion < 2;
        const enabled = typeof source.enabled === 'boolean'
            ? source.enabled
            : (options.legacyEnabled === true || fallback.enabled === true);
        const anchor = !legacyLedger && source.source && typeof source.source === 'object' ? source.source : null;
        const normalizeUserAnchor = (rawAnchor) => {
            if (!rawAnchor || typeof rawAnchor !== 'object') return null;
            const signature = String(rawAnchor.signature || '');
            const sessionId = String(rawAnchor.sessionId || '');
            const messageIndex = Number(rawAnchor.messageIndex);
            if (!signature || !sessionId || !Number.isInteger(messageIndex) || messageIndex < 0) return null;
            return {
                sessionId,
                messageIndex,
                role: 'user',
                swipeId: Math.max(0, Math.round(Number(rawAnchor.swipeId) || 0)),
                signature,
                createdAt: Math.max(0, Math.round(Number(rawAnchor.createdAt) || 0)),
            };
        };
        const rawMessageCards = legacyLedger
            ? []
            : Array.isArray(source.messageCards)
            ? source.messageCards
            : (Array.isArray(fallback.messageCards) ? fallback.messageCards : []);
        const messageCards = rawMessageCards.map((entry) => {
            const user = normalizeUserAnchor(entry?.user);
            const card = String(entry?.card || '').trim();
            if (!user || !card) return null;
            return {
                user,
                card,
                updatedAt: Math.max(0, Math.round(Number(entry?.updatedAt) || 0)),
            };
        }).filter(Boolean).slice(-50);
        return {
            enabled,
            enabledUpdatedAt: Math.max(0, Math.round(Number(source.enabledUpdatedAt ?? fallback.enabledUpdatedAt) || 0)),
            ledgerVersion: 2,
            ledger: legacyLedger ? '' : String(source.ledger ?? fallback.ledger ?? ''),
            pendingCard: legacyLedger ? '' : String(source.pendingCard ?? fallback.pendingCard ?? ''),
            source: anchor ? {
                sessionId: String(anchor.sessionId || ''),
                assistantIndex: Number.isInteger(Number(anchor.assistantIndex)) ? Number(anchor.assistantIndex) : -1,
                messageIndex: Number.isInteger(Number(anchor.messageIndex)) ? Number(anchor.messageIndex) : -1,
                role: anchor.role === 'user' ? 'user' : 'assistant',
                swipeId: Math.max(0, Math.round(Number(anchor.swipeId) || 0)),
                signature: String(anchor.signature || ''),
                createdAt: Math.max(0, Math.round(Number(anchor.createdAt) || 0)),
            } : null,
            messageCards,
            roundBaseline: legacyLedger
                ? 0
                : Math.max(0, Math.round(Number(source.roundBaseline ?? fallback.roundBaseline) || 0)),
            status: legacyLedger ? (enabled ? 'idle' : 'disabled') : String(source.status || fallback.status || 'idle'),
            lastError: legacyLedger ? '' : String(source.lastError || ''),
            updatedAt: Math.max(0, Math.round(Number(source.updatedAt) || 0)),
        };
    }

    function normalizeState(rawState, fallbackState) {
        const fallback = clone(fallbackState);
        if (!rawState || typeof rawState !== 'object') {
            const currentFloorScope = getCurrentFloorScope(fallback?.sessionId || getCurrentSessionId());
            return applyGlobalTableColumnsToState({
                ...fallback,
                floorScopeVersion: FLOOR_SCOPE_VERSION,
                currentFloorScope,
            });
        }

        const defaultRevision = Number(fallback.defaultRevision || 1);
        const rawDefaultRevision = Number(rawState.defaultRevision || 1);

        const tables = Array.isArray(rawState.tables) && rawState.tables.length > 0
            ? rawState.tables
                .filter((table) => table && typeof table === 'object')
                .map((table, index) => {
                    const id = String(table.id || `table_${index}_${Date.now()}`);
                    const fallbackTable = fallback.tables?.find((entry) => entry.id === id) || null;
                    const storedColumns = normalizeTableColumns(table, fallback, { rawDefaultRevision });
                    const storedBreaks = normalizeCharacterStatusBreaks(table, storedColumns, fallbackTable);
                    const merged = mergeGlobalTableColumns({ ...table, id }, storedColumns, storedBreaks);
                    const columns = merged.columns;
                    const characterStatusBreaks = merged.characterStatusBreaks;
                    return {
                        id,
                        name: String((id.startsWith('custom_') && fallbackTable?.name) || table.name || `未命名表${index + 1}`),
                        icon: String((id.startsWith('custom_') && fallbackTable?.icon) || table.icon || 'summary'),
                        columns,
                        ...(characterStatusBreaks ? { characterStatusBreaks } : {}),
                        hidden: !!table.hidden,
                    };
                })
            : fallback.tables;
        const tableIds = new Set(tables.map((table) => table.id));
        const fallbackTables = Array.isArray(fallback.tables) ? fallback.tables : [];
        fallbackTables.forEach((table, fallbackIndex) => {
            if (!table?.id || tableIds.has(table.id)) return;
            const merged = mergeGlobalTableColumns(
                table,
                Array.isArray(table.columns) ? table.columns : ['名称', '内容'],
                normalizeDirectCharacterStatusBreaks(table, Array.isArray(table.columns) ? table.columns.length : 2),
            );
            const normalizedTable = {
                id: String(table.id),
                name: String(table.name || `未命名表${tables.length + 1}`),
                icon: String(table.icon || 'summary'),
                columns: merged.columns,
                ...(merged.characterStatusBreaks ? { characterStatusBreaks: merged.characterStatusBreaks } : {}),
                hidden: !!table.hidden,
            };
            const nextDefaultTable = fallbackTables
                .slice(fallbackIndex + 1)
                .find((entry) => entry?.id && tableIds.has(entry.id));
            const insertIndex = nextDefaultTable
                ? tables.findIndex((entry) => entry.id === nextDefaultTable.id)
                : -1;
            if (insertIndex >= 0) tables.splice(insertIndex, 0, normalizedTable);
            else tables.push(normalizedTable);
            tableIds.add(table.id);
        });

        const firstTableId = tables[0]?.id || '';
        const activeTableId = tables.some((table) => table.id === rawState.activeTableId)
            ? rawState.activeTableId
            : (tables.some((table) => table.id === fallback.activeTableId) ? fallback.activeTableId : firstTableId);
        const activeRecordIds = {};
        Object.entries(rawState.activeRecordIds || {}).forEach(([tableId, recordId]) => {
            if (tableIds.has(tableId)) activeRecordIds[tableId] = recordId;
        });
        const records = {};
        Object.entries(rawState.records || {}).forEach(([tableId, tableRecords]) => {
            const table = tables.find((entry) => entry.id === tableId);
            if (!tableIds.has(tableId) || !table) return;
            records[tableId] = Array.isArray(tableRecords)
                ? tableRecords.map((record) => {
                    const values = Object.fromEntries((table.columns || []).map((column) => {
                        const name = cleanColumnName(column);
                        if (table.id === 'memory_summary') {
                            return [name, getFirstDefinedValue(record?.values, name) || String(record?.values?.[name] ?? record?.values?.[column] ?? '')];
                        }
                        return [name, String(record?.values?.[name] ?? record?.values?.[column] ?? '')];
                    }));
                    if (table.id === 'memory_summary') return normalizeStoredSummaryRecord(record, values);
                    const normalizedRecord = { ...record, values };
                    if (table.id === 'plot_summary') {
                        normalizedRecord.deletedPlotItemIdentities = normalizeDeletedPlotItemIdentities(
                            record?.deletedPlotItemIdentities,
                        );
                    }
                    return normalizedRecord;
                })
                : [];
        });

        const stateSessionId = rawState.sessionId || fallback.sessionId || getCurrentSessionId() || '';
        const currentFloorScope = getCurrentFloorScope(stateSessionId);
        const fallbackRecordScope = Number(rawState.floorScopeVersion || 0) >= FLOOR_SCOPE_VERSION
            ? currentFloorScope
            : createLegacyFloorScope(stateSessionId);
        ['memory_summary', 'plot_summary'].forEach((tableId) => {
            (records[tableId] || []).forEach((record) => ensureRecordFloorScope(record, fallbackRecordScope));
        });
        sortSummaryRecordsInState({ records });
        const hasLegacyHistorianPromptSelection = Object.prototype.hasOwnProperty.call(rawState, 'historianPromptId');
        const hasLegacyHistorianPromptInitialization = Object.prototype.hasOwnProperty.call(rawState, 'historianPromptSelectionInitialized');

        return {
            version: VERSION,
            floorScopeVersion: FLOOR_SCOPE_VERSION,
            currentFloorScope,
            defaultRevision,
            sessionId: rawState.sessionId || fallback.sessionId || '',
            sessionAliases: Array.isArray(rawState.sessionAliases) ? rawState.sessionAliases : [],
            updatedAt: Number(rawState.updatedAt || rawState.ts || fallback.updatedAt || 0),
            ts: Number(rawState.ts || rawState.updatedAt || fallback.ts || 0),
            saveOrigin: String(rawState.saveOrigin || fallback.saveOrigin || ''),
            manualEditedAt: Number(rawState.manualEditedAt || fallback.manualEditedAt || 0),
            tables,
            activeTableId,
            activeRecordIds,
            records,
            floorLedger: rawState.floorLedger && typeof rawState.floorLedger === 'object'
                ? clone(rawState.floorLedger)
                : null,
            promptPresetId: String(rawState.promptPresetId || fallback.promptPresetId || ''),
            ...(hasLegacyHistorianPromptSelection || hasLegacyHistorianPromptInitialization ? {
                historianPromptId: String(rawState.historianPromptId ?? ''),
                historianPromptSelectionInitialized: hasLegacyHistorianPromptInitialization
                    ? rawState.historianPromptSelectionInitialized === true
                    : hasLegacyHistorianPromptSelection,
            } : {}),
            characterStatusPromptId: String(rawState.characterStatusPromptId ?? fallback.characterStatusPromptId ?? ''),
            storyDirector: normalizeStoryDirectorState(rawState.storyDirector, fallback.storyDirector, {
                legacyEnabled: typeof rawState.storyDirector?.enabled !== 'boolean'
                    && YuzukiMemory.GlobalSettings?.get?.('yzm_memory_global_plugin_settings', {})?.enableStoryDirector === true,
            }),
            settings: Object.assign({}, fallback.settings || {}, rawState.settings || {}),
        };
    }

    function loadState(fallbackState, sessionId = getCurrentSessionId(), { readOnly = false } = {}) {
        const keys = getStorageKeys(sessionId);
        if (!keys.length) return normalizeState(null, fallbackState);

        try {
            const localStates = keys
                .map((candidateKey) => {
                    const raw = localStorage.getItem(candidateKey);
                    if (!raw) return null;
                    const parsed = JSON.parse(raw);
                    return isCompatibleStateSession(parsed, sessionId) ? parsed : null;
                })
                .filter(Boolean);

            const metadataState = sessionId === getCurrentSessionId() ? readChatMetadataState() : null;
            const compatibleMetadata = isMigratableChatMetadataState(metadataState, sessionId) ? metadataState : null;
            const recoveredWorldbook = recoverNewerManualWorldbookSelection(compatibleMetadata, localStates);
            const recoveredStoryDirector = recoverNewerStoryDirectorEnabled(recoveredWorldbook.state, localStates);
            const branchParentState = compatibleMetadata ? null : loadBranchParentState(sessionId);
            const sourceCandidate = recoveredStoryDirector.state || branchParentState || pickBestState(localStates);
            const sourceState = sourceCandidate
                ? rebaseSessionFloorScopes(sourceCandidate, sessionId)
                : sourceCandidate;
            const normalized = normalizeState(sourceState ? stampSession(sourceState, sessionId) : null, fallbackState);
            if (readOnly) return normalized;
            const storyDirectorEnabledNeedsMigration = !!sourceState
                && typeof sourceState.storyDirector?.enabled !== 'boolean';
            const storyDirectorLedgerNeedsMigration = !!sourceState
                && Math.max(0, Math.round(Number(sourceState.storyDirector?.ledgerVersion) || 0)) < 2;
            const metadataNeedsMigration = compatibleMetadata
                && !isCompatibleStateSession(compatibleMetadata, sessionId)
                && sessionId === getCurrentSessionId();
            if (metadataNeedsMigration) {
                saveState(normalized, fallbackState, sessionId, {
                    force: true,
                    fromLoad: true,
                    saveOrigin: 'migration',
                    immediate: true,
                    allowDuringSwitch: true,
                });
            } else if (recoveredWorldbook.recovered || recoveredStoryDirector.recovered) {
                saveState(normalized, fallbackState, sessionId, {
                    force: true,
                    fromLoad: true,
                    saveOrigin: recoveredWorldbook.recovered && recoveredStoryDirector.recovered
                        ? 'session-setting-recovery'
                        : (recoveredStoryDirector.recovered ? 'story-director-setting-recovery' : 'worldbook-selection-recovery'),
                    immediate: true,
                    allowDuringSwitch: true,
                });
            } else if (branchParentState) {
                saveState(normalized, fallbackState, sessionId, {
                    force: true,
                    fromLoad: true,
                    saveOrigin: 'branch-inheritance',
                    immediate: true,
                    allowDuringSwitch: true,
                });
            } else if (storyDirectorEnabledNeedsMigration || storyDirectorLedgerNeedsMigration) {
                saveState(normalized, fallbackState, sessionId, {
                    force: true,
                    fromLoad: true,
                    saveOrigin: storyDirectorEnabledNeedsMigration && storyDirectorLedgerNeedsMigration
                        ? 'story-director-migration'
                        : (storyDirectorLedgerNeedsMigration
                            ? 'story-director-ledger-migration'
                            : 'story-director-setting-migration'),
                    immediate: true,
                    allowDuringSwitch: true,
                });
            } else if (!compatibleMetadata && sourceState && sessionId === getCurrentSessionId()) {
                saveState(normalized, fallbackState, sessionId, {
                    force: true,
                    fromLoad: true,
                    saveOrigin: 'migration',
                    immediate: true,
                    allowDuringSwitch: true,
                });
            } else if (sourceState && sourceState.sessionId && sourceState.sessionId !== sessionId) {
                saveState(normalized, fallbackState, sessionId, { force: true, fromLoad: true, saveOrigin: 'migration' });
            }
            return normalized;
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load chat state.', error);
            return normalizeState(null, fallbackState);
        }
    }

    function saveState(state, fallbackState, sessionId = getCurrentSessionId(), options = {}) {
        if (sessionSwitching && !options.allowDuringSwitch) {
            console.log('[yuzuki-Memory] Save skipped while session is switching.');
            return false;
        }

            const key = getStorageKey(sessionId);
            if (!key) return false;

        try {
            const normalized = normalizeState(state, fallbackState || state);
            const now = Date.now();
            const payload = Object.assign({}, normalized, {
                version: VERSION,
                sessionId,
                sessionAliases: sessionId === getCurrentSessionId() ? getCurrentSessionAliases() : [sessionId].filter(Boolean),
                updatedAt: now,
                ts: now,
                saveOrigin: options.saveOrigin || (options.force ? 'manual' : 'auto'),
            });
            if (payload.saveOrigin === 'manual') {
                payload.manualEditedAt = payload.updatedAt;
            }

            const metadataState = sessionId === getCurrentSessionId() ? readChatMetadataState() : null;
            const localState = localStorage.getItem(key) ? JSON.parse(localStorage.getItem(key)) : null;
            const existing = metadataState || pickNewestState([localState]);
            const existingCount = countRecords(existing);
            const payloadCount = countRecords(payload);
            if (!options.force && existingCount > payloadCount && payloadCount <= 2) {
                console.warn('[yuzuki-Memory] Potential empty/default overwrite skipped to protect existing chat memory.', {
                    existingCount,
                    payloadCount,
                    sessionId,
                });
                return false;
            }

            if (options.allowDuringSwitch && !options.force && payloadCount === 0) {
                if (countRecords(existing) > 0) {
                    console.warn('[yuzuki-Memory] Empty switch-time save skipped to protect existing chat memory.');
                    return false;
                }
            }

            const metadataSaved = sessionId === getCurrentSessionId()
                ? writeChatMetadataState(payload, {
                    immediate: !options.fromLoad && (options.force || options.immediate),
                    allowFullChat: !options.fromLoad && options.persistChat !== false,
                })
                : false;
            const localSaved = tryWritePayloadToLocalStorage([getPrimaryStorageKey(sessionId)].filter(Boolean), payload, sessionId);
            const saved = sessionId === getCurrentSessionId() ? (metadataSaved || localSaved) : localSaved;
            if (saved && !options.fromLoad && sessionId === getCurrentSessionId() && window.CustomEvent) {
                window.dispatchEvent(new window.CustomEvent('yzm-memory-context-updated', { detail: { sessionId } }));
            }
            return saved;
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to save chat state.', error);
            return false;
        }
    }

    cleanupLocalStorageForQuota(getCurrentSessionId());

    function bindSessionChange(callback) {
        if (typeof callback !== 'function') return;

        const handleChange = () => {
            const nextSessionId = getCurrentSessionId();
            if (nextSessionId === activeSessionId) return;

            const previousSessionId = activeSessionId;
            cancelPendingChatSave();
            activeSessionId = nextSessionId;
            sessionSwitching = true;
            callback(nextSessionId, previousSessionId);
        };

        activeSessionId = getCurrentSessionId();
        bindChatSaveGuard();

        const context = getContext();
        const eventSource = context?.eventSource || window.eventSource;
        const eventTypes = context?.eventTypes || context?.event_types || window.event_types;
        if (eventSource && eventTypes?.CHAT_CHANGED && typeof eventSource.on === 'function') {
            eventSource.on(eventTypes.CHAT_CHANGED, () => {
                if (getCurrentSessionId() !== activeSessionId) sessionSwitching = true;
                window.setTimeout(handleChange, 0);
            });
        }

        window.clearInterval(pollTimer);
        pollTimer = window.setInterval(handleChange, SESSION_POLL_MS);
    }

    function endSessionSwitch() {
        sessionSwitching = false;
        const target = pendingMetadataSave;
        if (target && isChatSaveTargetCurrent(target)) scheduleChatSave(getContext(), false, target.allowFullChat);
        else pendingMetadataSave = null;
    }

    function isSessionSwitching() {
        return sessionSwitching;
    }

    YuzukiMemory.Storage = Object.assign(YuzukiMemory.Storage || {}, {
        getCurrentSessionId,
        captureChatSaveTarget,
        isChatSaveTargetCurrent,
        saveChatForTarget,
        getCurrentSessionAliases,
        getCurrentFloorScope,
        createFloorScope,
        createLegacyFloorScope,
        normalizeFloorScope,
        isSameFloorScope,
        formatFloorScopeLabel,
        getRecordFloorScope,
        ensureRecordFloorScope,
        sortSummarySegments,
        sortSummaryRecords,
        hasManualSummaryOrder,
        setSummaryOrder,
        sortSummaryRecordsInState,
        getGlobalTableColumns,
        setGlobalTableColumns,
        applyGlobalTableColumnsToState,
        loadState,
        saveState,
        bindSessionChange,
        endSessionSwitch,
        isSessionSwitching,
        getStorageKey,
        getDebugInfo,
        cleanupMemoryCache,
    });
})();

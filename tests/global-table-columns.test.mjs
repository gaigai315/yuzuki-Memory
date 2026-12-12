import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const storageSource = fs.readFileSync(new URL('../config/storage.js', import.meta.url), 'utf8');
const memoryWindowSource = fs.readFileSync(new URL('../ui/memory-window.js', import.meta.url), 'utf8');

function createLocalStorage() {
    const values = new Map();
    return {
        get length() {
            return values.size;
        },
        key(index) {
            return [...values.keys()][index] ?? null;
        },
        getItem(key) {
            return values.has(key) ? values.get(key) : null;
        },
        setItem(key, value) {
            values.set(String(key), String(value));
        },
        removeItem(key) {
            values.delete(String(key));
        },
    };
}

function createStorageSandbox(options = {}) {
    const settings = new Map(Object.entries(options.globalSettings || {}));
    const localStorage = createLocalStorage();
    const windowObject = {
        YuzukiMemory: {
            GlobalSettings: {
                get: (key, fallback) => settings.has(key) ? structuredClone(settings.get(key)) : structuredClone(fallback),
                set: (key, value) => {
                    settings.set(key, structuredClone(value));
                    return structuredClone(value);
                },
            },
        },
        setTimeout: () => 1,
        clearTimeout() {},
        setInterval: () => 1,
        clearInterval() {},
        addEventListener() {},
    };
    if (options.windowChatMetadata) windowObject.chat_metadata = options.windowChatMetadata;
    if (options.saveChatConditional) windowObject.saveChatConditional = options.saveChatConditional;
    const sandbox = {
        console,
        Date,
        JSON,
        Math,
        Object,
        Set,
        String,
        Number,
        Array,
        encodeURIComponent,
        decodeURIComponent,
        localStorage,
        SillyTavern: { getContext: () => options.context || null },
        window: windowObject,
    };
    vm.createContext(sandbox);
    vm.runInContext(storageSource, sandbox, { filename: 'storage.js' });
    return { storage: sandbox.window.YuzukiMemory.Storage, localStorage, sandbox };
}

function createFallbackState() {
    return {
        defaultRevision: 16,
        tables: [
            {
                id: 'character_profile',
                name: '角色档案',
                icon: 'person',
                columns: ['角色名', '#待办事项', '约定'],
                hidden: false,
            },
            {
                id: 'character_status',
                name: '角色状态',
                icon: 'status',
                columns: ['角色名', '住址', '好感度', '疲劳值', '力量', '敏捷', '#奇遇'],
                characterStatusBreaks: [2, 4, 6],
                hidden: false,
            },
        ],
        activeTableId: 'character_profile',
        activeRecordIds: {},
        records: {},
        storyDirector: {
            enabled: false,
            enabledUpdatedAt: 0,
            ledgerVersion: 2,
            ledger: '',
            pendingCard: '',
            source: null,
            messageCards: [],
            roundBaseline: 0,
            status: 'idle',
            lastError: '',
            updatedAt: 0,
        },
        settings: {},
    };
}

function extractFunction(source, name, nextName) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf(`function ${nextName}(`, start + 1);
    assert.notEqual(start, -1, `${name} should exist`);
    assert.notEqual(end, -1, `${nextName} should follow ${name}`);
    return source.slice(start, end);
}

test('bracket column syntax marks global columns without changing their stored names', () => {
    const sandbox = { result: null };
    vm.createContext(sandbox);
    vm.runInContext([
        extractFunction(memoryWindowSource, 'cleanColumnName', 'normalizeColumnDefinition'),
        extractFunction(memoryWindowSource, 'normalizeColumnDefinition', 'getRecords'),
        extractFunction(memoryWindowSource, 'parseStructureColumnToken', 'parseStructureColumnsDetailed'),
        extractFunction(memoryWindowSource, 'parseStructureColumnsDetailed', 'uniqueStructureColumnEntries'),
        'result = parseStructureColumnsDetailed("#待办事项, 约定, [备注], *[补充], #[日志]");',
    ].join('\n'), sandbox);

    assert.deepEqual(JSON.parse(JSON.stringify(sandbox.result)), [
        { definition: '#待办事项', global: false },
        { definition: '约定', global: false },
        { definition: '备注', global: true },
        { definition: '*补充', global: true },
        { definition: '#日志', global: true },
    ]);
});

test('manual summary order survives reload and additions, reset restores scope and floor order', () => {
    const { storage } = createStorageSandbox();
    const rows = ['a', 'b', 'c'].map((id, index) => ({
        id, floorScope: { id: index === 2 ? 'new' : 'old' }, values: { 楼层数: index ? '0-9' : '10-19' },
    }));
    assert.equal(storage.setSummaryOrder(rows, ['a', 'b']), null);
    const manual = storage.setSummaryOrder(rows, ['c', 'a', 'b']);
    const state = JSON.parse(JSON.stringify({ records: { memory_summary: manual } }));
    state.records.memory_summary.push({ id: 'd', floorScope: { id: 'old' }, values: { 楼层数: '20-29' } });
    storage.sortSummaryRecordsInState(state);
    const records = state.records.memory_summary;
    assert.equal(storage.sortSummaryRecords(records).map(row => row.id).join(), 'c,a,b,d');
    assert.equal(storage.setSummaryOrder(records).map(row => row.id).join(), 'b,a,d,c');
    assert.equal(storage.hasManualSummaryOrder(records), false);
});

test('summary records and grouped segments sort by floor within the same floor scope', () => {
    const { storage } = createStorageSandbox();
    const scope = { id: 'scope:summary-order' };
    const records = [
        { id: 'later', floorScope: scope, values: { 楼层数: '50-60' } },
        { id: 'earlier', floorScope: scope, values: { 楼层数: '0-50' } },
    ];
    assert.deepEqual(Array.from(storage.sortSummaryRecords(records), (record) => record.id), ['earlier', 'later']);

    const segments = [
        { floor: '50-60', summary: '后段', floorScope: scope },
        { floor: '0-50', summary: '前段', floorScope: scope },
    ];
    assert.deepEqual(Array.from(storage.sortSummarySegments(segments, scope), (segment) => segment.summary), ['前段', '后段']);

    const state = { records: { memory_summary: [{
        id: 'branch',
        floorScope: scope,
        values: { 楼层数: '50-60\n0-50', 总结内容: '后段\n前段', 未解决问题: '保留问题' },
        summarySegments: segments,
    }] } };
    storage.sortSummaryRecordsInState(state);
    assert.equal(state.records.memory_summary[0].values.楼层数, '0-50\n50-60');
    assert.equal(state.records.memory_summary[0].values.总结内容, '前段\n后段');
    assert.equal(state.records.memory_summary[0].values.未解决问题, '保留问题');

    const groupedRecords = [
        { id: 'middle', floorScope: scope, values: { 楼层数: '20-30' } },
        {
            id: 'grouped',
            floorScope: scope,
            values: { 楼层数: '0-50\n50-60' },
            summarySegments: segments,
            meta: { yzmMemoryTask: { range: { start: 50, end: 61 }, floorScope: scope } },
        },
    ];
    assert.deepEqual(Array.from(storage.sortSummaryRecords(groupedRecords), (record) => record.id), ['grouped', 'middle']);

    const importedScope = { id: 'import:archive', label: '旧存档', kind: 'import' };
    const currentScope = { id: 'char:test:current', label: '当前存档', kind: 'session' };
    const crossArchiveRecords = [
        { id: 'import-later', floorScope: importedScope, values: { 楼层数: '50-60' } },
        { id: 'current-earlier', floorScope: currentScope, values: { 楼层数: '0-50' } },
        { id: 'import-earlier', floorScope: importedScope, values: { 楼层数: '0-50' } },
        { id: 'current-later', floorScope: currentScope, values: { 楼层数: '50-60' } },
    ];
    assert.deepEqual(
        Array.from(storage.sortSummaryRecords(crossArchiveRecords), (record) => record.id),
        ['import-earlier', 'import-later', 'current-earlier', 'current-later'],
    );
});

test('global columns merge into new and existing sessions while local columns stay isolated', () => {
    const { storage, localStorage } = createStorageSandbox();
    storage.setGlobalTableColumns('character_profile', [
        { definition: '备注', index: 3 },
        { definition: '*补充', index: 4 },
    ]);

    const fallback = createFallbackState();
    const newSession = storage.loadState(fallback, 'chat:new');
    assert.deepEqual(Array.from(newSession.tables[0].columns), ['角色名', '#待办事项', '约定', '备注', '*补充']);

    const existingState = structuredClone(fallback);
    existingState.sessionId = 'chat:existing';
    existingState.tables[0].columns.push('仅当前会话');
    existingState.records.character_profile = [{
        id: 'record_1',
        values: {
            角色名: '柚月',
            待办事项: '',
            约定: '',
            仅当前会话: '私有内容',
        },
    }];
    localStorage.setItem(storage.getStorageKey('chat:existing'), JSON.stringify(existingState));

    const loadedExisting = storage.loadState(fallback, 'chat:existing');
    assert.deepEqual(Array.from(loadedExisting.tables[0].columns), ['角色名', '#待办事项', '约定', '备注', '*补充', '仅当前会话']);
    assert.equal(loadedExisting.records.character_profile[0].values.备注, '');
    assert.equal(loadedExisting.records.character_profile[0].values.补充, '');
    assert.equal(loadedExisting.records.character_profile[0].values.仅当前会话, '私有内容');

    const otherSession = storage.loadState(fallback, 'chat:other');
    assert.equal(otherSession.tables[0].columns.includes('仅当前会话'), false);
});

test('story director enabled state is isolated per session and legacy global value only migrates existing chats', () => {
    const { storage, localStorage } = createStorageSandbox({
        globalSettings: {
            yzm_memory_global_plugin_settings: { enableStoryDirector: true },
        },
    });
    const fallback = createFallbackState();
    const legacySessionId = 'chat:legacy-director';
    const legacyState = structuredClone(fallback);
    legacyState.sessionId = legacySessionId;
    delete legacyState.storyDirector.enabled;
    localStorage.setItem(storage.getStorageKey(legacySessionId), JSON.stringify(legacyState));

    const migrated = storage.loadState(fallback, legacySessionId);
    assert.equal(migrated.storyDirector.enabled, true);
    assert.equal(JSON.parse(localStorage.getItem(storage.getStorageKey(legacySessionId))).storyDirector.enabled, true);

    const newSession = storage.loadState(fallback, 'chat:new-director');
    assert.equal(newSession.storyDirector.enabled, false);

    const disabledSessionId = 'chat:disabled-director';
    const disabledState = structuredClone(fallback);
    disabledState.sessionId = disabledSessionId;
    disabledState.storyDirector.enabled = false;
    localStorage.setItem(storage.getStorageKey(disabledSessionId), JSON.stringify(disabledState));
    assert.equal(storage.loadState(fallback, disabledSessionId).storyDirector.enabled, false);
});

test('branch inheritance rebinds parent floor-bound memory to the new branch scope', () => {
    const context = {
        characterId: 0,
        characters: [{ name: '测试角色', avatar: 'test.png' }],
        name2: '测试角色',
        chatMetadata: {
            file_name: 'branch-chat',
            main_chat: 'parent-chat',
        },
    };
    const { storage, localStorage } = createStorageSandbox({ context });
    const fallback = createFallbackState();
    fallback.tables.push(
        { id: 'memory_summary', name: '记忆总结', icon: 'memory_book', columns: ['总结标题', '楼层数', '总结内容'], hidden: false },
        { id: 'plot_summary', name: '剧情摘要', icon: 'timeline', columns: ['摘要名称', '主线', '支线'], hidden: false },
    );
    fallback.records.memory_summary = [];
    fallback.records.plot_summary = [];

    const parentSessionId = 'char:0:parent-chat';
    const branchSessionId = 'char:0:branch-chat';
    const parentScope = storage.getCurrentFloorScope(parentSessionId);
    const previousScope = storage.createFloorScope('char:0:older-chat', { label: '更早会话' });
    const parentState = structuredClone(fallback);
    parentState.sessionId = parentSessionId;
    parentState.floorScopeVersion = 1;
    parentState.currentFloorScope = parentScope;
    parentState.records.memory_summary = [{
        id: 'parent-summary',
        floorScope: parentScope,
        values: { 总结标题: '主线总结', 楼层数: '0-199', 总结内容: '父会话总结' },
        summarySegments: [{
            floor: '0-199',
            summary: '父会话总结',
            floorScope: parentScope,
            range: { start: 0, end: 200, floorScope: parentScope },
        }],
        meta: {
            yzmMemoryTask: {
                kind: 'summary',
                floorScope: parentScope,
                range: { start: 0, end: 200, floorScope: parentScope },
            },
        },
    }, {
        id: 'older-summary',
        floorScope: previousScope,
        values: { 总结标题: '主线总结', 楼层数: '0-49', 总结内容: '更早会话总结' },
        meta: { yzmMemoryTask: { kind: 'summary', floorScope: previousScope, range: { start: 0, end: 50, floorScope: previousScope } } },
    }];
    parentState.records.plot_summary = [{
        id: 'parent-plot',
        floorScope: parentScope,
        values: { 摘要名称: '主线摘要', 主线: '父会话剧情', 支线: '' },
        plotItemMeta: {
            main: [{
                text: '父会话剧情',
                floorScope: parentScope,
                sourceRange: { start: 0, end: 200, floorScope: parentScope },
            }],
            branch: [],
        },
        deletedPlotItemIdentities: [{
            id: 'deleted-parent-plot',
            kind: 'main',
            text: '父分支已删剧情',
            floorScope: parentScope,
            sourceRange: { start: 100, end: 101, floorScope: parentScope },
            source: 'realtime',
            legacyUnanchored: true,
            legacyIndex: 7,
        }],
    }];
    parentState.floorLedger = {
        version: 1,
        id: 'parent-ledger',
        tableShape: 'parent-shape',
        baselineRecords: {
            plot_summary: [{
                id: 'baseline-plot',
                floorScope: parentScope,
                values: { 摘要名称: '主线摘要', 主线: '账本基线剧情', 支线: '' },
                plotItemMeta: {
                    main: [{
                        text: '账本基线剧情',
                        floorScope: parentScope,
                        sourceRange: { start: 0, end: 100, floorScope: parentScope },
                    }],
                    branch: [{
                        text: '更早剧情',
                        floorScope: previousScope,
                        sourceRange: { start: 0, end: 50, floorScope: previousScope },
                    }],
                },
            }],
        },
        entries: {
            entry_parent: {
                id: 'entry_parent',
                floorScope: parentScope,
                rows: [{
                    table: 'plot_summary',
                    metadata: {
                        floorScope: parentScope,
                        sourceRange: { start: 100, end: 101, floorScope: parentScope },
                    },
                }],
                operations: [{ sourceRange: { start: 100, end: 101, floorScope: parentScope } }],
            },
            entry_older: {
                id: 'entry_older',
                floorScope: previousScope,
                rows: [],
            },
        },
        activeEntries: [],
    };
    localStorage.setItem(storage.getStorageKey(parentSessionId), JSON.stringify(parentState));

    const loaded = storage.loadState(fallback, branchSessionId);
    const summary = loaded.records.memory_summary.find((record) => record.id === 'parent-summary');
    const olderSummary = loaded.records.memory_summary.find((record) => record.id === 'older-summary');
    const plot = loaded.records.plot_summary[0];

    assert.equal(loaded.currentFloorScope.id, branchSessionId);
    assert.equal(summary.floorScope.id, branchSessionId);
    assert.equal(summary.meta.yzmMemoryTask.floorScope.id, branchSessionId);
    assert.equal(summary.meta.yzmMemoryTask.range.floorScope.id, branchSessionId);
    assert.equal(summary.summarySegments[0].floorScope.id, branchSessionId);
    assert.equal(summary.summarySegments[0].range.floorScope.id, branchSessionId);
    assert.equal(plot.floorScope.id, branchSessionId);
    assert.equal(plot.plotItemMeta.main[0].floorScope.id, branchSessionId);
    assert.equal(plot.plotItemMeta.main[0].sourceRange.floorScope.id, branchSessionId);
    assert.equal(plot.deletedPlotItemIdentities[0].floorScope.id, branchSessionId);
    assert.equal(plot.deletedPlotItemIdentities[0].sourceRange.floorScope.id, branchSessionId);
    assert.equal(plot.deletedPlotItemIdentities[0].source, 'realtime');
    assert.equal(plot.deletedPlotItemIdentities[0].legacyUnanchored, true);
    assert.equal(plot.deletedPlotItemIdentities[0].legacyIndex, 7);
    assert.equal(olderSummary.floorScope.id, previousScope.id);
    const baselinePlot = loaded.floorLedger.baselineRecords.plot_summary[0];
    assert.equal(baselinePlot.floorScope.id, branchSessionId);
    assert.equal(baselinePlot.plotItemMeta.main[0].floorScope.id, branchSessionId);
    assert.equal(baselinePlot.plotItemMeta.main[0].sourceRange.floorScope.id, branchSessionId);
    assert.equal(baselinePlot.plotItemMeta.branch[0].floorScope.id, previousScope.id);
    assert.equal(baselinePlot.plotItemMeta.branch[0].sourceRange.floorScope.id, previousScope.id);
    assert.equal(loaded.floorLedger.entries.entry_parent.floorScope.id, branchSessionId);
    assert.equal(loaded.floorLedger.entries.entry_parent.rows[0].metadata.floorScope.id, branchSessionId);
    assert.equal(loaded.floorLedger.entries.entry_parent.rows[0].metadata.sourceRange.floorScope.id, branchSessionId);
    assert.equal(loaded.floorLedger.entries.entry_parent.operations[0].sourceRange.floorScope.id, branchSessionId);
    assert.equal(loaded.floorLedger.entries.entry_older.floorScope.id, previousScope.id);
});

test('copied branch chat metadata also rebinds parent summaries to the new branch scope', () => {
    const parentScope = { id: 'char:0:parent-chat', label: 'parent-chat', kind: 'session' };
    const context = {
        characterId: 0,
        characters: [{ name: '测试角色', avatar: 'test.png' }],
        name2: '测试角色',
        chatMetadata: {
            file_name: 'branch-chat',
            main_chat: 'parent-chat',
        },
    };
    const fallback = createFallbackState();
    fallback.tables.push({
        id: 'memory_summary',
        name: '记忆总结',
        icon: 'memory_book',
        columns: ['总结标题', '楼层数', '总结内容'],
        hidden: false,
    });
    fallback.records.memory_summary = [];
    context.chatMetadata.yuzukiMemory = {
        ...structuredClone(fallback),
        sessionId: 'char:0:parent-chat',
        sessionAliases: ['char:0:parent-chat'],
        floorScopeVersion: 1,
        currentFloorScope: parentScope,
        records: {
            ...structuredClone(fallback.records),
            memory_summary: [{
                id: 'copied-summary',
                floorScope: parentScope,
                values: { 总结标题: '主线总结', 楼层数: '0-199', 总结内容: '复制的父会话总结' },
                meta: {
                    yzmMemoryTask: {
                        kind: 'summary',
                        floorScope: parentScope,
                        range: { start: 0, end: 200, floorScope: parentScope },
                    },
                },
            }],
        },
    };

    const { storage } = createStorageSandbox({ context });
    const loaded = storage.loadState(fallback);
    const summary = loaded.records.memory_summary[0];

    assert.equal(loaded.sessionId, 'char:0:branch-chat');
    assert.equal(loaded.currentFloorScope.id, 'char:0:branch-chat');
    assert.equal(summary.floorScope.id, 'char:0:branch-chat');
    assert.equal(summary.meta.yzmMemoryTask.range.floorScope.id, 'char:0:branch-chat');
});

test('current summaries survive character reindexing and chat renaming without rebinding archives', () => {
    const context = {
        characterId: 0,
        characters: [{ name: 'Same', avatar: 'same.png' }],
        chatMetadata: { file_name: 'original-chat' },
        chat: [{ mes: 'Hidden history', is_system: true, is_yzm_hidden_floor: true }],
    };
    const { storage } = createStorageSandbox({ context });
    const fallback = createFallbackState();
    fallback.tables.push({ id: 'memory_summary', name: '记忆总结', columns: ['总结标题', '楼层数', '总结内容'] });
    const state = storage.loadState(fallback);
    const originalScope = storage.getCurrentFloorScope();
    const archiveScope = storage.createFloorScope('import:archive', { kind: 'import', label: 'Archive' });
    const otherScope = storage.createFloorScope('char:0:other-chat');
    const aliasScope = storage.createFloorScope('char:same.png:original-chat');
    state.records.memory_summary = [originalScope, archiveScope, otherScope, aliasScope].map((floorScope, index) => ({
        id: `summary-${index}`, floorScope,
        values: { 总结标题: `Summary ${index}`, 楼层数: '0-19', 总结内容: 'History' },
        summarySegments: [{ floor: '0-19', summary: 'History', floorScope,
            range: { start: 0, end: 20, floorScope } }],
        meta: { yzmMemoryTask: { floorScope, range: { start: 0, end: 20, floorScope } } },
    }));
    assert.equal(storage.saveState(state, fallback, undefined, { force: true }), true);

    for (const change of ['reindex', 'rename']) {
        if (change === 'reindex') {
            context.characterId = 1;
            context.characters = [null, { name: 'Same', avatar: 'same.png' }];
        } else {
            context.chatMetadata.file_name = 'renamed-chat';
        }
        const loaded = storage.loadState(fallback);
        const scope = storage.getCurrentFloorScope();
        const current = loaded.records.memory_summary.find((record) => record.id === 'summary-0');
        assert.equal(current.floorScope.id, scope.id, change);
        assert.equal(current.meta.yzmMemoryTask.range.floorScope.id, scope.id);
        assert.equal(current.summarySegments[0].range.floorScope.id, scope.id);
        assert.equal(storage.formatFloorScopeLabel(current.floorScope), '本篇');
        assert.equal(loaded.records.memory_summary.find((record) => record.id === 'summary-3').floorScope.id, scope.id);
        assert.equal(loaded.records.memory_summary.find((record) => record.id === 'summary-1').floorScope.id, archiveScope.id);
        assert.equal(loaded.records.memory_summary.find((record) => record.id === 'summary-2').floorScope.id, otherScope.id);
        assert.equal(storage.saveState(loaded, fallback, undefined, { force: true }), true);
        assert.equal(storage.loadState(fallback).records.memory_summary.find((record) => record.id === 'summary-0').floorScope.id, scope.id);
    }
});

test('legacy story director records are cleared and persisted as ledger version 2', () => {
    const { storage, localStorage } = createStorageSandbox();
    const fallback = createFallbackState();
    const sessionId = 'chat:legacy-director-ledger';
    const legacyState = structuredClone(fallback);
    legacyState.sessionId = sessionId;
    legacyState.storyDirector = {
        enabled: true,
        ledgerVersion: 1,
        ledger: '旧版导演账本',
        pendingCard: '<下轮导演卡>旧卡</下轮导演卡>',
        source: {
            sessionId,
            assistantIndex: 3,
            messageIndex: 3,
            role: 'assistant',
            swipeId: 0,
            signature: 'legacy-source',
        },
        messageCards: [{
            user: {
                sessionId,
                messageIndex: 4,
                role: 'user',
                swipeId: 0,
                signature: 'legacy-user',
            },
            card: '<下轮导演卡>旧绑定卡</下轮导演卡>',
        }],
        status: 'ready',
    };
    localStorage.setItem(storage.getStorageKey(sessionId), JSON.stringify(legacyState));

    const migrated = storage.loadState(fallback, sessionId);
    assert.equal(migrated.storyDirector.ledgerVersion, 2);
    assert.equal(migrated.storyDirector.ledger, '');
    assert.equal(migrated.storyDirector.pendingCard, '');
    assert.equal(migrated.storyDirector.source, null);
    assert.deepEqual(Array.from(migrated.storyDirector.messageCards), []);
    assert.equal(migrated.storyDirector.status, 'idle');
    assert.equal(migrated.storyDirector.lastError, '');

    const persisted = JSON.parse(localStorage.getItem(storage.getStorageKey(sessionId)));
    assert.equal(persisted.storyDirector.ledgerVersion, 2);
    assert.equal(persisted.storyDirector.ledger, '');
    assert.equal(persisted.storyDirector.pendingCard, '');
    assert.equal(persisted.storyDirector.source, null);
    assert.deepEqual(persisted.storyDirector.messageCards, []);
    assert.equal(persisted.storyDirector.status, 'idle');
    assert.equal(persisted.storyDirector.lastError, '');
});

test('storage preserves same-text legacy plot tombstones with different indexes across save and reload', () => {
    const { storage, localStorage } = createStorageSandbox();
    const fallback = createFallbackState();
    fallback.tables.push({
        id: 'plot_summary',
        name: '剧情摘要',
        icon: 'timeline',
        columns: ['摘要名称', '主线', '支线'],
        hidden: false,
    });
    fallback.records.plot_summary = [];
    const sessionId = 'chat:legacy-plot-tombstones';
    const legacyState = structuredClone(fallback);
    legacyState.sessionId = sessionId;
    legacyState.records.plot_summary = [{
        id: 'plot_record',
        values: { 摘要名称: '主线摘要', 主线: '', 支线: '' },
        deletedPlotItemIdentities: [0, 1].map((legacyIndex) => ({
            kind: 'main',
            text: '同文旧剧情',
            source: 'realtime',
            legacyUnanchored: true,
            legacyIndex,
        })),
    }];
    localStorage.setItem(storage.getStorageKey(sessionId), JSON.stringify(legacyState));

    const loaded = storage.loadState(fallback, sessionId);
    assert.deepEqual(
        Array.from(loaded.records.plot_summary[0].deletedPlotItemIdentities, (identity) => identity.legacyIndex),
        [0, 1],
    );

    assert.equal(storage.saveState(loaded, fallback, sessionId, { force: true }), true);
    const reloaded = storage.loadState(fallback, sessionId);
    assert.deepEqual(
        Array.from(reloaded.records.plot_summary[0].deletedPlotItemIdentities, (identity) => identity.legacyIndex),
        [0, 1],
    );
});

test('cloud chat metadata outranks browser cache for all tables and receives current-state saves', () => {
    const fallback = createFallbackState();
    const sessionId = 'char:0:cloud-chat';
    const remoteState = structuredClone(fallback);
    remoteState.sessionId = sessionId;
    remoteState.sessionAliases = [sessionId, 'chat:cloud-chat'];
    remoteState.updatedAt = 10;
    remoteState.tables = [
        { id: 'plot_summary', name: '剧情摘要', icon: 'timeline', columns: ['#主线', '#支线'], hidden: false },
        ...remoteState.tables,
        { id: 'item_tracking', name: '物品追踪', icon: 'item', columns: ['物品名称', '状态'], hidden: false },
        { id: 'world_setting', name: '世界设定', icon: 'world', columns: ['设定名', '详细说明'], hidden: false },
        { id: 'memory_summary', name: '记忆总结', icon: 'memory_book', columns: ['总结标题', '总结内容'], hidden: false },
        { id: 'custom_table', name: '自定义表', icon: 'chart_bar', columns: ['主键', '内容'], hidden: false },
    ];
    remoteState.records = {
        plot_summary: [{ id: 'remote_plot', values: { 主线: '云端剧情摘要', 支线: '' } }],
        character_profile: [{
            id: 'remote_profile',
            values: { 角色名: '远端角色', 待办事项: '', 约定: '云端角色档案' },
        }],
        character_status: [{
            id: 'remote_status',
            values: { 角色名: '远端角色', 住址: '云端住址', 好感度: '', 疲劳值: '', 力量: '', 敏捷: '', 奇遇: '' },
        }],
        item_tracking: [{ id: 'remote_item', values: { 物品名称: '远端物品', 状态: '云端物品状态' } }],
        world_setting: [{ id: 'remote_world', values: { 设定名: '远端设定', 详细说明: '云端世界设定' } }],
        memory_summary: [{ id: 'remote_summary', values: { 总结标题: '远端总结', 总结内容: '云端记忆总结' } }],
        custom_table: [{ id: 'remote_custom', values: { 主键: '远端自定义', 内容: '云端自定义表' } }],
    };
    remoteState.floorLedger = {
        version: 1,
        id: 'remote_floor_ledger',
        tableShape: 'remote-shape',
        baselineRecords: {
            plot_summary: structuredClone(remoteState.records.plot_summary),
            character_profile: structuredClone(remoteState.records.character_profile),
            character_status: structuredClone(remoteState.records.character_status),
            item_tracking: structuredClone(remoteState.records.item_tracking),
            world_setting: structuredClone(remoteState.records.world_setting),
            custom_table: structuredClone(remoteState.records.custom_table),
        },
        entries: {},
        activeEntries: [],
    };
    const windowChatMetadata = {
        file_name: 'cloud-chat',
        yuzukiMemory: remoteState,
    };
    let saveCalls = 0;
    const { storage, localStorage } = createStorageSandbox({
        context: {
            characterId: 0,
            characters: [{ avatar: 'cloud.png', name: '云角色' }],
        },
        windowChatMetadata,
        saveChatConditional: () => {
            saveCalls += 1;
        },
    });
    const staleLocalState = structuredClone(remoteState);
    staleLocalState.updatedAt = 999;
    Object.values(staleLocalState.records).forEach((records) => {
        Object.keys(records[0].values).forEach((column) => {
            if (records[0].values[column]) records[0].values[column] = `浏览器旧缓存:${column}`;
        });
    });
    staleLocalState.floorLedger.id = 'stale_browser_floor_ledger';
    localStorage.setItem(storage.getStorageKey(sessionId), JSON.stringify(staleLocalState));

    assert.equal(storage.getCurrentSessionId(), sessionId);
    const loaded = storage.loadState(fallback);
    const expectedRemoteValues = [
        ['plot_summary', '主线', '云端剧情摘要'],
        ['character_profile', '约定', '云端角色档案'],
        ['character_status', '住址', '云端住址'],
        ['item_tracking', '状态', '云端物品状态'],
        ['world_setting', '详细说明', '云端世界设定'],
        ['memory_summary', '总结内容', '云端记忆总结'],
        ['custom_table', '内容', '云端自定义表'],
    ];
    expectedRemoteValues.forEach(([tableId, column, value]) => {
        assert.equal(loaded.records[tableId][0].values[column], value, `${tableId} must load from chat metadata`);
    });
    assert.equal(loaded.floorLedger.id, 'remote_floor_ledger');

    expectedRemoteValues.forEach(([tableId, column]) => {
        loaded.records[tableId][0].values[column] = `删楼对账后:${tableId}`;
    });
    loaded.floorLedger.id = 'reconciled_floor_ledger';
    assert.equal(storage.saveState(loaded, fallback, undefined, {
        force: true,
        immediate: true,
        saveOrigin: 'floor-ledger',
    }), true);
    expectedRemoteValues.forEach(([tableId, column]) => {
        assert.equal(windowChatMetadata.yuzukiMemory.records[tableId][0].values[column], `删楼对账后:${tableId}`);
    });
    assert.equal(windowChatMetadata.yuzukiMemory.floorLedger.id, 'reconciled_floor_ledger');
    assert.equal(saveCalls, 1);
});

test('newer manual worldbook selection recovers from local cache without replacing cloud records', () => {
    const fallback = createFallbackState();
    const sessionId = 'char:0:worldbook-recovery';
    const remoteState = structuredClone(fallback);
    remoteState.sessionId = sessionId;
    remoteState.sessionAliases = [sessionId, 'chat:worldbook-recovery'];
    remoteState.updatedAt = 100;
    remoteState.manualEditedAt = 50;
    remoteState.settings.worldbookSelection = { enabled: false, initialized: true, ids: [], updatedAt: 50 };
    remoteState.records.character_profile = [{
        id: 'remote_record',
        values: { 角色名: '远端角色', 待办事项: '', 约定: '保留云端记录' },
    }];
    const windowChatMetadata = {
        file_name: 'worldbook-recovery',
        yuzukiMemory: remoteState,
    };
    const { storage, localStorage } = createStorageSandbox({
        context: {
            characterId: 0,
            characters: [{ avatar: 'recovery.png', name: '恢复角色' }],
        },
        windowChatMetadata,
        saveChatConditional: () => {},
    });
    const localState = structuredClone(remoteState);
    localState.updatedAt = 200;
    localState.manualEditedAt = 200;
    localState.saveOrigin = 'manual';
    localState.settings.worldbookSelection = {
        enabled: true,
        initialized: true,
        ids: ['world:剧情设定'],
        updatedAt: 200,
    };
    localState.records.character_profile[0].values.约定 = '不应覆盖云端记录';
    localStorage.setItem(storage.getStorageKey(sessionId), JSON.stringify(localState));

    const loaded = storage.loadState(fallback);

    assert.equal(loaded.settings.worldbookSelection.enabled, true);
    assert.deepEqual(Array.from(loaded.settings.worldbookSelection.ids), ['world:剧情设定']);
    assert.equal(loaded.records.character_profile[0].values.约定, '保留云端记录');
    assert.equal(windowChatMetadata.yuzukiMemory.settings.worldbookSelection.enabled, true);
});

test('unrelated newer manual edits never restore an older local worldbook selection', () => {
    const fallback = createFallbackState();
    const sessionId = 'char:0:worldbook-selection-order';
    const remoteState = structuredClone(fallback);
    remoteState.sessionId = sessionId;
    remoteState.sessionAliases = [sessionId, 'chat:worldbook-selection-order'];
    remoteState.updatedAt = 300;
    remoteState.manualEditedAt = 300;
    remoteState.settings.worldbookSelection = {
        enabled: false,
        initialized: true,
        ids: [],
        updatedAt: 300,
    };
    const windowChatMetadata = {
        file_name: 'worldbook-selection-order',
        yuzukiMemory: remoteState,
    };
    const { storage, localStorage } = createStorageSandbox({
        context: {
            characterId: 0,
            characters: [{ avatar: 'order.png', name: '顺序角色' }],
        },
        windowChatMetadata,
    });
    const localState = structuredClone(remoteState);
    localState.updatedAt = 500;
    localState.manualEditedAt = 500;
    localState.settings.worldbookSelection = {
        enabled: true,
        initialized: true,
        ids: ['world:旧选择'],
        updatedAt: 200,
    };
    localStorage.setItem(storage.getStorageKey(sessionId), JSON.stringify(localState));

    const loaded = storage.loadState(fallback);

    assert.equal(loaded.settings.worldbookSelection.enabled, false);
    assert.deepEqual(Array.from(loaded.settings.worldbookSelection.ids), []);
});

test('newer local story-director toggle survives delayed chat-metadata persistence without replacing cloud records', () => {
    const fallback = createFallbackState();
    const sessionId = 'char:0:story-director-recovery';
    const remoteState = structuredClone(fallback);
    remoteState.sessionId = sessionId;
    remoteState.sessionAliases = [sessionId, 'chat:story-director-recovery'];
    remoteState.updatedAt = 100;
    remoteState.storyDirector.enabled = false;
    remoteState.storyDirector.enabledUpdatedAt = 100;
    remoteState.storyDirector.status = 'disabled';
    remoteState.records.character_profile = [{
        id: 'remote_record',
        values: { 角色名: '远端角色', 待办事项: '', 约定: '保留云端记录' },
    }];
    const windowChatMetadata = {
        file_name: 'story-director-recovery',
        yuzukiMemory: remoteState,
    };
    const { storage, localStorage } = createStorageSandbox({
        context: {
            characterId: 0,
            characters: [{ avatar: 'director.png', name: '导演角色' }],
        },
        windowChatMetadata,
        saveChatConditional: () => {},
    });
    const localState = structuredClone(remoteState);
    localState.updatedAt = 300;
    localState.manualEditedAt = 300;
    localState.saveOrigin = 'manual';
    localState.storyDirector.enabled = true;
    localState.storyDirector.enabledUpdatedAt = 300;
    localState.storyDirector.status = 'idle';
    localState.records.character_profile[0].values.约定 = '不应覆盖云端记录';
    localStorage.setItem(storage.getStorageKey(sessionId), JSON.stringify(localState));

    const loaded = storage.loadState(fallback);

    assert.equal(loaded.storyDirector.enabled, true);
    assert.equal(loaded.storyDirector.enabledUpdatedAt, 300);
    assert.equal(loaded.storyDirector.status, 'idle');
    assert.equal(loaded.records.character_profile[0].values.约定, '保留云端记录');
    assert.equal(windowChatMetadata.yuzukiMemory.storyDirector.enabled, true);
});

test('chat normalization drops old planning intervals while preserving per-chat switches', () => {
    const { storage, localStorage } = createStorageSandbox();
    const fallback = createFallbackState();
    for (const [sessionId, enabled, interval] of [['chat:first', true, 3], ['chat:second', false, 5]]) {
        const state = structuredClone(fallback);
        state.storyDirector.enabled = enabled;
        state.storyDirector.autoPlanInterval = interval;
        localStorage.setItem(storage.getStorageKey(sessionId), JSON.stringify(state));
        const loaded = storage.loadState(fallback, sessionId);
        assert.equal(loaded.storyDirector.enabled, enabled);
        assert.equal(Object.hasOwn(loaded.storyDirector, 'autoPlanInterval'), false);
    }
});

test('older local story-director toggle never overrides newer chat metadata', () => {
    const fallback = createFallbackState();
    const sessionId = 'char:0:story-director-order';
    const remoteState = structuredClone(fallback);
    remoteState.sessionId = sessionId;
    remoteState.sessionAliases = [sessionId, 'chat:story-director-order'];
    remoteState.updatedAt = 300;
    remoteState.storyDirector.enabled = true;
    remoteState.storyDirector.enabledUpdatedAt = 300;
    const windowChatMetadata = {
        file_name: 'story-director-order',
        yuzukiMemory: remoteState,
    };
    const { storage, localStorage } = createStorageSandbox({
        context: {
            characterId: 0,
            characters: [{ avatar: 'director-order.png', name: '导演顺序角色' }],
        },
        windowChatMetadata,
    });
    const localState = structuredClone(remoteState);
    localState.updatedAt = 500;
    localState.manualEditedAt = 500;
    localState.storyDirector.enabled = false;
    localState.storyDirector.enabledUpdatedAt = 200;
    localStorage.setItem(storage.getStorageKey(sessionId), JSON.stringify(localState));

    const loaded = storage.loadState(fallback);

    assert.equal(loaded.storyDirector.enabled, true);
    assert.equal(loaded.storyDirector.enabledUpdatedAt, 300);
});

test('global character-status columns preserve their selected section', () => {
    const { storage } = createStorageSandbox();
    storage.setGlobalTableColumns('character_status', [{
        definition: '*耐力',
        index: 5,
        section: 2,
        sectionIndex: 1,
    }]);

    const state = storage.loadState(createFallbackState(), 'chat:status');
    const table = state.tables.find((entry) => entry.id === 'character_status');
    assert.deepEqual(Array.from(table.columns), ['角色名', '住址', '好感度', '疲劳值', '力量', '*耐力', '敏捷', '#奇遇']);
    assert.deepEqual(Array.from(table.characterStatusBreaks), [2, 4, 7]);
});

test('custom-table local additions survive normalization without entering other sessions', () => {
    const { storage, localStorage } = createStorageSandbox();
    const fallback = createFallbackState();
    fallback.tables.push({
        id: 'custom_notes',
        name: '笔记',
        icon: 'note',
        columns: ['名称', '内容'],
        hidden: false,
    });

    const existingState = structuredClone(fallback);
    existingState.sessionId = 'chat:custom-existing';
    existingState.tables.at(-1).columns.push('当前会话备注');
    localStorage.setItem(storage.getStorageKey('chat:custom-existing'), JSON.stringify(existingState));

    const loadedExisting = storage.loadState(fallback, 'chat:custom-existing');
    assert.deepEqual(Array.from(loadedExisting.tables.at(-1).columns), ['名称', '内容', '当前会话备注']);

    const otherSession = storage.loadState(fallback, 'chat:custom-other');
    assert.deepEqual(Array.from(otherSession.tables.at(-1).columns), ['名称', '内容']);
});

test('custom-table starter columns stay deleted after the current session replaces its structure', () => {
    const { storage, localStorage } = createStorageSandbox();
    const fallback = createFallbackState();
    fallback.tables.push({
        id: 'custom_archive',
        name: '影视档案',
        icon: 'note',
        columns: ['名称', '内容'],
        hidden: false,
    });

    const editedState = structuredClone(fallback);
    editedState.sessionId = 'chat:custom-replaced';
    editedState.tables.at(-1).columns = ['项目名称', '项目类型', '#项目进度'];
    localStorage.setItem(storage.getStorageKey('chat:custom-replaced'), JSON.stringify(editedState));

    const loaded = storage.loadState(fallback, 'chat:custom-replaced');
    assert.deepEqual(Array.from(loaded.tables.at(-1).columns), ['项目名称', '项目类型', '#项目进度']);

    const newSession = storage.loadState(fallback, 'chat:custom-new');
    assert.deepEqual(Array.from(newSession.tables.at(-1).columns), ['名称', '内容']);
});

test('global custom-table metadata sync preserves an existing session column structure', () => {
    const sandbox = {
        DEFAULT_TABLE_IDS: new Set(['character_profile']),
        loadDeletedCustomTableIds: () => new Set(),
        loadGlobalCustomTables: () => [{
            id: 'custom_archive',
            name: '影视档案',
            icon: 'chart_bar',
            columns: ['名称', '内容'],
        }],
        result: null,
    };
    vm.createContext(sandbox);
    vm.runInContext([
        extractFunction(memoryWindowSource, 'syncGlobalCustomTablesIntoState', 'migrateSessionCustomTablesToGlobal'),
        `const state = {
            activeTableId: 'custom_archive',
            activeRecordIds: {},
            records: {},
            tables: [{
                id: 'custom_archive',
                name: '旧名称',
                icon: 'note',
                columns: ['项目名称', '项目类型'],
                hidden: false,
            }],
        };`,
        'syncGlobalCustomTablesIntoState(state);',
        'result = state;',
    ].join('\n'), sandbox);

    assert.equal(sandbox.result.tables[0].name, '影视档案');
    assert.equal(sandbox.result.tables[0].icon, 'chart_bar');
    assert.deepEqual(Array.from(sandbox.result.tables[0].columns), ['项目名称', '项目类型']);
});

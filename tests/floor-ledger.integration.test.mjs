import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const clone = (value) => structuredClone(value);
let chat = [];
let storedState = null;
let nextTimerId = 1;
let swipeRollbackPending = false;
let applyRollbackPending = false;
let branchBusy = false;
let monitorHandler = null;
const timers = new Map();
const eventHandlers = new Map();

const eventSource = {
    on(eventName, handler) {
        if (!eventHandlers.has(eventName)) eventHandlers.set(eventName, []);
        eventHandlers.get(eventName).push(handler);
    },
    emit(eventName, ...args) {
        (eventHandlers.get(eventName) || []).forEach((handler) => handler(...args));
    },
};
const context = {
    get chat() {
        return chat;
    },
    eventSource,
    eventTypes: {
        CHARACTER_MESSAGE_RENDERED: 'character_message_rendered',
        MESSAGE_DELETED: 'message_deleted',
        MESSAGE_SWIPED: 'message_swiped',
        CHAT_CHANGED: 'chat_changed',
        GENERATION_STARTED: 'generation_started',
        GENERATION_ENDED: 'generation_ended',
        GENERATION_STOPPED: 'generation_stopped',
    },
    saveChat() {},
};

globalThis.CustomEvent = class CustomEvent {
    constructor(type, options = {}) {
        this.type = type;
        this.detail = options.detail;
    }
};
globalThis.localStorage = { getItem: () => null };
globalThis.SillyTavern = { getContext: () => context };
globalThis.window = {
    YuzukiMemory: {},
    setTimeout(handler) {
        const id = nextTimerId++;
        timers.set(id, handler);
        return id;
    },
    clearTimeout(id) {
        timers.delete(id);
    },
    setInterval(handler) {
        monitorHandler = handler;
        return 1000;
    },
    clearInterval() {},
    addEventListener() {},
    dispatchEvent() {},
};

window.YuzukiMemory.GlobalSettings = { get: (_key, fallback) => fallback };
window.YuzukiMemory.CharacterStatus = {
    filterAiUpdateValues: (_table, values) => values,
    parseGrowthTaskCompletionTags: () => [],
    applyGrowthTaskCompletionUpdates: () => ({ completions: [], ignored: [] }),
};
window.YuzukiMemory.BranchSnapshot = {
    captureBaseSnapshotBeforeMessage() {},
    captureMessageSnapshot() {},
    rollbackBeforeMessage() {},
    consumeSwipeModeFloor() {
        const pending = swipeRollbackPending;
        swipeRollbackPending = false;
        return pending;
    },
    consumeApplyRollbackFloor() {
        const pending = applyRollbackPending;
        applyRollbackPending = false;
        return pending;
    },
    setProcessedMessageSignature() {},
    isGenerationBusy: () => branchBusy,
    isBranchMutationActive: () => branchBusy,
    resetSnapshotHistory() {},
};
window.YuzukiMemory.Storage = {
    getCurrentFloorScope: () => ({ id: 'chat:test', label: 'test', kind: 'session' }),
    normalizeFloorScope: (scope, fallback) => scope || fallback || null,
    isSameFloorScope: (left, right) => left?.id === right?.id,
    isSessionSwitching: () => false,
    loadState: (fallback) => clone(storedState || fallback),
    saveState: (state) => {
        storedState = clone(state);
        return true;
    },
};

const matcherSource = fs.readFileSync(new URL('../config/character-name-matcher.js', import.meta.url), 'utf8');
vm.runInThisContext(matcherSource, { filename: 'character-name-matcher.js' });
const plotSummarySource = fs.readFileSync(new URL('../config/plot-summary.js', import.meta.url), 'utf8');
vm.runInThisContext(plotSummarySource, { filename: 'plot-summary.js' });
const parserSource = fs.readFileSync(new URL('../config/memory-tag-parser.js', import.meta.url), 'utf8');
vm.runInThisContext(parserSource, { filename: 'memory-tag-parser.js' });
const ledgerSource = fs.readFileSync(new URL('../config/floor-ledger.js', import.meta.url), 'utf8');
vm.runInThisContext(ledgerSource, { filename: 'floor-ledger.js' });
const todoSource = fs.readFileSync(new URL('../config/todo-manager.js', import.meta.url), 'utf8');
vm.runInThisContext(todoSource, { filename: 'todo-manager.js' });
const taskRunnerSource = fs.readFileSync(new URL('../config/task-runner.js', import.meta.url), 'utf8');
vm.runInThisContext(taskRunnerSource, { filename: 'task-runner.js' });
timers.clear();

function tickTimers() {
    const batch = [...timers.entries()];
    timers.clear();
    batch.forEach(([, handler]) => handler());
}

function flushTimers() {
    let guard = 0;
    while (timers.size && guard < 20) {
        tickTimers();
        guard += 1;
    }
    assert.ok(guard < 20, 'scheduled work should settle');
}

function userMessage(text) {
    return {
        is_user: true,
        is_system: false,
        swipe_id: 0,
        swipes: [],
        extra: {},
        mes: text,
    };
}

function assistantMemoryMessage(text) {
    return {
        is_user: false,
        is_system: false,
        swipe_id: 0,
        swipes: [],
        extra: {},
        mes: `<Memory><!--\n${text}\n--></Memory>`,
    };
}

function seedRecord(state, tableId, values) {
    const table = state.tables.find((entry) => entry.id === tableId);
    assert.ok(table, `missing table ${tableId}`);
    state.records[tableId] = Array.isArray(state.records[tableId]) ? state.records[tableId] : [];
    const record = {
        id: `${tableId}_seed_${state.records[tableId].length + 1}`,
        hidden: false,
        values: Object.fromEntries(table.columns.map((column) => [
            window.YuzukiMemory.MemoryTagParser.cleanColumnName(column),
            '',
        ])),
    };
    Object.assign(record.values, values);
    state.records[tableId].push(record);
    return record;
}

test('render before completion waits for the stream and writes the stable reply once', () => {
    storedState = window.YuzukiMemory.MemoryTagParser.createDefaultState();
    chat = [userMessage('继续')];
    eventSource.emit('generation_started', 'normal');
    chat.push(assistantMemoryMessage('#角色档案\n[嬴政]|身份:未完成'));
    eventSource.emit('character_message_rendered', 1);
    tickTimers();
    assert.equal(storedState.records.character_profile?.length || 0, 0);
    context.streamingProcessor = { isFinished: false, isStopped: false };
    eventSource.emit('generation_ended', chat.length);
    tickTimers();
    assert.equal(storedState.records.character_profile?.length || 0, 0);
    context.streamingProcessor.isFinished = true;
    chat[1].mes = chat[1].mes.replace('未完成', '秦王');
    tickTimers();
    assert.equal(storedState.records.character_profile?.length || 0, 0);
    flushTimers();
    delete context.streamingProcessor;
    assert.equal(storedState.records.character_profile[0].values.身份, '秦王');
    const entries = clone(storedState.floorLedger.activeEntries);
    eventSource.emit('character_message_rendered', 1);
    eventSource.emit('generation_ended', chat.length);
    flushTimers();
    assert.deepEqual(storedState.floorLedger.activeEntries, entries);
});

test('stop recovers a new reply without render and ignores unchanged history', () => {
    storedState = window.YuzukiMemory.MemoryTagParser.createDefaultState();
    chat = [assistantMemoryMessage('#角色档案\n[旧角色]|身份:旧')];
    eventSource.emit('generation_started', 'normal');
    eventSource.emit('generation_stopped');
    flushTimers();
    assert.equal(storedState.records.character_profile?.length || 0, 0);
    eventSource.emit('generation_started', 'normal');
    chat.push(assistantMemoryMessage('#角色档案\n[嬴政]|身份:秦王'));
    eventSource.emit('generation_stopped');
    eventSource.emit('generation_ended', chat.length);
    flushTimers();
    assert.equal(storedState.records.character_profile.length, 1);
    assert.equal(storedState.records.character_profile[0].values.身份, '秦王');
});

test('quiet and dry runs do not recover history, disabled and batch modes skip realtime writes', () => {
    storedState = window.YuzukiMemory.MemoryTagParser.createDefaultState();
    chat = [userMessage('继续')];
    const settings = window.YuzukiMemory.GlobalSettings;
    const get = settings.get;
    try {
        for (const args of [['quiet'], ['normal', {}, true]]) {
            eventSource.emit('generation_started', ...args);
            chat.push(assistantMemoryMessage('#角色档案\n[旧角色]|身份:旧'));
            eventSource.emit('generation_ended', chat.length);
            flushTimers();
        }
        for (const config of [{ enableFilling: false }, { fillMode: 'batch' }]) {
            settings.get = (key, fallback) => key === 'yzm_memory_global_plugin_settings' ? config : fallback;
            eventSource.emit('generation_started', 'normal');
            chat.push(assistantMemoryMessage('#角色档案\n[嬴政]|身份:秦王'));
            eventSource.emit('character_message_rendered', chat.length - 1);
            eventSource.emit('generation_ended', chat.length);
            flushTimers();
        }
        assert.equal(storedState.records.character_profile?.length || 0, 0);
    } finally {
        settings.get = get;
    }
});

test('pending realtime parse cannot follow a swipe or chat change', () => {
    storedState = window.YuzukiMemory.MemoryTagParser.createDefaultState();
    chat = [assistantMemoryMessage('#角色档案\n[旧角色]|身份:旧')];
    eventSource.emit('character_message_rendered', 0);
    chat[0].swipe_id = 1;
    flushTimers();
    assert.equal(storedState.records.character_profile?.length || 0, 0);
    eventSource.emit('character_message_rendered', 0);
    chat = [assistantMemoryMessage('#角色档案\n[新角色]|身份:新')];
    eventSource.emit('chat_changed');
    flushTimers();
    assert.equal(storedState.records.character_profile?.length || 0, 0);
});

test('manual replay of floors 850-900 survives reconciliation with only the latest floor in the ledger', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = Array.from({ length: 901 }, (_, floor) => floor >= 850 && floor % 2 === 0
        ? assistantMemoryMessage(`#主线摘要\n[2026年9月22日,18:00-19:30] | 内容: 第${floor}楼的独立事件。\n#支线摘要\n[2026年9月22日,18:00-19:30] | 内容: 第${floor}楼的支线事件。`)
        : userMessage('继续'));
    chat.forEach((message, floor) => { if (floor < 900) message.is_system = true; });
    assert.equal(parser.applyMemoryText(chat[900].mes, { floor: 900, dispatch: false }).success, true);
    storedState.records.plot_summary = [];
    const replay = parser.preparePlotReplay(storedState, '850-900');
    assert.equal(replay.added, 52);
    assert.equal(replay.foundFloors, 26);
    assert.deepEqual(replay.addedByKind, { main: 26, branch: 26 });
    storedState.records.plot_summary = clone(replay.records);
    ledger.reconcileNow({ reason: 'manual-replay', force: true });
    assert.equal(storedState.records.plot_summary[0].values.主线.split('\n').length, 26);
    assert.equal(storedState.records.plot_summary[0].values.支线.split('\n').length, 26);
    ledger.reconcileNow({ reason: 'chat_changed', force: true });
    assert.equal(storedState.records.plot_summary[0].values.主线.split('\n').length, 26);
    ledger.rebaseState(storedState, { reason: 'manual-rebase' });
    storedState.tables.find((table) => table.id === 'plot_summary').hidden = true;
    ledger.reconcileNow({ reason: 'table_hidden', force: true });
    assert.equal(storedState.records.plot_summary[0].values.主线.split('\n').length, 26);
    chat.splice(840, 4);
    ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });
    assert.equal(storedState.records.plot_summary[0].values.主线.split('\n').length, 26);
    assert.equal(storedState.records.plot_summary[0].plotItemMeta.branch[0].sourceRange.start, 846);
    chat[846].mes = assistantMemoryMessage('#主线摘要\n[2026年9月22日,18:00-19:30] | 内容: 已修改的事件。').mes;
    ledger.reconcileNow({ reason: 'message_edited', force: true });
    assert.doesNotMatch(storedState.records.plot_summary[0].values.主线, /第850楼的独立事件/);
    chat.splice(848);
    ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });
    assert.equal(storedState.records.plot_summary?.[0]?.values?.主线 || '', '');
    assert.equal(storedState.records.plot_summary?.[0]?.values?.支线 || '', '');
});

test('hidden floor replay survives real storage, snapshots, reload and ledger reconciliation for both kinds', () => {
    const values = new Map();
    const testChat = Array.from({ length: 901 }, (_, floor) => ({
        ...assistantMemoryMessage(`#主线摘要\n[0117年12月16日,20:28-20:58] | 内容: 主线事件${floor}。\n#支线摘要\n[0117年12月16日,20:28-20:58] | 内容: 支线事件${floor}。`),
        is_user: floor % 2 === 0,
        is_system: floor < 897,
        is_yzm_hidden_floor: floor < 897,
    }));
    const testContext = { chat: testChat, chatId: 'replay', characterId: 0, chatMetadata: {}, eventSource: { on() {} }, eventTypes: {} };
    const sandbox = {
        console, structuredClone, CustomEvent,
        localStorage: {
            get length() { return values.size; },
            key: (index) => [...values.keys()][index],
            getItem: (key) => values.get(key) ?? null,
            setItem: (key, value) => values.set(key, String(value)),
            removeItem: (key) => values.delete(key),
        },
        SillyTavern: { getContext: () => testContext },
        document: { addEventListener() {}, getElementById: () => null },
        window: {
            YuzukiMemory: { GlobalSettings: { get: (key, fallback) => key === 'yzm_memory_global_plugin_settings' ? { fillMode: 'realtime' } : fallback } },
            setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
            addEventListener() {}, dispatchEvent() {},
        },
    };
    vm.createContext(sandbox);
    for (const module of ['storage', 'plot-summary', 'memory-tag-parser', 'branch-snapshot', 'floor-ledger']) {
        vm.runInContext(fs.readFileSync(new URL(`../config/${module}.js`, import.meta.url), 'utf8'), sandbox);
    }
    const { Storage: storage, MemoryTagParser: parser, FloorLedger: ledger, BranchSnapshot: snapshots } = sandbox.window.YuzukiMemory;
    const fallback = parser.createDefaultState();
    storage.saveState(fallback, fallback, undefined, { force: true });
    parser.applyMemoryText(testChat[897].mes, { floor: 897, dispatch: false });
    let state = storage.loadState(fallback);
    state.records.plot_summary = [];
    storage.saveState(state, fallback, undefined, { force: true, saveOrigin: 'manual' });
    state = storage.loadState(fallback);
    const replay = parser.preparePlotReplay(state, '850-900');
    assert.equal(replay.added, 50);
    assert.equal(replay.foundFloors, 25);
    state.records.plot_summary = replay.records;
    storage.saveState(state, fallback, undefined, { force: true, saveOrigin: 'manual' });
    snapshots.markManualEdit();
    snapshots.captureCurrentStateSnapshot(state);
    ledger.reconcileNow({ force: true });
    const loaded = storage.loadState(fallback);
    for (const [kind, field] of [['main', '主线'], ['branch', '支线']]) {
        assert.equal(loaded.records.plot_summary[0].values[field].split('\n').length, 25);
        assert.equal(loaded.records.plot_summary[0].plotItemMeta[kind][0].sourceRange.start, 851);
    }
    assert.equal(testChat[851].is_system, true, 'replay must not unhide source floors');
});

test('alias matcher normalizes full-width separators for newly stored primary keys', () => {
    const matcher = window.YuzukiMemory.CharacterNameMatcher;
    const aliasMatch = { values: { 设定名: '苍穹议会|天空议会' } };
    const primaryMatch = { values: { 设定名: '天空议会|天穹议会' } };

    assert.equal(matcher.formatNames('苍穹议会｜天空议会｜苍穹议会'), '苍穹议会|天空议会');
    assert.equal(matcher.getDisplayName('誓约之剑|银色长剑'), '誓约之剑');
    assert.equal(
        matcher.findMatchingRecord([aliasMatch, primaryMatch], '设定名', '天空议会'),
        primaryMatch,
    );
});

test('personality opt-out follows a profile alias and allows other fields and characters', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const state = parser.createDefaultState();
    const profile = seedRecord(state, 'character_profile', { 角色名: '许清让|清让' });
    profile.skipPersonality = true;
    const rows = parser.extractMemoryRows('<Memory><!--\n#角色档案\n[清让] | 性格: 冷静 | 身份: 学生\n[小月] | 性格: 活泼\n--></Memory>');
    assert.equal(parser.applyRowsToState(state, rows), 2);
    assert.equal(profile.values.性格, '');
    assert.equal(profile.values.身份, '学生');
    assert.equal(state.records.character_profile[1].values.性格, '活泼');
    const onlyPersonality = parser.extractMemoryRows('<Memory><!--\n#角色档案\n[清让] | 性格: 沉稳\n--></Memory>');
    assert.equal(parser.applyRowsToState(state, onlyPersonality), 0);
    delete profile.skipPersonality;
    assert.equal(parser.applyRowsToState(state, onlyPersonality), 1);
    assert.equal(profile.values.性格, '沉稳');
});

test('character profile aliases update one record and preserve the composite primary key', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const state = parser.createDefaultState();
    const record = seedRecord(state, 'character_profile', {
        角色名: '阿德里安·克罗夫特｜阿德里安',
        身份: '商人',
    });
    const rows = parser.extractMemoryRows('<Memory><!--\n#角色档案\n[阿德里安] | 身份: 骑士\n--></Memory>');

    assert.equal(parser.applyRowsToState(state, rows), 1);
    assert.equal(state.records.character_profile.length, 1);
    assert.equal(record.values.角色名, '阿德里安·克罗夫特｜阿德里安');
    assert.equal(record.values.身份, '骑士');
});

test('item aliases update one record and preserve the composite primary key', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const state = parser.createDefaultState();
    const record = seedRecord(state, 'item_tracking', {
        物品名称: '誓约之剑|银色长剑',
        状态: '完好',
    });
    const rows = parser.extractMemoryRows('<Memory><!--\n#物品追踪\n[银色长剑] | 状态: 损坏\n--></Memory>');

    assert.equal(parser.applyRowsToState(state, rows), 1);
    assert.equal(state.records.item_tracking.length, 1);
    assert.equal(record.values.物品名称, '誓约之剑|银色长剑');
    assert.equal(record.values.状态, '损坏');
});

test('world setting aliases update one record and preserve the composite primary key', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const state = parser.createDefaultState();
    const record = seedRecord(state, 'world_setting', {
        设定名: '苍穹议会|天空议会',
        详细说明: '旧说明',
    });
    const rows = parser.extractMemoryRows('<Memory><!--\n#世界设定\n[天空议会] | 详细说明: 新说明\n--></Memory>');

    assert.equal(parser.applyRowsToState(state, rows), 1);
    assert.equal(state.records.world_setting.length, 1);
    assert.equal(record.values.设定名, '苍穹议会|天空议会');
    assert.equal(record.values.详细说明, '新说明');
});

test('ancient plot summary dates survive realtime Memory parsing', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    storedState = parser.createDefaultState();
    chat = [assistantMemoryMessage([
        '#主线摘要',
        '[景和七年三月十五日,20:00-20:30] | 内容: 沈昭阳将楚玄带回永宁王府',
    ].join('\n'))];

    assert.equal(parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false }).success, true);
    const record = storedState.records.plot_summary[0];
    const item = window.YuzukiMemory.PlotSummary.normalizeStoredItems(record.values.主线)[0];

    assert.equal(item.date, '景和七年三月十五日');
    assert.equal(item.startTime, '20:00');
    assert.equal(item.endTime, '20:30');
});

test('hidden tables reject realtime rows and keep skipped rows out of the floor ledger', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    storedState = parser.createDefaultState();
    storedState.tables.find((table) => table.id === 'item_tracking').hidden = true;
    const hiddenRows = parser.extractMemoryRows('<Memory><!--\n#物品追踪\n[旧钥匙] | 状态: 已获得\n--></Memory>');

    assert.equal(parser.applyRowsToState(storedState, hiddenRows), 0);
    assert.deepEqual(storedState.records.item_tracking || [], []);

    chat = [assistantMemoryMessage([
        '#物品追踪',
        '[旧钥匙] | 状态: 已获得',
        '#角色档案',
        '[爱丽丝] | 身份: 法师',
    ].join('\n'))];
    const applied = parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false });

    assert.equal(applied.success, true);
    assert.equal(applied.count, 1);
    assert.deepEqual(storedState.records.item_tracking || [], []);
    assert.equal(storedState.records.character_profile[0].values.身份, '法师');
    const entry = storedState.floorLedger.entries[storedState.floorLedger.activeEntries[0].id];
    assert.deepEqual(entry.rows.map((row) => row.table), ['角色档案']);
});

test('hiding a table does not prevent deletion replay from removing its older accepted rows', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('获得钥匙'),
        assistantMemoryMessage('#物品追踪\n[旧钥匙] | 状态: 已获得'),
    ];

    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    assert.equal(storedState.records.item_tracking.length, 1);
    storedState.tables.find((table) => table.id === 'item_tracking').hidden = true;

    chat = [chat[0]];
    ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });

    assert.deepEqual(storedState.records.item_tracking, []);
});

test('trace optimization replaces duplicate items with one new merged record', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const state = parser.createDefaultState();
    const first = seedRecord(state, 'item_tracking', {
        物品名称: '黑色真皮素描本',
        物品描述: '黑色真皮封面，边角有磨损',
        持有者: 'yuzuki',
        状态: '损坏',
    });
    const second = seedRecord(state, 'item_tracking', {
        物品名称: '黑色皮质速写本',
        物品位置: '书桌抽屉内',
        状态: '完好',
        备注: '内页记录了关键线索',
    });
    state.activeRecordIds.item_tracking = second.id;
    const mergeStats = {};
    const rows = parser.extractMemoryRows(`<Memory><!--
#物品追踪
[黑色素描本|黑色真皮素描本|黑色皮质速写本] | 物品描述: 黑色皮质封面的随身素描本，内页记录了关键线索 | 状态: 完好
--></Memory>`);

    assert.equal(parser.applyRowsToState(state, rows, { mergeAliasDuplicates: true, mergeStats }), 1);
    assert.equal(state.records.item_tracking.length, 1);
    const merged = state.records.item_tracking[0];
    assert.notEqual(merged.id, first.id);
    assert.notEqual(merged.id, second.id);
    assert.equal(merged.values.物品名称, '黑色素描本|黑色真皮素描本|黑色皮质速写本');
    assert.equal(merged.values.物品描述, '黑色皮质封面的随身素描本，内页记录了关键线索');
    assert.equal(merged.values.物品位置, '书桌抽屉内');
    assert.equal(merged.values.持有者, 'yuzuki');
    assert.equal(merged.values.状态, '完好');
    assert.equal(merged.values.备注, '内页记录了关键线索');
    assert.equal(state.activeRecordIds.item_tracking, merged.id);
    assert.deepEqual(mergeStats, {
        mergedGroupCount: 1,
        removedRecordCount: 2,
        createdRecordCount: 1,
        tableIds: ['item_tracking'],
        createdRecordIds: [merged.id],
    });
});

test('ordinary table writes never delete duplicate alias matches', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const state = parser.createDefaultState();
    const first = seedRecord(state, 'item_tracking', { 物品名称: '旧名称A', 状态: '损坏' });
    const second = seedRecord(state, 'item_tracking', { 物品名称: '旧名称B', 状态: '完好' });
    const rows = parser.extractMemoryRows(`<Memory><!--
#物品追踪
[规范名称|旧名称A|旧名称B] | 状态: 丢失
--></Memory>`);

    assert.equal(parser.applyRowsToState(state, rows), 1);
    assert.equal(state.records.item_tracking.length, 2);
    assert.equal(state.records.item_tracking[0], first);
    assert.equal(state.records.item_tracking[1], second);
    assert.equal(first.values.物品名称, '旧名称A');
    assert.equal(first.values.状态, '丢失');
    assert.equal(second.values.物品名称, '旧名称B');
    assert.equal(second.values.状态, '完好');
});

test('trace optimization merges duplicate character and world-setting records', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const cases = [
        {
            tableId: 'character_profile',
            primary: '角色名',
            oldNames: ['阿德里安', '克罗夫特先生'],
            mergedName: '阿德里安·克罗夫特|阿德里安|克罗夫特先生',
            updates: { 身份: '王城骑士', 当前位置: '王城·议事厅' },
        },
        {
            tableId: 'world_setting',
            primary: '设定名',
            oldNames: ['天空议会', '天穹议会'],
            mergedName: '苍穹议会|天空议会|天穹议会',
            updates: { 类型: '组织', 详细说明: '统辖浮空城邦的议事组织' },
        },
    ];

    cases.forEach(({ tableId, primary, oldNames, mergedName, updates }) => {
        const state = parser.createDefaultState();
        const oldRecords = oldNames.map((name, index) => seedRecord(state, tableId, {
            [primary]: name,
            ...Object.fromEntries(Object.entries(updates).slice(index, index + 1)),
        }));
        const table = state.tables.find((entry) => entry.id === tableId);
        const fields = Object.entries(updates).map(([name, value]) => `${name}: ${value}`).join(' | ');
        const rows = [{ table: table.name, primaryValue: mergedName, values: updates }];

        assert.equal(parser.applyRowsToState(state, rows, { mergeAliasDuplicates: true }), 1);
        assert.equal(state.records[tableId].length, 1);
        const merged = state.records[tableId][0];
        assert.equal(merged.values[primary], mergedName, fields);
        oldRecords.forEach((record) => assert.notEqual(merged.id, record.id));
        Object.entries(updates).forEach(([name, value]) => assert.equal(merged.values[name], value));
    });
});

test('trace optimization requires multiple names and multiple matched records before deleting', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const oneMatchState = parser.createDefaultState();
    const oneMatchRecord = seedRecord(oneMatchState, 'item_tracking', { 物品名称: '旧名称A', 状态: '损坏' });
    const oneMatchRows = [{
        table: '物品追踪',
        primaryValue: '规范名称|旧名称A|不存在的旧名称',
        values: { 状态: '完好' },
    }];

    assert.equal(parser.applyRowsToState(oneMatchState, oneMatchRows, { mergeAliasDuplicates: true }), 1);
    assert.equal(oneMatchState.records.item_tracking.length, 1);
    assert.equal(oneMatchState.records.item_tracking[0].id, oneMatchRecord.id);

    const oneNameState = parser.createDefaultState();
    const first = seedRecord(oneNameState, 'item_tracking', { 物品名称: '同名物品', 状态: '损坏' });
    const second = seedRecord(oneNameState, 'item_tracking', { 物品名称: '同名物品', 状态: '完好' });
    const oneNameRows = [{ table: '物品追踪', primaryValue: '同名物品', values: { 状态: '丢失' } }];

    assert.equal(parser.applyRowsToState(oneNameState, oneNameRows, { mergeAliasDuplicates: true }), 1);
    assert.equal(oneNameState.records.item_tracking.length, 2);
    assert.equal(oneNameState.records.item_tracking[0].id, first.id);
    assert.equal(oneNameState.records.item_tracking[1].id, second.id);
});

test('camelCase SillyTavern delete event replays state after its message disappears', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [{
        is_user: false,
        is_system: false,
        swipe_id: 0,
        swipes: [],
        extra: {},
        mes: '<Memory><!--\n#角色档案\n[爱丽丝] | 身份: 法师 | 性格: 冷静\n--></Memory>',
    }];

    const applied = parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false });

    assert.equal(applied.success, true);
    assert.equal(storedState.records.character_profile.length, 1);
    assert.equal(storedState.records.character_profile[0].values.身份, '法师');
    assert.ok(chat[0].extra.yzm_memory_floor_delta?.entryId);
    assert.equal(storedState.floorLedger.activeEntries.length, 1);

    chat = [];
    eventSource.emit(context.eventTypes.MESSAGE_DELETED, 0);
    flushTimers();

    assert.deepEqual(storedState.records.character_profile, []);
    assert.deepEqual(storedState.floorLedger.activeEntries, []);
});

for (const order of ['parser-first', 'ledger-first']) {
    test(`editing only prose preserves the applied floor and later updates (${order})`, () => {
        const parser = window.YuzukiMemory.MemoryTagParser;
        const ledger = window.YuzukiMemory.FloorLedger;
        const snapshot = window.YuzukiMemory.BranchSnapshot;
        const originalSnapshot = { ...snapshot };
        let rollbackCount = 0;
        let signature = 'previous-full-body-signature';
        Object.assign(snapshot, {
            isRealtimeEnabled: () => true,
            getProcessedMessageSignature: () => signature,
            setProcessedMessageSignature: (_floor, value) => { signature = value; },
            rollbackBeforeMessage: () => { rollbackCount += 1; },
        });
        try {
            storedState = parser.createDefaultState();
            chat = [
                assistantMemoryMessage('#角色档案\n[爱丽丝] | 身份: 法师 | 性格: 冷静'),
                assistantMemoryMessage('#角色档案\n[爱丽丝] | 身份: 旅人'),
            ];
            chat.forEach((message, floor) => {
                message.mes = `原始正文\n${message.mes}`;
                message.swipes = [message.mes];
                assert.equal(parser.applyMemoryText(message.mes, { floor }).success, true);
            });
            const originalRecords = clone(storedState.records);
            const originalEntries = clone(storedState.floorLedger.activeEntries);
            chat[0].mes = chat[0].mes.replace('原始正文', '仅修改正文的措辞');
            chat[0].swipes[0] = chat[0].mes;
            assert.equal(ledger.hasUnchangedMessageDelta(0, chat[0]), true);
            if (order === 'ledger-first') ledger.reconcileNow({ force: true });
            parser.processMessage(0);
            ledger.reconcileNow({ force: true });
            assert.equal(rollbackCount, 0, 'prose edits must not restore an earlier whole-table snapshot');
            assert.deepEqual(storedState.records, originalRecords);
            assert.deepEqual(storedState.floorLedger.activeEntries, originalEntries);

            chat.splice(0, 1);
            ledger.reconcileNow({ force: true, pruneRemoved: true });
            assert.equal(storedState.records.character_profile[0].values.身份, '旅人');
            assert.equal(storedState.records.character_profile[0].values.性格, '');
            assert.equal(storedState.floorLedger.activeEntries.length, 1);
        } finally {
            Object.keys(snapshot).forEach((key) => { delete snapshot[key]; });
            Object.assign(snapshot, originalSnapshot);
            timers.clear();
        }
    });
}

test('changing Memory or generation identity cannot reuse an unchanged floor delta', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [assistantMemoryMessage('#角色档案\n[爱丽丝] | 身份: 法师')];
    assert.equal(parser.applyMemoryText(chat[0].mes, { floor: 0 }).success, true);
    const original = chat[0].mes;
    chat[0].mes = original.replace('法师', '旅人');
    assert.equal(ledger.hasUnchangedMessageDelta(0, chat[0]), false);
    ledger.reconcileNow({ force: true });
    assert.equal(storedState.records.character_profile.length, 0);

    storedState = parser.createDefaultState();
    chat = [assistantMemoryMessage('#角色档案\n[爱丽丝] | 身份: 法师')];
    assert.equal(parser.applyMemoryText(chat[0].mes, { floor: 0 }).success, true);
    chat[0].mes = `新生成正文\n${chat[0].mes}`;
    chat[0].extra.gen_id = 'new-generation';
    assert.equal(ledger.hasUnchangedMessageDelta(0, chat[0]), false);
    ledger.reconcileNow({ force: true });
    assert.equal(storedState.records.character_profile.length, 0);
    timers.clear();
});

test('cloud chat fallback persists floor markers through saveChatConditional', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    storedState = parser.createDefaultState();
    chat = [assistantMemoryMessage('#角色档案\n[云端角色] | 身份: 侍卫')];
    const previousContextSaveChat = context.saveChat;
    const previousWindowSaveChatConditional = window.saveChatConditional;
    let saveCalls = 0;
    context.saveChat = undefined;
    window.saveChatConditional = () => {
        saveCalls += 1;
    };

    try {
        assert.equal(parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false }).success, true);
        assert.ok(chat[0].extra.yzm_memory_floor_delta?.entryId);
        flushTimers();
        assert.equal(saveCalls, 1);
    } finally {
        context.saveChat = previousContextSaveChat;
        window.saveChatConditional = previousWindowSaveChatConditional;
        timers.clear();
    }
});

test('markerless cloud chat recovers active floors by signature before deletion replay', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        assistantMemoryMessage('#角色档案\n[云端角色] | 身份: 侍卫'),
        assistantMemoryMessage('#角色档案\n[云端角色] | 当前位置: 后院'),
    ];

    assert.equal(parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false }).success, true);
    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    delete chat[0].extra.yzm_memory_floor_delta;
    delete chat[1].extra.yzm_memory_floor_delta;
    chat.splice(1, 1);

    assert.equal(ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true }).changed, true);
    const record = storedState.records.character_profile[0];
    assert.equal(record.values.身份, '侍卫');
    assert.equal(record.values.当前位置, '');
    assert.ok(chat[0].extra.yzm_memory_floor_delta?.entryId, 'existing cloud floor should regain its marker');
    assert.equal(storedState.floorLedger.activeEntries.length, 1);
});

test('aligned dated plot history is verified without replay, including after manual edits', () => {
    const { MemoryTagParser: parser, FloorLedger: ledger } = window.YuzukiMemory;
    storedState = parser.createDefaultState();
    chat = [];
    for (let floor = 0; floor < 12; floor++) {
        const message = assistantMemoryMessage(`#剧情摘要\n[2026年1月4日,08:00-09:15]|内容:剧情事件${floor}`);
        chat.push(message);
        assert.equal(parser.applyMemoryText(message.mes, { floor, dispatch: false }).success, true);
    }
    const record = storedState.records.plot_summary[0];
    record.values.主线 = record.values.主线.replace('剧情事件0', '手工修改');
    record.plotItemMeta.main[0].editedAt = 10;
    const expected = clone(record);
    const original = parser.applyRowsToState;
    parser.applyRowsToState = () => assert.fail('aligned dated history should not replay');
    try {
        assert.equal(ledger.reconcileNow({ reason: 'chat_changed' }).reason, 'already_aligned');
        assert.deepEqual(storedState.records.plot_summary[0], expected);
    } finally {
        parser.applyRowsToState = original;
        timers.clear();
    }
});

test('trace joins fragmented headings, plot content and item fields', () => {
    const { MemoryTagParser: parser, TaskRunner: runner } = window.YuzukiMemory;
    storedState = parser.createDefaultState();
    const text = '<Memory>\n#主\n\n线摘要\n[丙午年十月廿五,17:00-18:30]|\n\n内容:照尘喂食归墟\n\n，归墟吞食肉干。\n#支线摘要\n[18:30-19:00]|内容:散步\n#物品追踪\n[承影剑]|物品描述:大黎\n\n皇室佩剑|持有\n\n者:照尘\n</Memory>';
    const result = runner.rebuildTaskResultFromText('trace', { range: { start: 0, end: 1 } }, text);
    const rows = result.parsed.memoryRows;
    assert.equal(rows.length, 3);
    assert.equal(rows[2].values.物品描述, '大黎皇室佩剑');
    assert.equal(rows[2].values.持有者, '照尘');
    assert.equal(runner.commitTraceResult(storedState, result).success, true);
    assert.match(storedState.records.plot_summary[0].values.主线, /照尘喂食归墟，归墟吞食肉干。/);
    assert.match(storedState.records.plot_summary[0].values.支线, /散步/);
});

test('bulk middle deletion keeps both surviving plot timelines', () => {
    const { MemoryTagParser: parser, FloorLedger: ledger } = window.YuzukiMemory;
    storedState = parser.createDefaultState();
    chat = [];
    for (let i = 0; i < 6; i++) {
        chat.push(userMessage('输入' + i), assistantMemoryMessage('#主线摘要\n[2026年1月4日,08:00-09:15]|内容:主事件' + i + '\n#支线摘要\n[2026年1月4日,09:15-09:30]|内容:支事件' + i));
        assert.equal(parser.applyMemoryText(chat.at(-1).mes, { floor: chat.length - 1, dispatch: false }).success, true);
    }
    chat.splice(2, 6);
    ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });
    for (const key of ['主线', '支线']) {
        assert.deepEqual(storedState.records.plot_summary[0].values[key].match(/事件\d/g), ['事件0', '事件4', '事件5']);
    }
    timers.clear();
});

test('generic plot summaries write every item to main in realtime and batch trace', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const runner = window.YuzukiMemory.TaskRunner;
    const message = assistantMemoryMessage([
        '#剧情摘要',
        '[2026年1月4日,08:00-09:15]|内容:A和B商量去找C;[09:25-12:15]|内容:A购买礼物',
        '[2026年1月4日,08:00-09:10]|内容:C和D商讨工作;[09:30-10:20]|内容:C确认账册异常',
        '#角色档案',
        '[A]|身份:顾客',
        '#世界设定',
        '[商场]|类型:地点|详细说明:城内商场',
    ].join('\n'));
    for (const mode of ['realtime', 'trace']) {
        timers.clear();
        storedState = parser.createDefaultState();
        seedRecord(storedState, 'plot_summary', { 主线: '', 支线: '2026年1月3日,10:00-10:10\t原有支线' });
        chat = [message];
        let result;
        if (mode === 'realtime') {
            result = parser.applyMemoryText(message.mes, { floor: 0, dispatch: false });
        } else {
            const parsedResult = runner.rebuildTaskResultFromText('trace', { range: { start: 0, end: 0 } }, message.mes);
            assert.equal(parsedResult.parsed.memoryRows.length, 6);
            result = runner.commitTraceResult(storedState, parsedResult);
        }
        assert.equal(result.success, true, mode);
        const plot = storedState.records.plot_summary[0];
        assert.deepEqual(plot.values.主线.split('\n'), [
            '2026年1月4日,08:00-09:15\tA和B商量去找C',
            '2026年1月4日,08:00-09:10\tC和D商讨工作',
            '2026年1月4日,09:25-12:15\tA购买礼物',
            '2026年1月4日,09:30-10:20\tC确认账册异常',
        ], mode);
        assert.equal(plot.values.支线, '2026年1月3日,10:00-10:10\t原有支线', mode);
        assert.equal(storedState.records.character_profile[0].values.身份, '顾客', mode);
        assert.equal(storedState.records.world_setting[0].values.详细说明, '城内商场', mode);
    }
    timers.clear();
});

test('explicit delete event replays plot and character state despite a stale generation flag', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    storedState = parser.createDefaultState();
    chat = [assistantMemoryMessage([
        '#主线摘要',
        '[2026年9月21日,10:00-10:10] | 内容: 爱丽丝进入遗迹。',
        '#角色状态',
        '[爱丽丝] | 好感度: 12 | 疲劳值: 8',
    ].join('\n'))];

    const applied = parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false });

    assert.equal(applied.success, true);
    assert.match(storedState.records.plot_summary[0].values.主线, /爱丽丝进入遗迹/);
    assert.equal(storedState.records.character_status[0].values.好感度, '12');

    timers.clear();
    chat = [];
    branchBusy = true;
    try {
        eventSource.emit(context.eventTypes.MESSAGE_DELETED, 0);
        const scheduled = timers.entries().next().value;
        assert.ok(scheduled, 'delete event should schedule ledger reconciliation');
        const [timerId, handler] = scheduled;
        timers.delete(timerId);
        handler();

        assert.deepEqual(storedState.records.plot_summary, []);
        assert.deepEqual(storedState.records.character_status, []);
        assert.deepEqual(storedState.floorLedger.activeEntries, []);
    } finally {
        branchBusy = false;
        timers.clear();
    }
});

test('loading a shortened branch replays all message-backed memory to the branch point', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('开始'),
        assistantMemoryMessage([
            '#主线摘要',
            '[2026年10月7日,09:00-09:10] | 内容: 爱丽丝抵达城门。',
            '#角色档案',
            '[爱丽丝] | 身份: 骑士',
        ].join('\n')),
        userMessage('继续'),
        assistantMemoryMessage([
            '#主线摘要',
            '[2026年10月7日,09:20-09:30] | 内容: 爱丽丝进入王宫。',
            '#角色状态',
            '[爱丽丝] | 好感度: 15',
            '#物品追踪',
            '[王宫钥匙] | 物品描述: 打开内殿',
            '#世界设定',
            '[王宫宵禁] | 详细说明: 入夜后封门',
        ].join('\n')),
    ];

    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    assert.equal(parser.applyMemoryText(chat[3].mes, { floor: 3, dispatch: false }).success, true);
    assert.match(storedState.records.plot_summary[0].values.主线, /进入王宫/);
    assert.equal(storedState.records.character_status.length, 1);
    assert.equal(storedState.records.item_tracking.length, 1);
    assert.equal(storedState.records.world_setting.length, 1);

    chat = chat.slice(0, 2);
    ledger.scheduleReconcile('session_ready', 0, { pruneRemoved: true });
    flushTimers();

    assert.match(storedState.records.plot_summary[0].values.主线, /抵达城门/);
    assert.doesNotMatch(storedState.records.plot_summary[0].values.主线, /进入王宫/);
    assert.equal(storedState.records.character_profile[0].values.身份, '骑士');
    assert.deepEqual(storedState.records.character_status, []);
    assert.deepEqual(storedState.records.item_tracking, []);
    assert.deepEqual(storedState.records.world_setting, []);
    assert.equal(storedState.floorLedger.activeEntries.length, 1);
    assert.equal(Object.keys(storedState.floorLedger.entries).length, 1);
});

test('swipe processing consumes both rollback guards', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    storedState = parser.createDefaultState();
    chat = [{
        is_user: false,
        is_system: false,
        swipe_id: 1,
        swipes: ['old branch', '<Memory><!--\n#角色档案\n[爱丽丝] | 身份: 骑士\n--></Memory>'],
        extra: {},
        mes: '<Memory><!--\n#角色档案\n[爱丽丝] | 身份: 骑士\n--></Memory>',
    }];
    swipeRollbackPending = true;
    applyRollbackPending = true;

    parser.processMessage(0, { force: true });

    assert.equal(swipeRollbackPending, false);
    assert.equal(applyRollbackPending, false);
    assert.equal(storedState.records.character_profile[0].values.身份, '骑士');
});

test('verified ledger survives empty and incomplete reloads, then honors explicit deletion', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    storedState = parser.createDefaultState();
    chat = [{
        is_user: false,
        is_system: false,
        swipe_id: 0,
        swipes: [],
        extra: {},
        mes: '<Memory><!--\n#角色档案\n[爱丽丝] | 身份: 法师\n--></Memory>',
    }];
    parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false });
    assert.equal(storedState.records.character_profile.length, 1);

    const loaded = chat.slice();
    const before = clone(storedState);
    chat.length = 0;
    assert.equal(typeof monitorHandler, 'function');
    monitorHandler();
    flushTimers();
    assert.deepEqual(storedState, before);
    const ledger = window.YuzukiMemory.FloorLedger;
    chat.push(userMessage('loading'));
    ledger.reconcileNow({ reason: 'chat_changed', pruneRemoved: true });
    assert.deepEqual(storedState, before);
    chat = loaded;
    monitorHandler();
    flushTimers();
    assert.equal(storedState.records.character_profile.length, 1);
    chat = [];
    ledger.scheduleReconcile('message_deleted', 0, { pruneRemoved: true, force: true });
    ledger.scheduleReconcile('message_rendered', 0);
    flushTimers();

    assert.deepEqual(storedState.records.character_profile, []);
    assert.deepEqual(storedState.floorLedger.activeEntries, []);
});

test('monitor still replays a missing floor when another active marker survives', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    storedState = parser.createDefaultState();
    chat = [
        assistantMemoryMessage('#角色档案\n[爱丽丝] | 身份: 法师'),
        assistantMemoryMessage('#角色档案\n[鲍勃] | 身份: 守卫'),
    ];
    chat.forEach((message, floor) => {
        assert.ok(parser.applyMemoryText(message.mes, { floor, dispatch: false }).success);
    });
    assert.equal(storedState.records.character_profile.length, 2);
    monitorHandler();
    flushTimers();
    chat.pop();
    monitorHandler();
    flushTimers();
    assert.equal(storedState.records.character_profile.length, 1);
    assert.equal(storedState.floorLedger.activeEntries.length, 1);
});

test('bulk deleting every assistant floor clears all realtime rows while user floors remain', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('第一轮'),
        assistantMemoryMessage('#角色档案\n[爱丽丝] | 身份: 法师 | #待办事项: 调查遗迹'),
        userMessage('第二轮'),
        assistantMemoryMessage('#角色档案\n[爱丽丝] | 当前位置: 森林 | #待办事项: 寻找线索'),
        userMessage('第三轮'),
        assistantMemoryMessage('#物品追踪\n[钥匙] | 状态: 已获得 | 备注: 来自守卫'),
        userMessage('保留到最后的用户楼层'),
    ];

    for (const floor of [1, 3, 5]) {
        const applied = parser.applyMemoryText(chat[floor].mes, { floor, dispatch: false });
        assert.equal(applied.success, true);
    }
    assert.equal(storedState.floorLedger.activeEntries.length, 3);

    chat = chat.filter((message) => message.is_user === true);
    const result = ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });

    assert.equal(result.changed, true);
    assert.equal(chat.length, 4);
    assert.deepEqual(storedState.records.character_profile, []);
    assert.deepEqual(storedState.records.item_tracking, []);
    assert.deepEqual(storedState.floorLedger.activeEntries, []);
    assert.deepEqual(storedState.floorLedger.entries, {});
});

test('deleting a floor removes primary-only replay shells from every non-summary table', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    storedState.tables.push({
        id: 'custom_notes',
        name: '自定义记录',
        icon: 'note',
        columns: ['名称', '内容'],
        hidden: false,
    });
    storedState.records.custom_notes = [];
    chat = [assistantMemoryMessage([
        '#主线摘要',
        '[2026年9月22日,10:00-10:10] | 内容: 张三进入大厅。',
        '#角色档案',
        '[张三] | 身份: 侍卫',
        '#角色状态',
        '[张三] | 好感度: 10',
        '#物品追踪',
        '[钥匙] | 状态: 已获得',
        '#世界设定',
        '[大厅] | 类型: 地点',
        '#自定义记录',
        '[线索] | 内容: 墙上有暗门',
    ].join('\n'))];

    assert.equal(parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false }).success, true);
    const managedTables = storedState.tables.filter((table) => table.id !== 'memory_summary');
    managedTables.forEach((table) => {
        const records = storedState.records[table.id] || [];
        assert.equal(records.length, 1, `${table.name} should contain the realtime record`);
        storedState.activeRecordIds[table.id] = records[0].id;
        const primary = parser.cleanColumnName(table.columns[0]);
        Object.keys(records[0].values || {}).forEach((name) => {
            if (table.id === 'plot_summary' || name !== primary) records[0].values[name] = '';
        });
    });

    chat = [];
    assert.equal(ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true }).changed, true);

    managedTables.forEach((table) => {
        assert.deepEqual(storedState.records[table.id], [], `${table.name} should not keep an empty replay shell`);
        assert.equal(storedState.activeRecordIds[table.id], undefined, `${table.name} should clear its stale active record id`);
    });
});

test('deleting assistant floors removes their append items but keeps later manual additions', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('开始'),
        assistantMemoryMessage('#角色档案\n[爱丽丝] | 身份: 法师 | #待办事项: 调查遗迹'),
        userMessage('继续'),
        assistantMemoryMessage('#角色档案\n[爱丽丝] | 当前位置: 森林 | #待办事项: 寻找线索'),
    ];

    for (const floor of [1, 3]) {
        const applied = parser.applyMemoryText(chat[floor].mes, { floor, dispatch: false });
        assert.equal(applied.success, true);
    }

    const currentRecord = storedState.records.character_profile[0];
    currentRecord.values.待办事项 = `${currentRecord.values.待办事项}；用户手工补充`;
    currentRecord.values.约定 = '用户手工约定';

    chat = chat.filter((message) => message.is_user === true);
    ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });

    const rebuiltRecord = storedState.records.character_profile[0];
    assert.equal(storedState.records.character_profile.length, 1);
    assert.equal(rebuiltRecord.values.角色名, '爱丽丝');
    assert.equal(rebuiltRecord.values.身份, '');
    assert.equal(rebuiltRecord.values.当前位置, '');
    assert.deepEqual(
        window.YuzukiMemory.TodoManager.parseTodoItems(rebuiltRecord.values.待办事项).map((item) => item.text),
        ['用户手工补充'],
    );
    assert.equal(rebuiltRecord.values.约定, '用户手工约定');
});

test('deleting a source floor removes its renumbered todos after automatic expiry cleanup', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const todoManager = window.YuzukiMemory.TodoManager;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('2540年1月1日 15:25，进入贸易港'),
        assistantMemoryMessage([
            '#角色档案',
            '[巴隆] | 年龄: 45 | 身份: 管事 | #待办事项: 〔1〕2540-01-01 15:30·检查仓库（低）;〔2〕2540-01-01 16:15·接收展品（高）;〔3〕2540-01-01 20:00·主持晚间营业（中）',
        ].join('\n')),
    ];
    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    storedState.activeRecordIds.character_profile = storedState.records.character_profile[0].id;

    const storage = window.YuzukiMemory.Storage;
    const previousGetSessionId = storage.getCurrentSessionId;
    storage.getCurrentSessionId = () => 'chat:test';
    try {
        const cleanup = todoManager.cleanupExpiredTodos({
            storyTime: todoManager.parseStoryTimeText('<globalTime>2540年1月1日 16:05</globalTime>'),
        });
        assert.equal(cleanup.todoRemovedCount, 1);
    } finally {
        if (previousGetSessionId) storage.getCurrentSessionId = previousGetSessionId;
        else delete storage.getCurrentSessionId;
    }
    assert.match(storedState.records.character_profile[0].values.待办事项, /^〔1〕2540-01-01 16:15/);

    chat.pop();
    assert.equal(ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true }).changed, true);
    assert.deepEqual(storedState.records.character_profile, [], 'expired-item renumbering must not turn surviving AI todos into manual additions');
    assert.equal(storedState.activeRecordIds.character_profile, undefined);
});

test('deleting a middle floor removes only its todos after list renumbering', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const todoManager = window.YuzukiMemory.TodoManager;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('开始'),
        assistantMemoryMessage('#角色档案\n[巴隆] | 身份: 管事 | #待办事项: 〔1〕2540-01-01 15:30·检查仓库（低）;〔2〕2540-01-01 16:15·接收展品（高）'),
        userMessage('继续'),
        assistantMemoryMessage('#角色档案\n[巴隆] | 当前位置: 贸易港 | #待办事项: 〔1〕2540-01-01 20:00·主持晚间营业（中）'),
    ];
    for (const floor of [1, 3]) {
        assert.equal(parser.applyMemoryText(chat[floor].mes, { floor, dispatch: false }).success, true);
    }
    const record = storedState.records.character_profile[0];
    record.values.待办事项 = todoManager.pruneTodoText(
        record.values.待办事项,
        todoManager.parseStoryTimeText('<globalTime>2540年1月1日 16:05</globalTime>'),
    ).value;

    chat.splice(1, 1);
    ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });
    const rebuilt = storedState.records.character_profile[0];
    assert.equal(rebuilt.values.身份, '');
    assert.equal(rebuilt.values.当前位置, '贸易港');
    assert.deepEqual(todoManager.parseTodoItems(rebuilt.values.待办事项).map((item) => item.text), ['主持晚间营业']);
});

test('deleting a floor keeps individually edited and added todos without keeping its unchanged todos', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const todoManager = window.YuzukiMemory.TodoManager;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [assistantMemoryMessage('#角色档案\n[巴隆] | 身份: 管事 | #待办事项: 〔1〕2540-01-01 16:15·接收展品（高）;〔2〕2540-01-01 20:00·主持晚间营业（中）')];
    assert.equal(parser.applyMemoryText(chat[0].mes, { floor: 0, dispatch: false }).success, true);
    const record = storedState.records.character_profile[0];
    record.values.待办事项 = todoManager.updateTodoItemAt(record.values.待办事项, 0, {
        text: '用户修改的接收安排',
    }).value;
    record.values.待办事项 = todoManager.mergeTodoTexts(record.values.待办事项, '〔1〕2540-01-01 21:00·用户补充的安排（低）');

    chat = [];
    ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });
    const rebuilt = storedState.records.character_profile[0];
    assert.equal(rebuilt.values.身份, '');
    assert.deepEqual(todoManager.parseTodoItems(rebuilt.values.待办事项).map((item) => item.text), [
        '用户修改的接收安排',
        '用户补充的安排',
    ]);
});

test('user-deleted todos do not return in later assistant floors or ledger replay', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const todoManager = window.YuzukiMemory.TodoManager;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('开始'),
        assistantMemoryMessage([
            '#角色档案',
            '[爱丽丝] | #待办事项: 〔1〕2035-07-19 10:00·调查遗迹（高）;〔2〕2035-07-19 11:00·寻找线索（中）',
        ].join('\n')),
    ];

    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    const currentRecord = storedState.records.character_profile[0];
    for (let count = 0; count < 2; count += 1) {
        const deleted = todoManager.deleteTodoItemAt(currentRecord.values.待办事项, 0);
        assert.equal(deleted.changed, true);
        todoManager.markTodoItemsDeleted(currentRecord, [deleted.removed]);
        currentRecord.values.待办事项 = deleted.value;
    }

    chat.push(
        userMessage('继续'),
        assistantMemoryMessage([
            '#角色档案',
            '[爱丽丝] | 当前位置: 森林 | #待办事项: 〔1〕2035-07-19 10:00·调查遗迹（低）;〔2〕2035-07-19 11:00·寻找线索（高）;〔3〕2035-07-19 12:00·返回营地（中）',
        ].join('\n')),
    );
    assert.equal(parser.applyMemoryText(chat[3].mes, { floor: 3, dispatch: false }).success, true);

    let rebuiltRecord = storedState.records.character_profile[0];
    assert.deepEqual(
        Array.from(todoManager.parseTodoItems(rebuiltRecord.values.待办事项), (item) => item.text),
        ['返回营地'],
    );
    assert.equal(rebuiltRecord.deletedTodoIdentities.length, 2);

    chat.splice(1, 1);
    assert.equal(ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true }).changed, true);
    rebuiltRecord = storedState.records.character_profile[0];
    assert.deepEqual(
        Array.from(todoManager.parseTodoItems(rebuiltRecord.values.待办事项), (item) => item.text),
        ['返回营地'],
    );
    assert.equal(rebuiltRecord.deletedTodoIdentities.length, 2);
});

test('range-deleted plot nodes stay deleted after realtime reapply and floor-ledger replay', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    const snapshot = window.YuzukiMemory.BranchSnapshot;
    const policyWindow = { YuzukiMemory: {}, setTimeout: () => 1, clearTimeout() {} };
    vm.runInNewContext(fs.readFileSync(new URL('../config/branch-snapshot.js', import.meta.url), 'utf8'), {
        window: policyWindow, console,
    });
    const policy = policyWindow.YuzukiMemory.BranchSnapshot;
    snapshot.markDeletedPlotItems = policy.markDeletedPlotItems;
    snapshot.applyDeletedPlotPolicy = policy.applyDeletedPlotPolicy;
    try {
        storedState = parser.createDefaultState();
        chat = [
            assistantMemoryMessage('#主线摘要\n[2026年7月14日,18:00-19:30] | 内容: 待删除剧情'),
            assistantMemoryMessage('#角色档案\n[爱丽丝] | 身份: 法师'),
        ];
        assert.equal(parser.applyMemoryText(chat[0].mes, { floor: 0 }).success, true);
        assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1 }).success, true);
        const result = window.YuzukiMemory.TaskRunner.deleteContentByExactFloorRange(storedState, 'plot_summary', '0-0');
        assert.equal(result.success, true);
        assert.equal(result.count, 1);
        assert.equal(storedState.records.plot_summary[0].values.主线, '');
        assert.equal(storedState.records.plot_summary[0].deletedPlotItemIdentities.length, 1);
        window.YuzukiMemory.Storage.saveState(storedState);

        // Reapplying the same branch creates a fresh line id; provenance must still suppress it.
        parser.applyMemoryText(chat[0].mes, { floor: 0, force: true });
        assert.equal(storedState.records.plot_summary[0].values.主线, '');
        chat.splice(1, 1);
        ledger.reconcileNow({ force: true, pruneRemoved: true });
        assert.equal(storedState.records.plot_summary[0].values.主线, '');
        assert.equal(storedState.records.plot_summary[0].deletedPlotItemIdentities.length, 1);
        assert.equal(storedState.records.character_profile.length, 0);
    } finally {
        delete snapshot.markDeletedPlotItems;
        delete snapshot.applyDeletedPlotPolicy;
        timers.clear();
    }
});

test('plot replay removes deleted realtime lines and keeps a manually added line with metadata aligned', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('开始'),
        assistantMemoryMessage('#主线摘要\n[2026年7月14日,18:00-19:30] | 内容: 收到温材'),
    ];

    const applied = parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false });
    assert.equal(applied.success, true);
    const currentRecord = storedState.records.plot_summary[0];
    const manualLine = '2026年7月14日,20:00-20:10\t用户手工补充剧情';
    currentRecord.values.主线 = `${currentRecord.values.主线}\n${manualLine}`;
    currentRecord.plotItemMeta.main.push({ id: 'manual_plot', source: 'manual' });
    currentRecord.hiddenPlotItems.main.push(true);

    chat = [chat[0]];
    ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });

    const rebuiltRecord = storedState.records.plot_summary[0];
    assert.equal(storedState.records.plot_summary.length, 1);
    assert.equal(rebuiltRecord.values.主线, manualLine);
    assert.deepEqual(rebuiltRecord.plotItemMeta.main, [{ id: 'manual_plot', source: 'manual' }]);
    assert.deepEqual(rebuiltRecord.hiddenPlotItems.main, [true]);
});

test('table-shape migration keeps realtime plot summaries reversible after their floor is deleted', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('开始'),
        assistantMemoryMessage('#主线摘要\n[2026年9月22日,18:00-19:30] | 内容: 张三进入大厅。'),
    ];

    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    assert.match(storedState.records.plot_summary[0].values.主线, /张三进入大厅/);

    const profileTable = storedState.tables.find((table) => table.id === 'character_profile');
    profileTable.columns.push('阵营');
    assert.equal(ledger.reconcileNow({ reason: 'table-shape-changed', force: true }).changed, true);

    chat = [chat[0]];
    assert.equal(ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true }).changed, true);
    assert.deepEqual(storedState.records.plot_summary, []);
});

test('legacy table-shape rebase removes an orphaned realtime plot summary after its floor is deleted', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('开始'),
        assistantMemoryMessage('#主线摘要\n[2026年9月22日,18:00-19:30] | 内容: 张三进入大厅。'),
    ];

    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    ledger.rebaseState(storedState, { reason: 'table-shape-changed' });
    chat = [chat[0]];

    const result = ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true });
    assert.equal(result.changed, true);
    assert.equal(result.reason, 'table_shape_repaired');
    assert.deepEqual(storedState.records.plot_summary, []);
    assert.deepEqual(storedState.floorLedger.baselineRecords.plot_summary, []);
});

test('realtime apply migrates a changed table shape before replacing the same-floor plot summary', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const ledger = window.YuzukiMemory.FloorLedger;
    storedState = parser.createDefaultState();
    chat = [
        userMessage('开始'),
        assistantMemoryMessage('#主线摘要\n[2026年9月22日,18:00-19:30] | 内容: 张三进入大厅。'),
    ];

    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    storedState.tables.find((table) => table.id === 'character_profile').columns.push('阵营');
    chat[1].mes = assistantMemoryMessage(
        '#主线摘要\n[2026年9月22日,18:00-19:30] | 内容: 张三离开大厅。',
    ).mes;

    assert.equal(parser.applyMemoryText(chat[1].mes, { floor: 1, dispatch: false }).success, true);
    assert.doesNotMatch(storedState.records.plot_summary[0].values.主线, /进入大厅/);
    assert.match(storedState.records.plot_summary[0].values.主线, /离开大厅/);

    chat = [chat[0]];
    assert.equal(ledger.reconcileNow({ reason: 'message_deleted', pruneRemoved: true, force: true }).changed, true);
    assert.deepEqual(storedState.records.plot_summary, []);
});

test('batched plot rows match sequential writes across duplicates, midnight and hidden history', () => {
    const parser = window.YuzukiMemory.MemoryTagParser;
    const rowsFor = (lines) => parser.extractMemoryRows(assistantMemoryMessage(
        ['#主线摘要', ...lines].join('\n')
    ).mes);
    const initial = parser.createDefaultState();
    const options = { range: { start: 4, end: 5 } };
    parser.applyRowsToState(initial, rowsFor(['[2026年1月1日,22:00] | 内容: 旧事件']), options);
    initial.records.plot_summary[0].hiddenPlotItems.main[0] = true;
    const rows = rowsFor([
        '[2026年1月1日,23:58] | 内容: 夜谈',
        '[2026年1月1日,22:00] | 内容: 旧事件',
        '[00:05] | 内容: 跨天',
        '[2026年1月2日,09:00] | 内容: 出门',
    ]);
    assert.equal(rows.length, 4);
    const batch = clone(initial);
    const single = clone(initial);
    assert.equal(parser.applyRowsToState(batch, rows, options), 4);
    rows.forEach((row) => parser.applyRowsToState(single, [row], options));
    const comparable = (state) => {
        const record = clone(state.records.plot_summary[0]);
        record.plotItemMeta.main.slice(1).forEach((meta) => {
            delete meta.id;
            delete meta.createdAt;
        });
        return record;
    };
    assert.deepEqual(comparable(batch), comparable(single));
});

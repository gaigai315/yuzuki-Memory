import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const globalSettingsSource = fs.readFileSync(new URL('../config/global-settings.js', import.meta.url), 'utf8');
const promptLibrarySource = fs.readFileSync(new URL('../config/prompt-library.js', import.meta.url), 'utf8');
const promptSchemeIoSource = fs.readFileSync(new URL('../config/prompt-scheme-io.js', import.meta.url), 'utf8');
const storyDirectorSettingsSource = fs.readFileSync(new URL('../config/story-director-settings.js', import.meta.url), 'utf8');
const memoryWindowSource = fs.readFileSync(new URL('../ui/memory-window.js', import.meta.url), 'utf8');
const memoryCssSource = fs.readFileSync(new URL('../styles/memory.css', import.meta.url), 'utf8');

function getFunctionSource(source, name, nextName) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf(`function ${nextName}(`, start + 1);
    assert.notEqual(start, -1, `${name} should exist`);
    assert.notEqual(end, -1, `${nextName} should follow ${name}`);
    return source.slice(start, end);
}

function createLocalStorage(initial = {}) {
    const values = new Map(Object.entries(initial).map(([key, value]) => [key, JSON.stringify(value)]));
    return {
        getItem: (key) => values.has(key) ? values.get(key) : null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: (key) => values.delete(key),
    };
}

function createPersistentStoryDirectorSandbox({ extension = {}, local = {} } = {}) {
    const localStorage = createLocalStorage(local);
    const extensionSettings = { yuzukiMemory: structuredClone(extension) };
    let immediateSaveCalls = 0;
    let debouncedSaveCalls = 0;
    const sandbox = {
        Blob,
        Date,
        JSON,
        URL,
        console,
        localStorage,
        structuredClone,
        window: {
            YuzukiMemory: {
                settingsBridge: {
                    extensionSettings,
                    saveSettings: () => {
                        immediateSaveCalls += 1;
                    },
                    saveSettingsDebounced: () => {
                        debouncedSaveCalls += 1;
                    },
                },
            },
        },
    };
    vm.createContext(sandbox);
    vm.runInContext(globalSettingsSource, sandbox, { filename: 'global-settings.js' });
    vm.runInContext(promptLibrarySource, sandbox, { filename: 'prompt-library.js' });
    vm.runInContext(storyDirectorSettingsSource, sandbox, { filename: 'story-director-settings.js' });
    return {
        sandbox,
        extensionSettings,
        localStorage,
        getImmediateSaveCalls: () => immediateSaveCalls,
        getDebouncedSaveCalls: () => debouncedSaveCalls,
    };
}

function createSandbox() {
    const globalSettings = new Map();
    const sandbox = {
        Blob,
        Date,
        JSON,
        URL,
        structuredClone,
        window: {
            YuzukiMemory: {
                GlobalSettings: {
                    get: (key, fallback) => globalSettings.has(key) ? structuredClone(globalSettings.get(key)) : fallback,
                    set: (key, value) => {
                        globalSettings.set(key, structuredClone(value));
                        return structuredClone(value);
                    },
                },
            },
            setTimeout() {},
        },
    };
    vm.createContext(sandbox);
    vm.runInContext(promptLibrarySource, sandbox, { filename: 'prompt-library.js' });
    vm.runInContext(storyDirectorSettingsSource, sandbox, { filename: 'story-director-settings.js' });
    vm.runInContext(promptSchemeIoSource, sandbox, { filename: 'prompt-scheme-io.js' });
    return sandbox;
}

test('built-in historian remains available outside prompt schemes', () => {
    const sandbox = createSandbox();
    const library = sandbox.window.YuzukiMemory.PromptLibrary;
    const defaultScheme = library.getDefaultScheme();
    const [defaultHistorian] = library.getDefaultHistorianPrompts();

    assert.equal(Object.hasOwn(defaultScheme.prompts, 'historian'), false);
    assert.equal(defaultHistorian.id, library.getDefaultHistorianPromptId());
    assert.equal(defaultHistorian.builtin, true);
    assert.match(defaultHistorian.prompt, /data extraction, summarization, and structuring engine/);
});

test('status prompt follows table visibility without losing chat preferences', () => {
    const library = createSandbox().window.YuzukiMemory.PromptLibrary;
    const prompts = library.mergeCharacterStatusPrompts([{ id: 'custom', name: '明星养成计划', prompt: '更新' }]);
    const state = { tables: [{ id: 'character_status' }], characterStatusPromptId: '' };
    const resolve = () => library.resolveCharacterStatusPrompt(state, prompts);
    assert.equal(resolve(), prompts[0]);
    state.characterStatusPromptId = 'custom';
    assert.equal(resolve(), prompts[1]);
    state.tables[0].hidden = true;
    assert.equal(resolve(), null);
    state.tables[0].hidden = false;
    assert.equal(resolve(), prompts[1]);
    assert.equal(library.resolveCharacterStatusPrompt(state, prompts.slice(0, 1)), prompts[0]);
    assert.equal(library.resolveCharacterStatusPrompt({ tables: [] }, prompts), null);
});

test('built-in character status prompt remains available with its growth task prompt', () => {
    const sandbox = createSandbox();
    const library = sandbox.window.YuzukiMemory.PromptLibrary;
    const [characterStatusPrompt] = library.getDefaultCharacterStatusPrompts();
    const merged = library.mergeCharacterStatusPrompts([]);

    assert.equal(characterStatusPrompt.id, 'yuzuki_default_character_status_prompt_v1');
    assert.equal(characterStatusPrompt.builtin, true);
    assert.match(characterStatusPrompt.prompt, /只允许更新角色状态表“头部信息”和“状态总览”/);
    assert.match(characterStatusPrompt.prompt, /禁止更新基础属性和事务分组/);
    assert.match(characterStatusPrompt.growthPrompt, /角色属性成长任务设计助手/);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].id, characterStatusPrompt.id);
});

test('built-in story director remains independent from prompt schemes', () => {
    const sandbox = createSandbox();
    const library = sandbox.window.YuzukiMemory.PromptLibrary;
    const defaultScheme = library.getDefaultScheme();
    const [director] = library.getDefaultStoryDirectorPrompts();

    assert.equal(Object.hasOwn(defaultScheme.prompts, 'storyDirector'), false);
    assert.equal(director.id, library.getDefaultStoryDirectorPromptId());
    assert.equal(director.builtin, true);
    assert.match(director.prompt, /<下轮导演卡>/);
    assert.match(director.prompt, /最后一条发言为user方仅输出分支A/);
    assert.match(director.prompt, /最后一条发言为Assistant方,仅输出分支B/);
    assert.match(director.prompt, /根据\{\{user\}\}可能产生的反应,预演其他角色\/群体反应/);
    assert.match(director.prompt, /所有预案仅输出策略意图，严禁包含具体台词、肢体微动作或交互道具/);
    assert.match(director.prompt, /单条严格限 12~22 字/);
    assert.match(director.prompt, /导演卡中的预案或备选词内容严格限制使用副词/);
    assert.match(director.prompt, /预案1\(正向\)/);
    assert.match(director.prompt, /预案2\(中立\)/);
    assert.match(director.prompt, /预案3\(对抗\)/);
    assert.match(director.prompt, /若\{\{user\}\}跳过对话直接推进时间\/场景\/结果/);
    assert.match(director.prompt, /预案内容严禁预设\{\{user\}\}的言行或决定/);
    assert.doesNotMatch(director.prompt, /当前角色正向：顺从\/接纳\/主动/);
    assert.doesNotMatch(director.prompt, /当前\{\{user\}\}可能做出的反应/);
    assert.match(director.prompt, /五大模块类型:所有模块权重相同/);
    assert.match(director.prompt, /近20轮中出现未出现或次数最少的模块/);
    assert.match(director.prompt, /连续5轮未出现时强制调用/);
    assert.match(director.prompt, /核对近20轮账本中的正文实际事件/);
    assert.match(director.prompt, /禁止轨道B复用相同的剧情/);
    assert.match(director.prompt, /登场角色：角色A、角色B/);
    assert.match(director.prompt, /Module5\(己方阵营\/日常事务\/主动谋划\)/);
    assert.match(director.prompt, /所属模块：Module 1/);
    assert.match(director.prompt, /备选1\(越界升温\)/);
    assert.match(director.prompt, /情感拉扯\/私密情欲\/多角修罗场/);
    assert.match(director.prompt, /NSFW授权规则（双轨独立判定）/);
    assert.match(director.prompt, /轨道A或轨道B - 涉事角色/);
    assert.match(director.prompt, /敌对\/设局\/利益博弈/);
    assert.match(director.prompt, /严禁因为当前主线[^\n]*压制情感、社交、日常或第三方支线/);
    assert.match(director.prompt, /用户独处：否/);
    assert.match(director.prompt, /若\{\{user\}\}处于真性独处[^\n]*轨道A[^\n]*跳过[^\n]*独处静默[^\n]*必须跳过描写\{\{user\}\}所在场景/);
    assert.match(director.prompt, /【打破静默】：[^\n]*通过通讯\/上门\/路上偶遇打破用户独处/);
    assert.match(director.prompt, /行动必须在关系网中形成实质性的“因果扰动与事实落点”/);
    assert.match(director.prompt, /严禁停留在无现实影响的孤立心理活动/);
    assert.doesNotMatch(director.prompt, /跳过执行轨道B/);
});

test('story director settings keep the selected custom prompt active', () => {
    const sandbox = createSandbox();
    const settings = sandbox.window.YuzukiMemory.StoryDirectorSettings;
    const custom = {
        id: 'custom-story-director',
        name: 'Custom Director',
        prompt: 'CUSTOM_DIRECTOR_PROMPT',
        builtin: false,
    };

    settings.savePrompts([custom]);
    settings.setActivePromptId(custom.id);

    assert.equal(settings.getActivePromptId(), custom.id);
    assert.equal(settings.getActivePrompt().prompt, custom.prompt);
});

test('story director settings migrate legacy browser data into extension settings once', async () => {
    const custom = {
        id: 'legacy-browser-director',
        name: 'Legacy Browser Director',
        prompt: 'LEGACY_BROWSER_PROMPT',
        builtin: false,
    };
    const promptsKey = 'yzm_memory_global_story_director_prompts';
    const activeKey = 'yzm_memory_global_story_director_prompt_active';
    const migrationKey = 'yzm_memory_global_story_director_extension_migrated_v1';
    const {
        sandbox,
        extensionSettings,
        localStorage,
        getImmediateSaveCalls,
        getDebouncedSaveCalls,
    } = createPersistentStoryDirectorSandbox({
        extension: {
            [promptsKey]: [],
            [activeKey]: '',
        },
        local: {
            [promptsKey]: [custom],
            [activeKey]: custom.id,
        },
    });

    const store = extensionSettings.yuzukiMemory;
    const settings = sandbox.window.YuzukiMemory.StoryDirectorSettings;
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(store[promptsKey].length, 1);
    assert.equal(store[promptsKey][0].id, custom.id);
    assert.equal(store[activeKey], custom.id);
    assert.equal(store[migrationKey], true);
    assert.equal(settings.getActivePromptId(), custom.id);
    assert.equal(localStorage.getItem(promptsKey), null);
    assert.equal(localStorage.getItem(activeKey), null);
    assert.equal(getImmediateSaveCalls(), 1);
    assert.equal(getDebouncedSaveCalls(), 0);
});

test('story director settings do not restore stale browser prompts after migration', () => {
    const stale = {
        id: 'deleted-browser-director',
        name: 'Deleted Browser Director',
        prompt: 'SHOULD_STAY_DELETED',
        builtin: false,
    };
    const promptsKey = 'yzm_memory_global_story_director_prompts';
    const activeKey = 'yzm_memory_global_story_director_prompt_active';
    const migrationKey = 'yzm_memory_global_story_director_extension_migrated_v1';
    const { sandbox, localStorage } = createPersistentStoryDirectorSandbox({
        extension: {
            [promptsKey]: [],
            [activeKey]: '',
            [migrationKey]: true,
        },
        local: {
            [promptsKey]: [stale],
            [activeKey]: stale.id,
        },
    });

    const settings = sandbox.window.YuzukiMemory.StoryDirectorSettings;
    assert.equal(settings.getPrompts().some((prompt) => prompt.id === stale.id), false);
    assert.equal(settings.getActivePromptId(), '');
    assert.equal(localStorage.getItem(promptsKey), null);
    assert.equal(localStorage.getItem(activeKey), null);
});

test('story director migration keeps extension content when browser cache has the same id', async () => {
    const promptsKey = 'yzm_memory_global_story_director_prompts';
    const activeKey = 'yzm_memory_global_story_director_prompt_active';
    const customId = 'shared-story-director-id';
    const { sandbox, extensionSettings, localStorage } = createPersistentStoryDirectorSandbox({
        extension: {
            [promptsKey]: [{
                id: customId,
                name: 'Extension Director',
                prompt: 'EXTENSION_IS_AUTHORITATIVE',
                builtin: false,
            }],
            [activeKey]: '',
        },
        local: {
            [promptsKey]: [{
                id: customId,
                name: 'Stale Browser Director',
                prompt: 'STALE_BROWSER_VALUE',
                builtin: false,
            }],
            [activeKey]: customId,
        },
    });

    await sandbox.window.YuzukiMemory.StoryDirectorSettings.whenReady();
    const store = extensionSettings.yuzukiMemory;
    assert.equal(store[promptsKey][0].name, 'Extension Director');
    assert.equal(store[promptsKey][0].prompt, 'EXTENSION_IS_AUTHORITATIVE');
    assert.equal(store[activeKey], '');
    assert.equal(localStorage.getItem(promptsKey), null);
    assert.equal(localStorage.getItem(activeKey), null);
});

test('new story director saves stay out of browser storage', async () => {
    const promptsKey = 'yzm_memory_global_story_director_prompts';
    const activeKey = 'yzm_memory_global_story_director_prompt_active';
    const migrationKey = 'yzm_memory_global_story_director_extension_migrated_v1';
    const { sandbox, extensionSettings, localStorage } = createPersistentStoryDirectorSandbox({
        extension: { [migrationKey]: true },
    });
    const settings = sandbox.window.YuzukiMemory.StoryDirectorSettings;
    const custom = {
        id: 'extension-only-director',
        name: 'Extension Only Director',
        prompt: 'EXTENSION_ONLY_PROMPT',
        builtin: false,
    };

    settings.savePrompts([custom]);
    settings.setActivePromptId(custom.id);
    await settings.flushPersistence();

    const store = extensionSettings.yuzukiMemory;
    assert.equal(store[promptsKey][0].id, custom.id);
    assert.equal(store[activeKey], custom.id);
    assert.equal(localStorage.getItem(promptsKey), null);
    assert.equal(localStorage.getItem(activeKey), null);
});

test('changing or saving a story director prompt does not automatically run the agent', () => {
    const selectionHandler = getFunctionSource(
        memoryWindowSource,
        'applyStoryDirectorPromptSelection',
        'startNewStoryDirectorPrompt',
    );
    const saveHandler = getFunctionSource(
        memoryWindowSource,
        'saveActiveStoryDirectorPrompt',
        'deleteActiveStoryDirectorPrompt',
    );

    assert.doesNotMatch(selectionHandler, /scheduleDirector/);
    assert.doesNotMatch(saveHandler, /scheduleDirector/);
    assert.match(selectionHandler, /cancelActiveRun/);
    assert.match(saveHandler, /cancelActiveRun/);
});

test('story director switch is stored in the current chat state instead of global plugin settings', () => {
    const readHandler = getFunctionSource(
        memoryWindowSource,
        'getStoryDirectorEnabled',
        'updateStoryDirectorEnabled',
    );
    const updateHandler = getFunctionSource(
        memoryWindowSource,
        'updateStoryDirectorEnabled',
        'saveFillModeSetting',
    );
    const configPanel = getFunctionSource(
        memoryWindowSource,
        'createPluginConfigPanel',
        'createFloatingIconStylePicker',
    );

    assert.match(readHandler, /StoryDirectorRuntime\?\.isStoryDirectorEnabled/);
    assert.doesNotMatch(readHandler, /getState\(\)\.storyDirector/);
    assert.ok(updateHandler.includes('state.storyDirector = {'));
    assert.ok(updateHandler.includes('enabledUpdatedAt: Date.now()'));
    assert.match(updateHandler, /loadState\?\.\(createDefaultState\(\), sessionId\)/);
    assert.match(updateHandler, /saveOrigin: 'manual'/);
    assert.doesNotMatch(updateHandler, /GlobalSettings|updatePluginSetting/);
    assert.ok(configPanel.includes('getStoryDirectorEnabled()'));
    assert.match(configPanel, /storyDirectorEnabled/);
    assert.ok(!configPanel.includes('settings.enableStoryDirector'));
});

test('story director config switch reads and updates the runtime storage state instead of stale UI memory', () => {
    const latestState = {
        records: {
            character_profile: [{ id: 'hero', values: { 角色名: '柚月' } }],
        },
        storyDirector: {
            enabled: true,
            enabledUpdatedAt: 100,
            ledger: '保留导演账本',
            pendingCard: '<下轮导演卡>保留卡片</下轮导演卡>',
            source: { signature: 'assistant-1' },
            status: 'ready',
            lastError: '',
        },
    };
    let savedState = null;
    let savedOptions = null;
    let cancelled = false;
    let queriedSessionId = null;
    const storage = {
        getCurrentSessionId: () => null,
        isSessionSwitching: () => false,
        loadState: () => structuredClone(latestState),
        saveState: (state, _fallback, _sessionId, options) => {
            savedState = structuredClone(state);
            savedOptions = structuredClone(options);
            return true;
        },
    };
    const sandbox = {
        result: null,
        YuzukiMemory: {
            StoryDirectorRuntime: {
                isStoryDirectorEnabled: (sessionId) => {
                    queriedSessionId = sessionId;
                    return sessionId === 'chat:test';
                },
                disableAutomaticPlanning: () => { cancelled = true; },
            },
        },
        getStorage: () => storage,
        createDefaultState: () => ({}),
        prepareLoadedState: (state) => state,
        loadedSessionId: 'chat:test',
        memoryState: { storyDirector: { enabled: false } },
        sessionStateReady: false,
        Date,
        String,
        CustomEvent: class CustomEvent {
            constructor(type, options) {
                this.type = type;
                this.detail = options?.detail;
            }
        },
        window: { dispatchEvent() {} },
    };
    vm.createContext(sandbox);
    vm.runInContext([
        getFunctionSource(memoryWindowSource, 'getStoryDirectorEnabled', 'updateStoryDirectorEnabled'),
        getFunctionSource(memoryWindowSource, 'updateStoryDirectorEnabled', 'saveFillModeSetting'),
        'result = { displayed: getStoryDirectorEnabled(), saved: updateStoryDirectorEnabled(false) };',
    ].join('\n'), sandbox);

    assert.equal(sandbox.result.displayed, true);
    assert.equal(queriedSessionId, 'chat:test');
    assert.equal(sandbox.result.saved, true);
    assert.equal(cancelled, true);
    assert.equal(savedState.storyDirector.enabled, false);
    assert.equal(savedState.storyDirector.ledger, '保留导演账本');
    assert.equal(savedState.storyDirector.pendingCard, '<下轮导演卡>保留卡片</下轮导演卡>');
    assert.equal(savedState.records.character_profile[0].values.角色名, '柚月');
    assert.equal(savedOptions.immediate, true);
    assert.equal(savedOptions.saveOrigin, 'manual');
});

test('opening plugin settings rerenders the current session switches', () => {
    const interactionHandler = getFunctionSource(
        memoryWindowSource,
        'bindPanelInteractions',
        'ensureRoot',
    );
    const configButtonStart = interactionHandler.indexOf('const configButton =');
    const traceButtonStart = interactionHandler.indexOf('const traceButton =', configButtonStart);
    const configButtonHandler = interactionHandler.slice(configButtonStart, traceButtonStart);

    assert.ok(configButtonStart >= 0 && traceButtonStart > configButtonStart);
    assert.match(configButtonHandler, /activeWorkspaceView = 'config'/);
    assert.match(configButtonHandler, /renderConfigWorkspace\(root\)/);
    assert.ok(
        configButtonHandler.indexOf('renderConfigWorkspace(root)')
            < configButtonHandler.indexOf('updateWorkspaceMode(root)'),
    );
});

test('director card can replan through the shared runner and refresh in place', () => {
    const openHandler = getFunctionSource(
        memoryWindowSource,
        'openStoryDirectorCard',
        'bindShellOpenInteractionGuard',
    );

    assert.match(openHandler, /yzm-story-director-card-replan/);
    assert.match(openHandler, /runManualStoryDirector\(replanButton, activePage\)/);
    assert.match(openHandler, /getDirectorCardPages/);
    assert.match(openHandler, /body\.classList\.toggle\('yzm-story-director-card-empty'/);
    assert.match(openHandler, /body\.scrollTop = 0/);
    assert.match(openHandler, /yzm-story-director-card-edit/);
    assert.match(openHandler, /yzm-story-director-card-editor/);
    assert.match(openHandler, /updateCurrentDirectorCard\?\.\(editor\.value, activePage\)/);
    assert.match(openHandler, /导演卡已更新/);
});

test('manual story director action remains clickable and stops the active run on a second click', () => {
    const buttonStateHandler = getFunctionSource(
        memoryWindowSource,
        'updateStoryDirectorActionButton',
        'updateStoryDirectorActionButtons',
    );
    const manualRunner = getFunctionSource(
        memoryWindowSource,
        'runManualStoryDirector',
        'openStoryDirectorErrorDialog',
    );

    assert.match(buttonStateHandler, /yzm-story-director-stoppable/);
    assert.match(buttonStateHandler, /fa-solid fa-stop/);
    assert.match(buttonStateHandler, /停止当前剧情规划/);
    assert.match(manualRunner, /runtime\.isRunning\?\.\(\) === true/);
    assert.match(manualRunner, /runtime\.cancelActiveRun\?\.\('manual story director stop'\)/);
    assert.match(manualRunner, /if \(result\?\.aborted\) return result/);
    assert.doesNotMatch(manualRunner, /button\.disabled = true/);
    assert.match(memoryCssSource, /\.yzm-top-story-director\.yzm-story-director-stoppable[\s\S]*?cursor: pointer/);
    assert.match(memoryCssSource, /\.yzm-story-director-card-replan\.yzm-story-director-stoppable[\s\S]*?cursor: pointer/);
});

test('retry actions close failure dialogs before restarting background work', () => {
    const directorDialog = getFunctionSource(
        memoryWindowSource,
        'openStoryDirectorErrorDialog',
        'createSidebarTableItem',
    );
    const taskResultDialog = getFunctionSource(
        memoryWindowSource,
        'openTaskResultConfirmDialog',
        'openCharacterGrowthTaskDialog',
    );
    const mountStart = memoryWindowSource.indexOf('function mount(');
    const mountEnd = memoryWindowSource.indexOf('YuzukiMemory.MemoryWindow', mountStart + 1);
    assert.notEqual(mountStart, -1, 'mount should exist');
    assert.notEqual(mountEnd, -1, 'MemoryWindow export should follow mount');
    const mountHandler = memoryWindowSource.slice(mountStart, mountEnd);
    const manualTaskRunner = getFunctionSource(
        memoryWindowSource,
        'runSingleTaskBatch',
        'runTaskBatchWithRetry',
    );
    const manualRetryRunner = getFunctionSource(
        memoryWindowSource,
        'runTaskBatchWithRetry',
        'runTaskFromPanel',
    );

    assert.match(directorDialog, /retry\.onclick = \(\) => \{\s*closeDialog\(\);\s*void runManualStoryDirector\(retry\);/);
    assert.match(taskResultDialog, /options\.retryLabel/);
    assert.match(taskResultDialog, /closeWith\(\{ action: 'retry', retry: true \}\)/);
    assert.match(mountHandler, /retryLabel: '重试'/);
    assert.match(mountHandler, /retryPendingAutoTask\?\.\(payload\.sessionId\)/);
    assert.match(mountHandler, /retryLabel: needsClosureConfirmation \? '重试' : ''/);
    assert.match(manualTaskRunner, /retryLabel: needsClosureConfirmation \? '重试' : ''/);
    assert.match(manualTaskRunner, /retryRequested: true/);
    assert.match(manualRetryRunner, /if \(result\?\.retryRequested\) \{[\s\S]*?attempt -= 1;[\s\S]*?continue;/);
});

test('content whitelist mismatch uses warning-only task UI without retry dialogs', () => {
    const batchRunner = getFunctionSource(
        memoryWindowSource,
        'runTaskBatchWithRetry',
        'runTaskFromPanel',
    );
    const panelRunner = getFunctionSource(
        memoryWindowSource,
        'runTaskFromPanel',
        'openTracePointerDialog',
    );
    const mountStart = memoryWindowSource.indexOf('function mount(');
    const mountEnd = memoryWindowSource.indexOf('YuzukiMemory.MemoryWindow', mountStart + 1);
    const mountHandler = memoryWindowSource.slice(mountStart, mountEnd);

    assert.ok(
        batchRunner.indexOf('if (result?.retryable === false) return result;')
            < batchRunner.indexOf("waitForTaskBuffer('连接不稳定，等待后重试', 5)"),
        'non-retryable warnings must return before the retry delay',
    );
    assert.ok(
        panelRunner.indexOf('validateTaskRangeTagFilter?.(options.start, options.end)')
            < panelRunner.indexOf('showTaskToast(`${getTaskActionLabel(action)}已开始'),
        'manual tag preflight must run before the API-start toast',
    );
    assert.match(panelRunner, /if \(result\?\.toastOnly\) \{[\s\S]*?showTaskToast\([^;]+, 'warning'\);[\s\S]*?return;[\s\S]*?window\.alert\(`第/);

    const autoFailureStart = mountHandler.indexOf('onAutoTaskFailure(payload = {})');
    const autoFailureHandler = mountHandler.slice(autoFailureStart);
    assert.ok(autoFailureStart >= 0, 'automatic task failure callback should exist');
    assert.ok(
        autoFailureHandler.indexOf('if (payload.toastOnly)')
            < autoFailureHandler.indexOf('openTaskResultConfirmDialog(root'),
        'warning-only automatic failures must return before opening the retry dialog',
    );
    assert.match(autoFailureHandler, /if \(payload\.toastOnly\) \{[\s\S]*?showTaskToast\([^;]+, 'warning'\);[\s\S]*?return true;/);
});

test('story director progress indicator follows the live runtime lifecycle', () => {
    const ensureIndicator = getFunctionSource(
        memoryWindowSource,
        'ensureStoryDirectorProgressIndicator',
        'updateStoryDirectorProgressIndicator',
    );
    const bindIndicator = getFunctionSource(
        memoryWindowSource,
        'bindStoryDirectorProgressListener',
        'bindChatContextRefresh',
    );

    assert.match(ensureIndicator, /yzm-story-director-progress/);
    assert.match(ensureIndicator, /正在剧情规划/);
    assert.match(ensureIndicator, /visualViewport/);
    assert.match(ensureIndicator, /offsetTop/);
    assert.match(ensureIndicator, /viewportHeight \/ 2/);
    assert.match(ensureIndicator, /yzm-story-director-progress-center-y/);
    assert.match(bindIndicator, /yzmStoryDirectorProgressHandler/);
    assert.match(bindIndicator, /yzmStoryDirectorProgressViewportController/);
    assert.match(bindIndicator, /visualViewport\?\.addEventListener\?\.\('resize'/);
    assert.match(bindIndicator, /visualViewport\?\.addEventListener\?\.\('scroll'/);
    assert.match(bindIndicator, /event\?\.detail\?\.running === true/);
    assert.match(bindIndicator, /updateStoryDirectorProgressIndicator\(\)/);
});

test('prompt scheme export strips historian while legacy imports preserve it for migration', () => {
    const sandbox = createSandbox();
    const io = sandbox.window.YuzukiMemory.PromptSchemeIO;
    const legacyScheme = {
        id: 'legacy-scheme',
        name: '旧方案',
        prompts: {
            historian: 'LEGACY_HISTORIAN',
            storyDirector: 'SHOULD_NOT_EXPORT',
            traceRealtime: 'TRACE',
            summary: 'SUMMARY',
            table: 'LEGACY_TABLE_ALIAS',
            futurePrompt: 'FUTURE_PROMPT',
        },
        modes: { trace: 'realtime' },
    };

    const exported = io.createExport(legacyScheme, 'single');
    assert.equal(exported.version, 2);
    assert.equal(Object.hasOwn(exported.scheme.prompts, 'historian'), false);
    assert.equal(Object.hasOwn(exported.scheme.prompts, 'storyDirector'), false);
    assert.equal(exported.scheme.prompts.traceRealtime, 'TRACE');
    assert.equal(exported.scheme.prompts.table, 'LEGACY_TABLE_ALIAS');
    assert.equal(exported.scheme.prompts.futurePrompt, 'FUTURE_PROMPT');

    const imported = io.parseText(JSON.stringify({
        format: io.FORMAT,
        version: 1,
        kind: 'single',
        scheme: legacyScheme,
    }));
    assert.equal(imported.schemes[0].prompts.historian, 'LEGACY_HISTORIAN');
    assert.equal(imported.schemes[0].prompts.table, 'LEGACY_TABLE_ALIAS');
});

(function () {
    'use strict';

    const YuzukiMemory = window.YuzukiMemory = window.YuzukiMemory || {};
    const ROOT_ID = 'yzm-memory-root';
    const GLOBAL_MODAL_ROOT_ID = 'yzm-memory-global-modal-root';
    const FLOATING_ROOT_ID = 'yzm-memory-floating-root';
    const FLOATING_BUTTON_ID = 'yzm-memory-floating-button';
    const STORY_DIRECTOR_PROGRESS_ID = 'yzm-story-director-progress';
    const STORY_DIRECTOR_RUN_STATE_EVENT = 'yzm-story-director-run-state';
    const VECTOR_LIBRARY_CHANGED_EVENT = 'yzm-vector-library-changed';
    const FLOATING_LONG_PRESS_MS = 650;
    const FLOATING_DOUBLE_TAP_MS = 260;
    const TEXT_CONTROL_SELECTOR = [
        'textarea',
        'input:not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="color"]):not([type="submit"]):not([type="reset"])',
    ].join(',');
    const DISPLAY_NAME = '柚月の记忆';
    const THEME_STORAGE_KEY = 'yzm_memory_theme';
    const LAYOUT_STORAGE_KEY = 'yzm_memory_layout_widths';
    const DESKTOP_SHELL_VIEWPORT_GAP = 8;
    const DESKTOP_SHELL_MIN_WIDTH = 560;
    const DESKTOP_SHELL_MIN_HEIGHT = 360;
    const FLOATING_POSITION_STORAGE_KEY = 'yzm_memory_global_floating_icon_position';
    const FLOATING_ICON_DEFAULT_STYLE = 'xftb1';
    const FLOATING_ICON_STYLES = Object.freeze([
        { id: 'xftb1', label: '样式 1', file: 'ui/xftb1.png' },
        { id: 'xftb2', label: '样式 2', file: 'ui/xftb2.png' },
        { id: 'xftb3', label: '样式 3', file: 'ui/xftb3.png' },
        { id: 'xftb4', label: '样式 4', file: 'ui/xftb4.png' },
        { id: 'xftb5', label: '样式 5', file: 'ui/xftb5.png' },
        { id: 'xftb6', label: '样式 6', file: 'ui/xftb6.png' },
        { id: 'xftb7', label: '样式 7', file: 'ui/xftb7.png' },
        { id: 'xftb8', label: '样式 8', file: 'ui/xftb8.png' },
        { id: 'xftb9', label: '样式 9', file: 'ui/xftb9.png' },
    ]);
    const FLOATING_ICON_STYLE_MAP = new Map(FLOATING_ICON_STYLES.map((item) => [item.id, item]));
    const TAG_PRESETS_STORAGE_KEY = 'yzm_memory_global_tag_presets';
    const TAG_ACTIVE_PRESET_STORAGE_KEY = 'yzm_memory_global_tag_active_preset';
    const LLM_API_PRESETS_STORAGE_KEY = 'yzm_memory_global_llm_api_presets';
    const LLM_API_MODE_STORAGE_KEY = 'yzm_memory_global_llm_api_mode';
    const LLM_API_ACTIVE_PRESET_STORAGE_KEY = 'yzm_memory_global_llm_api_active_preset';
    const LLM_API_TASK_ROUTES_STORAGE_KEY = 'yzm_memory_global_llm_api_task_routes';
    const UPDATE_NOTICE_VERSION_STORAGE_KEY = 'yzm_memory_seen_update_version';
    const PROMPT_SCHEMES_STORAGE_KEY = 'yzm_memory_global_prompt_schemes';
    const PROMPT_SCHEME_GLOBAL_ACTIVE_STORAGE_KEY = 'yzm_memory_global_prompt_scheme_active';
    const PROMPT_SCHEME_CHARACTER_BINDINGS_STORAGE_KEY = 'yzm_memory_global_prompt_scheme_character_bindings';
    const HISTORIAN_PROMPTS_STORAGE_KEY = 'yzm_memory_global_historian_prompts';
    const HISTORIAN_PROMPT_ACTIVE_STORAGE_KEY = 'yzm_memory_global_historian_prompt_active';
    const CHARACTER_STATUS_PROMPTS_STORAGE_KEY = 'yzm_memory_global_character_status_prompts';
    const GLOBAL_CUSTOM_TABLES_STORAGE_KEY = 'yzm_memory_global_custom_tables';
    const GLOBAL_DELETED_CUSTOM_TABLE_IDS_STORAGE_KEY = 'yzm_memory_global_deleted_custom_table_ids';
    const PLUGIN_SETTINGS_STORAGE_KEY = 'yzm_memory_global_plugin_settings';
    const AUTO_SUMMARY_SETTINGS_STORAGE_KEY = 'yzm_memory_global_auto_summary_settings';
    const LAYOUT_DEFAULTS = {
        desktop: {
            sidebar: { value: 180, min: 64, max: 300 },
            primary: { value: 168, min: 64, max: 300 },
        },
        mobile: {
            sidebar: { value: 118, min: 58, max: 176 },
            primary: { value: 96, min: 58, max: 210 },
        },
    };
    const LAYOUT_ICON_MODE_AT = {
        desktop: {
            sidebar: 92,
            primary: 104,
        },
        mobile: {
            sidebar: 76,
            primary: 92,
        },
    };
    const LAYOUT_PRIMARY_COMPACT_AT = {
        desktop: 160,
        mobile: 150,
    };
    const LAYOUT_PRIMARY_TIGHT_AT = {
        desktop: 132,
        mobile: 120,
    };
    const TABLE_ICONS = [
        { id: 'summary', label: '总结', className: 'fa-solid fa-house' },
        { id: 'person', label: '人物档案', className: 'fa-solid fa-user' },
        { id: 'item', label: '物品', className: 'fa-solid fa-box-open' },
        { id: 'world', label: '世界设定', className: 'fa-solid fa-earth-asia' },
        { id: 'promise', label: '约定', className: 'fa-solid fa-handshake' },
        { id: 'status', label: '状态栏', className: 'fa-solid fa-heart-pulse' },
        { id: 'location', label: '地点', className: 'fa-solid fa-location-dot' },
        { id: 'timeline', label: '剧情节点', className: 'fa-solid fa-timeline' },
        { id: 'relationship', label: '关系', className: 'fa-solid fa-people-arrows' },
        { id: 'note', label: '备注', className: 'fa-solid fa-note-sticky' },
        { id: 'memory_book', label: '记忆书本', className: 'fa-solid fa-book-open' },
        { id: 'chart_bar', label: '图表', className: 'fa-regular fa-chart-bar' },
    ];
    const CHARACTER_MAIN_FIELDS = ['年龄', '性别', '身份', '性格', '当前位置', '周围角色', '生理'];
    const CHARACTER_MAIN_FIELD_LIMIT = 7;
    const CHARACTER_FIELD_ICONS = {
        角色名: 'fa-solid fa-user',
        年龄: 'fa-solid fa-calendar-days',
        性别: 'fa-solid fa-venus-mars',
        身份: 'fa-solid fa-id-card',
        性格: 'fa-solid fa-face-smile',
        当前位置: 'fa-solid fa-location-dot',
        周围角色: 'fa-solid fa-people-group',
        生理: 'fa-solid fa-heart-pulse',
        人际关系: 'fa-solid fa-people-arrows',
        着装: 'fa-solid fa-shirt',
        待办事项: 'fa-solid fa-square-check',
        约定: 'fa-solid fa-calendar-check',
    };
    const CHARACTER_PANEL_STYLES = ['yzm-panel-blue', 'yzm-panel-green', 'yzm-panel-gold', 'yzm-panel-purple'];
    const CHARACTER_STATUS_OVERVIEW_FIELDS = ['好感度', '疲劳值'];
    const CHARACTER_STATUS_ATTRIBUTE_FIELDS = ['力量', '敏捷', '智力', '魅力', '幸运'];
    const CHARACTER_STATUS_FIELD_ICONS = {
        住址: 'fa-solid fa-location-dot',
        好感度: 'fa-solid fa-heart',
        疲劳值: 'fa-solid fa-bolt',
        力量: 'fa-solid fa-dumbbell',
        敏捷: 'fa-solid fa-person-running',
        智力: 'fa-solid fa-book-open',
        魅力: 'fa-solid fa-star',
        幸运: 'fa-solid fa-clover',
        奇遇: 'fa-solid fa-compass',
        剧情规划: 'fa-solid fa-route',
    };
    const ITEM_FIELD_ICONS = {
        物品名称: 'fa-solid fa-tag',
        物品描述: 'fa-regular fa-rectangle-list',
        物品位置: 'fa-solid fa-location-dot',
        当前位置: 'fa-solid fa-location-dot',
        持有者: 'fa-regular fa-user',
        状态: 'fa-solid fa-shield-check',
        备注: 'fa-regular fa-note-sticky',
    };
    const WORLD_FIELD_ICONS = {
        设定名: 'fa-solid fa-globe',
        类型: 'fa-solid fa-bookmark',
        详细说明: 'fa-regular fa-rectangle-list',
        影响范围: 'fa-solid fa-route',
    };
    const SUMMARY_FIELD_ICONS = {
        总结标题: 'fa-solid fa-book-open',
        总结内容: 'fa-regular fa-file-lines',
        未解决问题: 'fa-regular fa-circle-question',
        备注: 'fa-regular fa-note-sticky',
    };
    const CONFIG_SECTIONS = [
        { id: 'plugin', label: '插件配置', icon: 'fa-solid fa-gear' },
        { id: 'init', label: '基础设置', icon: 'fa-solid fa-pen' },
        { id: 'autoSummary', label: '总结设置', icon: 'fa-solid fa-window-restore' },
        { id: 'logViewer', label: '日志查看器', icon: 'fa-regular fa-file-lines' },
    ];
    const API_SECTIONS = [
        { id: 'llm', label: 'LLM', icon: 'fa-solid fa-comments' },
        { id: 'embedding', label: '向量化', icon: 'fa-solid fa-diagram-project' },
        { id: 'rerank', label: 'Rerank', icon: 'fa-solid fa-arrow-down-wide-short' },
        { id: 'requestProbe', label: 'API 请求查看器', icon: 'fa-solid fa-list-check' },
    ];
    const TRACE_SECTIONS = [
        { id: 'manual', label: '手动追溯', icon: 'fa-solid fa-clock-rotate-left' },
        { id: 'optimize', label: '追溯优化', icon: 'fa-solid fa-wand-magic-sparkles' },
    ];
    const SUMMARY_TOOL_SECTIONS = [
        { id: 'manual', label: '手动总结', icon: 'fa-solid fa-book-open' },
        { id: 'optimize', label: '总结优化', icon: 'fa-solid fa-wand-magic-sparkles' },
    ];
    const PROMPT_SCHEME_SECTIONS = [
        { id: 'info', label: '方案信息', icon: 'fa-regular fa-clipboard' },
        { id: 'historian', label: '史官破限', icon: 'fa-solid fa-scroll' },
        { id: 'trace', label: '填表提示词', icon: 'fa-solid fa-pen' },
        { id: 'characterStatus', label: '角色状态提示词', icon: 'fa-solid fa-heart-pulse' },
        { id: 'storyDirector', label: '剧情导演 Agent', icon: 'fa-solid fa-clapperboard' },
        { id: 'summary', label: '总结提示词', icon: 'fa-solid fa-window-restore' },
        { id: 'timedPrompt', label: '定时注入提示词', icon: 'fa-regular fa-clock' },
    ];
    const PROMPT_SCHEME_PROMPT_IDS = ['traceRealtime', 'traceBatch', 'trace', 'traceOptimize', 'summary', 'summaryOptimize'];
    const PROMPT_SCHEME_MODE_OPTIONS = {
        trace: [
            { id: 'realtime', label: '实时填表' },
            { id: 'batch', label: '批量填表' },
        ],
    };
    const VECTOR_SEGMENT_PAGE_SIZE = 10;
    const PRIMARY_LIST_BATCH_SIZE = 32;
    const PROGRESSIVE_PRIMARY_TABLE_IDS = new Set(['character_profile', 'character_status']);
    const CHARACTER_VECTOR_SYNC_DELAY = 1200;
    const DEFAULT_VECTOR_SEARCH_SETTINGS = {
        threshold: 0.3,
        recallLimit: 6,
        summaryRecallLimit: 6,
        contextDepth: 2,
    };
    const DEFAULT_PLUGIN_SETTINGS = {
        injectMemoryTable: true,
        injectVectorMemory: false,
        // Legacy global value is retained only to migrate existing chat states.
        enableStoryDirector: false,
        smartCalculationLinkage: false,
        hideFloorsEnabled: false,
        hiddenFloorCount: 50,
        keepFirstFloorVisible: false,
        includeCharacterGreetingInTasks: false,
        mobileWorldInfoSelect2Compat: false,
        enableFloatingIcon: false,
        floatingIconStyle: FLOATING_ICON_DEFAULT_STYLE,
        enableFilling: true,
        fillMode: 'realtime',
        traceBatchEnabled: true,
        autoTraceBatchSize: 40,
        traceBatchSize: 40,
        traceBatchDelay: 2,
        summaryBatchEnabled: true,
        summaryBatchSize: 40,
        traceRunMode: 'confirm',
        summaryRunMode: 'confirm',
    };
    const DEFAULT_AUTO_SUMMARY_SETTINGS = {
        summaryEnabled: true,
        summaryEvery: 20,
        historyEnabled: true,
        historyEvery: 100,
        summaryDelay: 2,
        historyDelay: 3,
        directTrigger: true,
        autoSave: true,
        autoVectorizeAfterHistory: false,
        autoSyncSummaryWorldbook: false,
        hideSummaryFloors: false,
    };
    const FIXED_TABLE_ID = 'memory_summary';
    const MANAGED_VECTOR_TABLES = {
        character_profile: { queue: 'character', kind: 'character_profile', syncFlag: 'characterVectorSynced', label: '角色档案' },
        item_tracking: { queue: 'itemTracking', kind: 'item_tracking', syncFlag: 'itemTrackingVectorSynced', label: '物品追踪' },
        world_setting: { queue: 'worldSetting', kind: 'world_setting', syncFlag: 'worldSettingVectorSynced', label: '世界设定' },
    };
    const DEFAULT_STATE_REVISION = 16;
    const DEFAULT_TABLES = [
        {
            id: 'plot_summary',
            name: '剧情摘要',
            icon: 'timeline',
            columns: ['#主线', '#支线'],
        },
        {
            id: 'character_profile',
            name: '角色档案',
            icon: 'person',
            columns: ['角色名', '年龄', '性别', '身份', '性格', '当前位置', '周围角色', '生理', '人际关系', '着装', '#待办事项', '约定'],
        },
        {
            id: 'character_status',
            name: '角色状态',
            icon: 'status',
            columns: ['角色名', '住址', '好感度', '疲劳值', '力量', '敏捷', '智力', '魅力', '幸运', '#奇遇'],
            characterStatusBreaks: [2, 4, 9],
        },
        {
            id: 'item_tracking',
            name: '物品追踪',
            icon: 'item',
            columns: ['物品名称', '物品描述', '物品位置', '持有者', '状态', '备注'],
        },
        {
            id: 'world_setting',
            name: '世界设定',
            icon: 'world',
            columns: ['设定名', '类型', '详细说明', '影响范围'],
        },
        {
            id: 'memory_summary',
            name: '记忆总结',
            icon: 'memory_book',
            columns: ['总结标题', '核心角色', '楼层数', '总结内容', '未解决问题', '备注'],
        },
    ];
    const DEFAULT_TABLE_IDS = new Set(DEFAULT_TABLES.map((table) => table.id).filter(Boolean));
    const CUSTOM_TABLE_ICON_IDS = new Set(['chart_bar']);
    let memoryState = null;
    let loadedSessionId = null;
    let sessionStateReady = false;
    let sessionLoadRevision = 0;
    let workspaceRefreshPending = false;
    let chatReloadTimer = null;
    let floatingResizeController = null;
    let floatingResizeTimer = null;
    let floatingVisibilityTimer = null;
    let shellOpenInteractionGuardUntil = 0;
    let chatContextRefreshBound = false;
    let vectorLibraryRefreshBound = false;
    let vectorBookNameSyncTimer = null;
    let vectorBookNameSyncKey = '';
    let vectorBookNameSyncRunning = false;
    let managedVectorSyncTimer = null;
    let managedVectorSyncRunning = false;
    const MANAGED_VECTOR_RETRY_DELAYS = [1500, 5000, 15000];
    const managedVectorSyncPending = {
        character: null,
        itemTracking: null,
        worldSetting: null,
    };
    const managedVectorRetryAttempts = {
        character: 0,
        itemTracking: 0,
        worldSetting: 0,
    };
    const managedVectorRetryTimers = {
        character: null,
        itemTracking: null,
        worldSetting: null,
    };
    let taskRunnerBusy = false;
    let taskRunnerStopRequested = false;
    let taskRunnerActiveAction = '';
    let taskRunnerProgressLabel = '';
    let taskRunnerAbortController = null;
    let activeTaskResultDialogCloser = null;
    let activeStoryDirectorCardWindow = null;
    let activeWorkspaceView = 'table';
    let activeConfigSectionId = 'plugin';
    let activeApiSectionId = 'llm';
    let activeTraceSectionId = 'manual';
    let activeSummaryToolSectionId = 'manual';
    let activePromptSchemeSectionId = 'info';
    let activePromptSchemeDraft = null;
    let activeHistorianPromptDraft = null;
    let activeCharacterStatusPromptDraft = null;
    let activeStoryDirectorPromptDraft = null;
    let activeTimedPromptInjectionDraft = null;
    let activePlotSummaryKind = 'main';
    let plotSummaryRepairSessionId = null;
    const plotSummaryExpandedDays = new Set();
    const plotSummaryCollapsedDays = new Set();
    const vectorUiState = {
        segmentPage: 1,
        bookQuery: '',
        segmentQuery: '',
    };
    let vectorSearchTimer = null;
    let primarySearchTimer = null;
    let primaryCharacterAvatarObserver = null;
    const visiblePrimaryCharacterAvatarItems = new Set();
    let requestProbeSearchQuery = '';
    let requestProbeSource = 'request';

    function createDefaultState() {
        const customTables = loadGlobalCustomTables().map((table) => ({
            ...table,
            hidden: true,
        }));
        return {
            defaultRevision: DEFAULT_STATE_REVISION,
            tables: [
                ...DEFAULT_TABLES.map((table) => ({
                    id: table.id,
                    name: table.name,
                    icon: table.icon,
                    columns: [...table.columns],
                    ...(Array.isArray(table.characterStatusBreaks)
                        ? { characterStatusBreaks: [...table.characterStatusBreaks] }
                        : {}),
                    hidden: false,
                })),
                ...customTables,
            ],
            activeTableId: 'character_profile',
            activeRecordIds: {},
            records: {
                memory_summary: [
                    {
                        id: 'summary_main_default',
                        values: {
                            总结标题: '主线总结',
                            核心角色: '',
                            楼层数: '',
                            总结内容: '',
                            未解决问题: '',
                            备注: '',
                        },
                    },
                    {
                        id: 'summary_branch_default',
                        values: {
                            总结标题: '支线总结',
                            核心角色: '',
                            楼层数: '',
                            总结内容: '',
                            未解决问题: '',
                            备注: '',
                        },
                    },
                ],
            },
            promptPresetId: '',
            characterStatusPromptId: '',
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

    function normalizeCustomTableDefinition(rawTable, index = 0, options = {}) {
        const source = rawTable && typeof rawTable === 'object' ? rawTable : {};
        const id = String(source.id || `custom_${Date.now()}_${index}`).trim();
        if (!id || DEFAULT_TABLE_IDS.has(id)) return null;
        const columns = uniqueNormalizedColumns(Array.isArray(source.columns) ? source.columns : ['名称', '内容']);
        return {
            id,
            name: String(source.name || `自定义表${index + 1}`).trim() || `自定义表${index + 1}`,
            icon: TABLE_ICONS.some((icon) => icon.id === source.icon) ? String(source.icon) : getDefaultCustomTableIconId(),
            columns: columns.length ? columns : ['名称', '内容'],
            hidden: options.hidden === true,
        };
    }

    function normalizeCustomTables(rawTables = [], options = {}) {
        const seen = new Set();
        return (Array.isArray(rawTables) ? rawTables : [])
            .map((table, index) => normalizeCustomTableDefinition(table, index, options))
            .filter((table) => {
                if (!table || seen.has(table.id)) return false;
                seen.add(table.id);
                return true;
            });
    }

    function loadGlobalCustomTables() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(GLOBAL_CUSTOM_TABLES_STORAGE_KEY, [])
                ?? JSON.parse(localStorage.getItem(GLOBAL_CUSTOM_TABLES_STORAGE_KEY) || '[]');
            const deletedIds = loadDeletedCustomTableIds();
            return normalizeCustomTables(raw).filter((table) => !deletedIds.has(table.id));
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load global custom tables.', error);
            return [];
        }
    }

    function loadDeletedCustomTableIds() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(GLOBAL_DELETED_CUSTOM_TABLE_IDS_STORAGE_KEY, [])
                ?? JSON.parse(localStorage.getItem(GLOBAL_DELETED_CUSTOM_TABLE_IDS_STORAGE_KEY) || '[]');
            return new Set((Array.isArray(raw) ? raw : []).map((id) => String(id || '')).filter(Boolean));
        } catch (_error) {
            return new Set();
        }
    }

    function saveDeletedCustomTableIds(ids) {
        const normalized = [...new Set((Array.isArray(ids) ? ids : [...ids]).map((id) => String(id || '')).filter(Boolean))];
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(GLOBAL_DELETED_CUSTOM_TABLE_IDS_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(GLOBAL_DELETED_CUSTOM_TABLE_IDS_STORAGE_KEY, JSON.stringify(normalized));
        }
        return new Set(normalized);
    }

    function unmarkDeletedCustomTable(tableId) {
        const ids = loadDeletedCustomTableIds();
        ids.delete(String(tableId || ''));
        saveDeletedCustomTableIds(ids);
    }

    function markDeletedCustomTable(tableId) {
        const ids = loadDeletedCustomTableIds();
        const id = String(tableId || '');
        if (id) ids.add(id);
        saveDeletedCustomTableIds(ids);
    }

    function saveGlobalCustomTables(tables = []) {
        const normalized = normalizeCustomTables(tables);
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(GLOBAL_CUSTOM_TABLES_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(GLOBAL_CUSTOM_TABLES_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function upsertGlobalCustomTable(table) {
        const normalized = normalizeCustomTableDefinition(table, loadGlobalCustomTables().length);
        if (!normalized) return loadGlobalCustomTables();
        unmarkDeletedCustomTable(normalized.id);
        const next = loadGlobalCustomTables().filter((entry) => entry.id !== normalized.id);
        next.push(normalized);
        return saveGlobalCustomTables(next);
    }

    function removeGlobalCustomTable(tableId) {
        const id = String(tableId || '');
        markDeletedCustomTable(id);
        return saveGlobalCustomTables(loadGlobalCustomTables().filter((table) => table.id !== id));
    }

    function syncGlobalCustomTablesIntoState(state, options = {}) {
        if (!state || !Array.isArray(state.tables)) return false;
        const deletedIds = loadDeletedCustomTableIds();
        const globalTables = loadGlobalCustomTables();
        const globalById = new Map(globalTables.map((table) => [table.id, table]));
        let changed = false;

        state.tables = state.tables.filter((table) => {
            const keep = !table || DEFAULT_TABLE_IDS.has(table.id) || !deletedIds.has(table.id);
            if (!keep) {
                if (state.records && typeof state.records === 'object') delete state.records[table.id];
                if (state.activeRecordIds && typeof state.activeRecordIds === 'object') delete state.activeRecordIds[table.id];
                changed = true;
            }
            return keep;
        }).map((table) => {
            if (!table || DEFAULT_TABLE_IDS.has(table.id)) return table;
            const globalTable = globalById.get(table.id);
            if (!globalTable) return table;
            const nextTable = {
                ...table,
                name: globalTable.name,
                icon: globalTable.icon,
            };
            if (JSON.stringify(nextTable) !== JSON.stringify(table)) changed = true;
            return nextTable;
        });

        const stateIds = new Set(state.tables.map((table) => table.id));
        globalTables.forEach((table) => {
            if (stateIds.has(table.id)) return;
            state.tables.push({
                ...table,
                columns: [...table.columns],
                hidden: options.newTablesHidden !== false,
            });
            changed = true;
        });
        if (!state.tables.some((table) => table.id === state.activeTableId)) {
            state.activeTableId = state.tables.find((table) => !table.hidden)?.id || state.tables[0]?.id || '';
            changed = true;
        }
        return changed;
    }

    function migrateSessionCustomTablesToGlobal(state) {
        if (!state || !Array.isArray(state.tables)) return false;
        const deletedIds = loadDeletedCustomTableIds();
        const sessionCustomTables = state.tables
            .filter((table) => table && !DEFAULT_TABLE_IDS.has(table.id))
            .filter((table) => !deletedIds.has(table.id))
            .map((table, index) => normalizeCustomTableDefinition(table, index))
            .filter(Boolean);
        if (!sessionCustomTables.length) return false;

        const existing = loadGlobalCustomTables();
        const byId = new Map(existing.map((table) => [table.id, table]));
        let changed = false;
        sessionCustomTables.forEach((table) => {
            if (byId.has(table.id)) return;
            byId.set(table.id, table);
            changed = true;
        });
        if (changed) saveGlobalCustomTables([...byId.values()]);
        return changed;
    }

    function getStorage() {
        return YuzukiMemory.Storage;
    }

    function getCurrentFloorScope() {
        return getStorage()?.getCurrentFloorScope?.(loadedSessionId || getStorage()?.getCurrentSessionId?.()) || null;
    }

    function getRecordFloorScope(record, fallback = null) {
        return getStorage()?.getRecordFloorScope?.(record, fallback)
            || record?.floorScope
            || record?.meta?.yzmMemoryTask?.floorScope
            || fallback
            || null;
    }

    function formatScopedFloorText(floor, floorScope) {
        const scopeLabel = getStorage()?.formatFloorScopeLabel?.(floorScope, getCurrentFloorScope()) || '';
        const floorText = String(floor || '').trim();
        return [scopeLabel, floorText].filter(Boolean).join(' · ');
    }

    function getScopedFloorDisplayParts(floor, floorScope) {
        const source = getStorage()?.formatFloorScopeLabel?.(floorScope, getCurrentFloorScope()) || '';
        const floorText = String(floor || '').trim();
        return {
            source,
            floor: floorText,
            full: [source, floorText].filter(Boolean).join(' · '),
        };
    }

    function appendScopedFloorDisplay(container, floor, floorScope) {
        const parts = getScopedFloorDisplayParts(floor, floorScope);
        const source = document.createElement('span');
        source.className = 'yzm-summary-floor-source';
        source.textContent = `楼层数：${parts.source || '本篇'}`;
        const floorNumber = document.createElement('span');
        floorNumber.className = 'yzm-summary-floor-number';
        floorNumber.textContent = `· ${parts.floor || '未填写'}`;
        container.title = `楼层数：${parts.full || '未填写'}`;
        container.append(source, floorNumber);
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

    function getVectorStore() {
        return YuzukiMemory.VectorStore;
    }

    function getWorldbookManager() {
        return YuzukiMemory.WorldbookManager;
    }

    function prepareLoadedState(state) {
        const nextState = state || createDefaultState();
        migrateSessionCustomTablesToGlobal(nextState);
        syncGlobalCustomTablesIntoState(nextState);
        getStorage()?.applyGlobalTableColumnsToState?.(nextState);
        return nextState;
    }

    function repairPlotSummaryHidingForLoadedState(state) {
        const repairSessionId = loadedSessionId || getStorage()?.getCurrentSessionId?.() || '__default__';
        if (plotSummaryRepairSessionId === repairSessionId) return;
        plotSummaryRepairSessionId = repairSessionId;
        const hiddenCount = YuzukiMemory.TaskRunner?.hidePlotSummaryItemsCoveredByExistingSummaries?.(state) || 0;
        if (hiddenCount > 0) saveState({ force: true });
    }

    function getState() {
        if (!memoryState) {
            loadedSessionId = getStorage()?.getCurrentSessionId?.() || null;
            memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
            sessionStateReady = Boolean(loadedSessionId && !getStorage()?.isSessionSwitching?.());
            repairPlotSummaryHidingForLoadedState(memoryState);
        }
        return memoryState;
    }

    function isSessionStateReady() {
        const currentSessionId = getStorage()?.getCurrentSessionId?.() || null;
        return sessionStateReady
            && !getStorage()?.isSessionSwitching?.()
            && Boolean(loadedSessionId)
            && loadedSessionId === currentSessionId;
    }

    function getTables() {
        return getState().tables;
    }

    function isBuiltInTable(tableId) {
        return DEFAULT_TABLES.some((table) => table.id === tableId);
    }

    function isFixedTable(tableId) {
        return tableId === FIXED_TABLE_ID;
    }

    function isSummaryLikeTable(tableId) {
        return tableId === 'memory_summary';
    }

    function getSidebarTables() {
        const tables = getTables();
        const visibleTables = tables.filter((table) => !table.hidden && !isFixedTable(table.id));
        const fixedTable = tables.find((table) => isFixedTable(table.id));
        const hiddenTables = tables.filter((table) => table.hidden && !isFixedTable(table.id));
        return fixedTable ? [...visibleTables, fixedTable, ...hiddenTables] : [...visibleTables, ...hiddenTables];
    }

    function getActiveTable() {
        const state = getState();
        return getTables().find((table) => table.id === state.activeTableId) || getTables()[0];
    }

    function deleteTableById(root, tableId) {
        const state = getState();
        const table = getTables().find((entry) => entry.id === tableId);
        if (!table || isBuiltInTable(tableId) || getTables().length <= 1) return;
        if (!window.confirm(`确定全局删除《${table.name}》吗？其他会话也会移除这张自定义表。`)) return;

        removeGlobalCustomTable(tableId);
        state.tables = getTables().filter((entry) => entry.id !== tableId);
        if (state.records && typeof state.records === 'object') delete state.records[tableId];
        if (state.activeRecordIds && typeof state.activeRecordIds === 'object') delete state.activeRecordIds[tableId];
        if (state.activeTableId === tableId) {
            state.activeTableId = state.tables[0]?.id || '';
            activeWorkspaceView = 'table';
        }
        const saved = saveState({ force: true });
        if (!saved) {
            window.alert('当前会话尚未就绪，删除表格未保存。');
            memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
        }
        closeRecordActionMenu(root);
        setMobileDetailOpen(root, false);
        refreshActiveWorkspace(root);
    }

    function setTableHiddenById(root, tableId, hidden) {
        const state = getState();
        const table = getTables().find((entry) => entry.id === tableId);
        if (!table || isFixedTable(tableId)) return;

        table.hidden = !!hidden;
        if (table.hidden && state.activeTableId === tableId) {
            state.activeTableId = getSidebarTables().find((entry) => !entry.hidden)?.id || FIXED_TABLE_ID;
            activeWorkspaceView = 'table';
        }
        const saved = saveState();
        if (!saved) {
            window.alert('当前会话尚未就绪，表格隐藏状态未保存。');
            memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
        }
        closeRecordActionMenu(root);
        setMobileDetailOpen(root, false);
        refreshActiveWorkspace(root);
    }

    function getPrimaryColumn(table = getActiveTable()) {
        return cleanColumnName(table?.columns?.[0]) || '名称';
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

    function getRecords(tableId = getActiveTable()?.id) {
        const state = getState();
        state.records = state.records && typeof state.records === 'object' ? state.records : {};
        state.records[tableId] = Array.isArray(state.records[tableId]) ? state.records[tableId] : [];
        return state.records[tableId];
    }

    function getVisibleRecords(tableId = getActiveTable()?.id) {
        return getRecords(tableId).filter((record) => !isRecordDisplayedAsVectorized(tableId, record));
    }

    function getPrimaryDisplayRecords(tableId = getActiveTable()?.id) {
        const sourceRecords = getRecords(tableId);
        const records = tableId === FIXED_TABLE_ID && typeof getStorage()?.sortSummaryRecords === 'function'
            ? getStorage().sortSummaryRecords(sourceRecords)
            : sourceRecords;
        if (tableId === FIXED_TABLE_ID && getStorage()?.hasManualSummaryOrder(records)) return records;
        return [
            ...records.filter((record) => !isRecordDisplayedAsVectorized(tableId, record)),
            ...records.filter((record) => isRecordDisplayedAsVectorized(tableId, record)),
        ];
    }

    function getActiveRecordId(tableId = getActiveTable()?.id) {
        const state = getState();
        state.activeRecordIds = state.activeRecordIds && typeof state.activeRecordIds === 'object' ? state.activeRecordIds : {};
        return state.activeRecordIds[tableId] || '';
    }

    function setActiveRecordId(tableId, recordId) {
        const state = getState();
        state.activeRecordIds = state.activeRecordIds && typeof state.activeRecordIds === 'object' ? state.activeRecordIds : {};
        state.activeRecordIds[tableId] = recordId;
        saveState();
    }

    function getVectorSearchSettings() {
        const state = getState();
        state.settings = state.settings && typeof state.settings === 'object' ? state.settings : {};
        state.settings.vectorSearch = state.settings.vectorSearch && typeof state.settings.vectorSearch === 'object' ? state.settings.vectorSearch : {};
        const settings = state.settings.vectorSearch;
        const recallLimit = Math.round(normalizeNumberSetting(settings.recallLimit, 1, 999, DEFAULT_VECTOR_SEARCH_SETTINGS.recallLimit, 0));
        const normalized = {
            threshold: normalizeNumberSetting(settings.threshold, 0, 1, DEFAULT_VECTOR_SEARCH_SETTINGS.threshold, 2),
            recallLimit,
            summaryRecallLimit: Math.round(normalizeNumberSetting(settings.summaryRecallLimit, 1, 999, recallLimit, 0)),
            contextDepth: Math.round(normalizeNumberSetting(settings.contextDepth, 0, 99, DEFAULT_VECTOR_SEARCH_SETTINGS.contextDepth, 0)),
        };
        state.settings.vectorSearch = normalized;
        return normalized;
    }

    function getManagedVectorTableConfig(tableId) {
        return MANAGED_VECTOR_TABLES[String(tableId || '')] || null;
    }

    function getAutoVectorizeTableSettings() {
        const state = getState();
        state.settings = state.settings && typeof state.settings === 'object' ? state.settings : {};
        state.settings.autoVectorizeTables = state.settings.autoVectorizeTables && typeof state.settings.autoVectorizeTables === 'object'
            ? state.settings.autoVectorizeTables
            : {};
        return state.settings.autoVectorizeTables;
    }

    function isTableAutoVectorizeEnabled(tableId) {
        return getManagedVectorTableConfig(tableId)
            ? getAutoVectorizeTableSettings()[tableId] === true
            : false;
    }

    function setTableAutoVectorizeEnabled(tableId, enabled) {
        if (!getManagedVectorTableConfig(tableId)) return false;
        getAutoVectorizeTableSettings()[tableId] = enabled === true;
        return enabled === true;
    }

    function isAutoVectorResident(record) {
        return record?.autoVectorResident === true;
    }

    function isRecordIncludedInManagedVector(tableId, record) {
        const config = getManagedVectorTableConfig(tableId);
        if (!config || !record) return false;
        if (isTableAutoVectorizeEnabled(tableId)) return !isAutoVectorResident(record);
        return record?.[config.syncFlag] === true;
    }

    function isRecordDisplayedAsVectorized(tableId, record) {
        if (!record) return false;
        if (getManagedVectorTableConfig(tableId) && isTableAutoVectorizeEnabled(tableId)) {
            return !isAutoVectorResident(record);
        }
        return record.hidden === true;
    }

    function updateVectorSearchSettings(nextSettings) {
        const state = getState();
        state.settings = state.settings && typeof state.settings === 'object' ? state.settings : {};
        const current = getVectorSearchSettings();
        state.settings.vectorSearch = {
            ...current,
            ...nextSettings,
        };
        saveState();
    }

    function getManualPointerSettings() {
        const state = getState();
        state.settings = state.settings && typeof state.settings === 'object' ? state.settings : {};
        state.settings.manualPointers = state.settings.manualPointers && typeof state.settings.manualPointers === 'object'
            ? state.settings.manualPointers
            : {};
        const pointers = state.settings.manualPointers;
        const normalized = {
            ...pointers,
            trace: Math.round(normalizeNumberSetting(pointers.trace, 0, 999999, 0, 0)),
            summary: Math.round(normalizeNumberSetting(pointers.summary, 0, 999999, 0, 0)),
            historySummary: Math.round(normalizeNumberSetting(pointers.historySummary ?? pointers.bigSummary, 0, 999999, 0, 0)),
        };
        state.settings.manualPointers = normalized;
        return normalized;
    }

    function updateManualPointerSetting(key, value) {
        if (key !== 'trace' && key !== 'summary' && key !== 'historySummary') return getManualPointerSettings();
        const state = getState();
        state.settings = state.settings && typeof state.settings === 'object' ? state.settings : {};
        const current = getManualPointerSettings();
        const postponeKey = `${key}PostponeUntil`;
        state.settings.manualPointers = {
            ...current,
            [key]: Math.max(0, Math.round(Number(value) || 0)),
            [postponeKey]: 0,
        };
        saveState();
        return state.settings.manualPointers;
    }

    function getAlignedHistorySummaryPointer(summaryPointer, historyEvery) {
        const normalizedSummaryPointer = Math.max(0, Math.round(Number(summaryPointer) || 0));
        const normalizedHistoryEvery = Math.max(1, Math.round(Number(historyEvery) || DEFAULT_AUTO_SUMMARY_SETTINGS.historyEvery));
        return Math.floor(normalizedSummaryPointer / normalizedHistoryEvery) * normalizedHistoryEvery;
    }

    function syncHistorySummaryPointerFromSummaryProgress(summaryProgress) {
        const pointers = getManualPointerSettings();
        const effectiveSummaryProgress = Math.max(
            pointers.summary,
            Math.max(0, Math.round(Number(summaryProgress) || 0))
        );
        const alignedPointer = clampPointerToFloorCount(
            getAlignedHistorySummaryPointer(effectiveSummaryProgress, getAutoSummarySettings().historyEvery),
            getApproximateChatFloorCount()
        );
        if (alignedPointer <= pointers.historySummary) return pointers;
        return updateManualPointerSetting('historySummary', alignedPointer);
    }

    function updateManualSummaryPointersFromBatchProgress(result, batch) {
        const pointers = getManualPointerSettings();
        const summaryProgress = Math.max(
            pointers.summary,
            Math.max(0, Math.round(Number(batch?.end) || 0)),
            Math.max(0, Math.round(Number(result?.range?.end) || 0))
        );
        if (summaryProgress > pointers.summary) updateManualPointerSetting('summary', summaryProgress);
        return syncHistorySummaryPointerFromSummaryProgress(summaryProgress);
    }

    function clampNumber(value, min, max, fallback) {
        const number = Number(value);
        if (!Number.isFinite(number)) return fallback;
        return Math.min(Math.max(number, min), max);
    }

    function normalizeNumberSetting(value, min, max, fallback, digits = 0) {
        if (value === null || value === undefined || String(value).trim() === '') return fallback;
        const number = Number(value);
        if (!Number.isFinite(number)) return fallback;
        const clamped = Math.min(Math.max(number, min), max);
        return digits > 0 ? Number(clamped.toFixed(digits)) : clamped;
    }

    function getActiveRecord(table = getActiveTable()) {
        if (!table) return null;
        if (table.id === 'plot_summary') return getPlotSummaryRecord({ save: false });
        const activeRecordId = getActiveRecordId(table.id);
        const records = getRecords(table.id);
        const visibleRecords = getVisibleRecords(table.id);
        return records.find((record) => record.id === activeRecordId) || visibleRecords[0] || records[0] || null;
    }

    function getRecordValue(record, field) {
        const name = cleanColumnName(field);
        return String(record?.values?.[name] ?? record?.values?.[field] ?? '');
    }

    function isAliasAwareTable(table) {
        return YuzukiMemory.CharacterNameMatcher?.isAliasAwareTable?.(table)
            ?? ['character_profile', 'item_tracking', 'world_setting'].includes(table?.id);
    }

    function getAliasPrimaryPlaceholder(table) {
        if (table?.id === 'character_profile') return '主姓名|别名1|别名2';
        if (table?.id === 'item_tracking') return '主名称|别名1|别名2';
        if (table?.id === 'world_setting') return '主设定名|别名1|别名2';
        return '';
    }

    function getRecordTitle(table, record) {
        const title = getRecordValue(record, getPrimaryColumn(table));
        if ((isAliasAwareTable(table) || table?.id === 'character_status') && YuzukiMemory.CharacterNameMatcher?.getDisplayName) {
            return YuzukiMemory.CharacterNameMatcher.getDisplayName(title) || '未命名';
        }
        return title || '未命名';
    }

    function normalizePhoneWechatLookupName(value) {
        return String(value || '')
            .trim()
            .replace(/\s+/g, '')
            .replace(/[（(][^（）()]*[）)]/g, '')
            .toLowerCase();
    }

    let phoneWechatDataLoading = null;

    function getPhoneWechatBaseUrl() {
        const url = String(window.VirtualPhone?.extensionBaseUrl || '').trim();
        return url || '';
    }

    function ensurePhoneWechatDataLoaded() {
        const phone = window.VirtualPhone;
        if (!phone?.storage) return null;
        if (phone.wechatApp?.wechatData || phone.cachedWechatData) return Promise.resolve(phone.wechatApp?.wechatData || phone.cachedWechatData);
        if (phoneWechatDataLoading) return phoneWechatDataLoading;

        const baseUrl = getPhoneWechatBaseUrl();
        if (!baseUrl) return null;

        phoneWechatDataLoading = import(new URL('apps/wechat/wechat-data.js', baseUrl).href)
            .then((module) => {
                if (!module?.WechatData || !window.VirtualPhone?.storage) return null;
                const data = window.VirtualPhone.wechatApp?.wechatData || new module.WechatData(window.VirtualPhone.storage);
                window.VirtualPhone.cachedWechatData = data;
                if (window.VirtualPhone.wechatApp && window.VirtualPhone.wechatApp.wechatData !== data) {
                    window.VirtualPhone.wechatApp.wechatData = data;
                }
                return data;
            })
            .catch((error) => {
                console.warn('[Yuzuki Memory] 后台加载小手机微信数据失败:', error);
                return null;
            })
            .finally(() => {
                phoneWechatDataLoading = null;
                refreshPhoneWechatCharacterAvatars(document.getElementById(ROOT_ID));
            });
        return phoneWechatDataLoading;
    }

    function getPhoneWechatRuntime() {
        const phone = window.VirtualPhone;
        if (!phone) return { app: null, data: null };
        const app = phone.wechatApp || null;
        const data = app?.wechatData || phone.cachedWechatData || null;
        if (!data) ensurePhoneWechatDataLoaded();
        return {
            app,
            data,
        };
    }

    function getSillyTavernUserAvatar() {
        try {
            const selectedAvatarEl = document.querySelector('#user_avatar_block .avatar-container.selected img');
            if (selectedAvatarEl?.src) return selectedAvatarEl.src;
            const topBarAvatar = document.querySelector('#rm_button_panel_persona img');
            if (topBarAvatar?.src) return topBarAvatar.src;
        } catch (error) {
            console.warn('[Yuzuki Memory] 获取用户卡头像失败:', error);
        }
        return '';
    }

    function getSillyTavernUserName() {
        const context = getContext() || {};
        return String(context.name1 || context.userName || context.playerName || '').trim();
    }

    function getCharacterWechatLookupNames(table, record) {
        const names = [
            getRecordTitle(table, record),
            getRecordValue(record, '角色名'),
            getRecordValue(record, '姓名'),
            getRecordValue(record, '名字'),
            getRecordValue(record, '昵称'),
        ].flatMap((name) => YuzukiMemory.CharacterNameMatcher?.parseNames?.(name) || [name]);
        const seen = new Set();
        return names
            .map((name) => String(name || '').trim())
            .filter((name) => {
                if (!name || name === '未命名') return false;
                const key = normalizePhoneWechatLookupName(name);
                if (!key || seen.has(key)) return false;
                seen.add(key);
                return true;
            });
    }

    function getPhoneWechatUserInfo(data) {
        const info = data?.getUserInfo?.() || {};
        const stName = getSillyTavernUserName();
        const stAvatar = getSillyTavernUserAvatar();
        return {
            ...info,
            name: String(info.name || stName || '我').trim(),
            avatar: String(info.avatar || stAvatar || '').trim(),
        };
    }

    function characterRecordMatchesPhoneUser(table, record, data) {
        const names = getCharacterWechatLookupNames(table, record);
        if (!names.length) return false;
        const userInfo = getPhoneWechatUserInfo(data);
        const userAliases = [
            userInfo.name,
            getSillyTavernUserName(),
            '我',
            '自己',
            '本人',
            '用户',
            'user',
            '{{user}}',
        ];
        const userKeys = new Set(userAliases.map(normalizePhoneWechatLookupName).filter(Boolean));
        return names.some((name) => userKeys.has(normalizePhoneWechatLookupName(name)));
    }

    function findPhoneWechatContact(table, record) {
        const { data } = getPhoneWechatRuntime();
        if (!data) return null;
        if (characterRecordMatchesPhoneUser(table, record, data)) {
            return {
                ...getPhoneWechatUserInfo(data),
                id: 'phone_user',
                yzmPhoneWechatUser: true,
            };
        }
        const names = getCharacterWechatLookupNames(table, record);
        for (const name of names) {
            const contact = data.findContactByNameLoose?.(name, { includeChats: false })
                || data.getContactByName?.(name);
            if (contact) return contact;
        }

        const contacts = Array.isArray(data.getContacts?.()) ? data.getContacts() : [];
        if (!contacts.length) return null;
        const targetKeys = new Set(names.map(normalizePhoneWechatLookupName).filter(Boolean));
        return contacts.find((contact) => {
            const fields = [
                contact?.name,
                contact?.remark,
                contact?.nickname,
                contact?.alias,
                contact?.displayName,
            ];
            return fields.some((field) => targetKeys.has(normalizePhoneWechatLookupName(field)));
        }) || null;
    }

    function isPhoneWechatImageAvatar(value) {
        const raw = String(value || '').trim();
        if (!raw) return false;
        return /^(https?:\/\/|data:image\/|\/|\.?\/|apps\/wechat\/avatars\/|avatars\/)/i.test(raw)
            || /^[a-z0-9._-]+\.(png|jpe?g|webp|gif)$/i.test(raw);
    }

    function normalizePhoneWechatAvatarPath(value) {
        const raw = String(value || '').trim().replace(/\\/g, '/');
        if (!raw || raw === '👤' || raw === '👥') return '';
        if (/^(https?:\/\/|data:image\/|blob:|\/)/i.test(raw)) return raw;

        const baseUrl = getPhoneWechatBaseUrl();
        if (!baseUrl) return isPhoneWechatImageAvatar(raw) ? raw : '';
        const cleaned = raw
            .replace(/^['"]|['"]$/g, '')
            .replace(/^(?:\.\.?\/)+/g, '')
            .replace(/^apps\/wechat\/avatars\//i, '')
            .replace(/^wechat\/avatars\//i, '')
            .replace(/^avatars\//i, '')
            .replace(/^\.?\//, '');
        if (!cleaned || /\s/.test(cleaned)) return '';
        if (/^(male|female)\d+$/i.test(cleaned)) {
            return new URL(`apps/wechat/avatars/${cleaned}.png`, baseUrl).href;
        }
        if (/^[a-z0-9._-]+\.(png|jpe?g|webp|gif)$/i.test(cleaned)) {
            return new URL(`apps/wechat/avatars/${cleaned}`, baseUrl).href;
        }
        return '';
    }

    function resolvePhoneWechatAvatarUrl(contact, data) {
        const directAvatar = normalizePhoneWechatAvatarPath(contact?.avatar);
        if (directAvatar) return directAvatar;
        if (!data) return '';

        const keySet = new Set([
            contact?.id,
            contact?.contactId,
            contact?.name,
            contact?.remark,
            contact?.nickname,
        ].filter(Boolean).map((value) => String(value).trim()));

        for (const key of keySet) {
            const autoAvatar = normalizePhoneWechatAvatarPath(data.getContactAutoAvatar?.(key));
            if (autoAvatar) return autoAvatar;
        }

        const autoMap = typeof data.getContactAutoAvatarMap === 'function' ? data.getContactAutoAvatarMap() : null;
        if (autoMap && typeof autoMap === 'object') {
            for (const key of keySet) {
                const mappedAvatar = normalizePhoneWechatAvatarPath(autoMap[key]);
                if (mappedAvatar) return mappedAvatar;
            }
        }

        return '';
    }

    function renderPhoneWechatAvatarHtml(table, record) {
        const { app, data } = getPhoneWechatRuntime();
        const contact = findPhoneWechatContact(table, record);
        if (!contact) return '';
        const name = String(contact.name || getRecordTitle(table, record) || '').trim();
        const avatar = String(contact.avatar || '').trim();
        const defaultEmoji = contact.yzmPhoneWechatUser ? '😊' : '👤';
        if (typeof app?.renderAvatar === 'function') {
            try {
                return String(app.renderAvatar(avatar, defaultEmoji, name) || '').trim();
            } catch (error) {
                console.warn('[Yuzuki Memory] 小手机微信头像渲染失败:', error);
            }
        }
        const avatarUrl = resolvePhoneWechatAvatarUrl(contact, data);
        if (avatarUrl) {
            const escaped = avatarUrl
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
            return `<img src="${escaped}" alt="">`;
        }
        return '';
    }

    function renderCharacterAvatarHtml(record) {
        const characterTable = getTables().find((table) => table?.id === 'character_profile');
        return characterTable && record ? renderPhoneWechatAvatarHtml(characterTable, record) : '';
    }

    function applyCharacterAvatarNode(avatar, table, record) {
        const html = record ? renderPhoneWechatAvatarHtml(table, record) : '';
        const nextKey = html || '__fallback__';
        if (avatar.dataset.yzmPhoneWechatAvatarHtml === nextKey && avatar.childNodes.length > 0) return;
        avatar.dataset.yzmPhoneWechatAvatarHtml = nextKey;
        avatar.classList.toggle('yzm-phone-wechat-avatar', !!html);
        avatar.innerHTML = '';
        if (html) {
            avatar.innerHTML = html;
        } else {
            avatar.appendChild(createIconNode('fa-solid fa-user', ''));
        }
    }

    function prepareLazyCharacterAvatarNode(avatar) {
        if (!avatar) return;
        avatar.dataset.yzmAvatarLazy = 'true';
        avatar.appendChild(createIconNode('fa-solid fa-user', ''));
    }

    function observePrimaryCharacterAvatars(root, table) {
        primaryCharacterAvatarObserver?.disconnect?.();
        primaryCharacterAvatarObserver = null;
        visiblePrimaryCharacterAvatarItems.clear();
        if (!root || !['character_profile', 'character_status'].includes(table?.id)) return;

        const list = root.querySelector('.yzm-primary-list');
        const items = [...root.querySelectorAll('.yzm-primary-character-item[data-yzm-record-id]')];
        if (!list || !items.length) return;
        const recordsById = new Map(getRecords(table.id).map((record) => [String(record?.id || ''), record]));
        const loadAvatar = (item) => {
            const avatar = item.querySelector('.yzm-primary-character-avatar');
            const record = recordsById.get(String(item.dataset.yzmRecordId || ''));
            if (avatar && record) applyCharacterAvatarNode(avatar, table, record);
        };

        if (typeof IntersectionObserver !== 'function') {
            items.forEach((item) => {
                visiblePrimaryCharacterAvatarItems.add(item);
                loadAvatar(item);
            });
            return;
        }

        primaryCharacterAvatarObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const item = entry.target;
                if (!entry.isIntersecting) {
                    visiblePrimaryCharacterAvatarItems.delete(item);
                    return;
                }
                visiblePrimaryCharacterAvatarItems.add(item);
                loadAvatar(item);
            });
        }, {
            root: list,
            rootMargin: '96px 0px',
        });
        items.forEach((item) => primaryCharacterAvatarObserver.observe(item));
    }

    function refreshPhoneWechatCharacterAvatars(root) {
        const table = getActiveTable();
        if (!root || !['character_profile', 'character_status'].includes(table?.id)) return;
        visiblePrimaryCharacterAvatarItems.forEach((item) => {
            if (!item.isConnected) {
                visiblePrimaryCharacterAvatarItems.delete(item);
                return;
            }
            const avatar = item.querySelector('.yzm-primary-character-avatar');
            const record = getRecords(table.id).find((entry) => entry.id === item.dataset.yzmRecordId);
            if (avatar && record) applyCharacterAvatarNode(avatar, table, record);
        });
        const detailAvatar = root.querySelector('.yzm-character-view .yzm-character-avatar, .yzm-character-status-view .yzm-character-status-avatar');
        if (detailAvatar) applyCharacterAvatarNode(detailAvatar, table, getActiveRecord(table));
    }

    function isBlankSummaryRecord(record) {
        return !getRecordValue(record, '总结内容').trim()
            && !getRecordValue(record, '未解决问题').trim()
            && !getRecordValue(record, '备注').trim()
            && !getRecordValue(record, '楼层数').trim();
    }

    function getNextSummaryTitle(table, kind) {
        const label = kind === 'branch' ? '支线总结' : '主线总结';
        const pattern = new RegExp(`^${label}（(\\d+)）$`);
        const maxIndex = getRecords(table.id).reduce((max, record) => {
            const title = getRecordTitle(table, record).trim();
            const match = title.match(pattern);
            if (match) return Math.max(max, Number(match[1]) || 0);
            if (title === label && !isBlankSummaryRecord(record)) return Math.max(max, 1);
            return max;
        }, 0);
        return `${label}（${maxIndex + 1}）`;
    }

    function isCharacterGenderColumn(column) {
        const name = cleanColumnName(column);
        return name === '性别' || name === '生理性别';
    }

    function isPreferredCharacterMainColumn(column) {
        const name = cleanColumnName(column);
        return CHARACTER_MAIN_FIELDS.includes(name) || isCharacterGenderColumn(name);
    }

    function getCharacterColumnLayout(table) {
        const primaryColumn = getPrimaryColumn(table);
        const columns = (table?.columns || [])
            .map(cleanColumnName)
            .filter((column) => column && column !== primaryColumn);
        const preferredColumns = columns.filter(isPreferredCharacterMainColumn);
        const fillColumns = columns.filter((column) => !isPreferredCharacterMainColumn(column));
        const mainColumnSet = new Set([...preferredColumns, ...fillColumns].slice(0, CHARACTER_MAIN_FIELD_LIMIT));
        return {
            mainColumns: columns.filter((column) => mainColumnSet.has(column)),
            detailColumns: columns.filter((column) => !mainColumnSet.has(column)),
        };
    }

    function getCharacterMainColumns(table) {
        return getCharacterColumnLayout(table).mainColumns;
    }

    function getCharacterDetailColumns(table) {
        return getCharacterColumnLayout(table).detailColumns;
    }

    function getCharacterFieldIcon(column) {
        if (isCharacterGenderColumn(column)) return CHARACTER_FIELD_ICONS.性别;
        return CHARACTER_FIELD_ICONS[column] || 'fa-solid fa-note-sticky';
    }

    function isCharacterStatusTransactionColumn(column) {
        return /(奇遇|剧情|事务|规划|计划|事件|线索|目标|走向)/.test(cleanColumnName(column));
    }

    function isCharacterStatusHeaderColumn(column) {
        return /(住址|地址|住所|居所|驻地)/.test(cleanColumnName(column));
    }

    function isCharacterStatusOverviewColumn(column) {
        const name = cleanColumnName(column);
        if (CHARACTER_STATUS_ATTRIBUTE_FIELDS.includes(name)) return false;
        return CHARACTER_STATUS_OVERVIEW_FIELDS.includes(name)
            || /(好感|亲密|疲劳|体力|生命|法力|魔力|理智|心情|饥饿|压力|健康|状态)/.test(name)
            || /(度|值|率)$/.test(name);
    }

    function getCharacterStatusBreaks(table, columnCount = table?.columns?.length || 0) {
        const breaks = Array.isArray(table?.characterStatusBreaks)
            ? table.characterStatusBreaks.map(Number)
            : [];
        const normalized = breaks.length === 2 ? [1, ...breaks] : breaks;
        if (normalized.length !== 3) return null;
        const [headerEnd, overviewEnd, attributeEnd] = normalized;
        if (![headerEnd, overviewEnd, attributeEnd].every(Number.isInteger)) return null;
        if (headerEnd < 1 || overviewEnd < headerEnd || attributeEnd < overviewEnd || attributeEnd > columnCount) return null;
        return [headerEnd, overviewEnd, attributeEnd];
    }

    function inferCharacterStatusColumnLayout(table) {
        const primaryColumn = getPrimaryColumn(table);
        const columns = (table?.columns || [])
            .map(cleanColumnName)
            .filter((column, index, items) => column && column !== primaryColumn && items.indexOf(column) === index);
        const headerColumns = columns.filter(isCharacterStatusHeaderColumn).slice(0, 3);
        const transactionColumns = columns.filter((column) => (
            !headerColumns.includes(column) && isCharacterStatusTransactionColumn(column)
        ));
        const overviewColumns = columns.filter((column) => (
            !headerColumns.includes(column) && !transactionColumns.includes(column) && isCharacterStatusOverviewColumn(column)
        ));
        const attributeColumns = columns.filter((column) => (
            !headerColumns.includes(column) && !transactionColumns.includes(column) && !overviewColumns.includes(column)
        ));
        return { headerColumns, overviewColumns, attributeColumns, transactionColumns };
    }

    function getCharacterStatusColumnLayout(table) {
        const sharedLayout = YuzukiMemory.CharacterStatus?.getColumnLayout?.(table);
        if (sharedLayout) return sharedLayout;
        const definitions = (table?.columns || []).map(normalizeColumnDefinition).filter(Boolean);
        const breaks = getCharacterStatusBreaks(table, definitions.length);
        if (!breaks) return inferCharacterStatusColumnLayout(table);

        const [headerEnd, overviewEnd, attributeEnd] = breaks;
        return {
            headerColumns: definitions.slice(1, headerEnd).map(cleanColumnName).filter(Boolean).slice(0, 3),
            overviewColumns: definitions.slice(headerEnd, overviewEnd).map(cleanColumnName).filter(Boolean),
            attributeColumns: definitions.slice(overviewEnd, attributeEnd).map(cleanColumnName).filter(Boolean),
            transactionColumns: definitions.slice(attributeEnd).map(cleanColumnName).filter(Boolean),
        };
    }

    function getCharacterStatusFieldIcon(column) {
        return CHARACTER_STATUS_FIELD_ICONS[cleanColumnName(column)] || 'fa-solid fa-chart-simple';
    }

    function getItemFieldIcon(column) {
        return ITEM_FIELD_ICONS[column] || 'fa-regular fa-note-sticky';
    }

    function getWorldFieldIcon(column) {
        return WORLD_FIELD_ICONS[column] || 'fa-regular fa-note-sticky';
    }

    function getSummaryFieldIcon(column) {
        return SUMMARY_FIELD_ICONS[column] || 'fa-regular fa-note-sticky';
    }

    function getGenericFieldIcon(column) {
        return CHARACTER_FIELD_ICONS[column]
            || CHARACTER_STATUS_FIELD_ICONS[column]
            || ITEM_FIELD_ICONS[column]
            || WORLD_FIELD_ICONS[column]
            || SUMMARY_FIELD_ICONS[column]
            || 'fa-regular fa-note-sticky';
    }

    function getRecordValueByCandidates(record, fields) {
        for (const field of fields) {
            const value = getRecordValue(record, field);
            if (value) return value;
        }
        return '';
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

    function getItemStatusClass(status) {
        if (/未|无|丢失|损坏|失效/.test(status)) return 'yzm-item-status-muted';
        if (/待|需|确认|检查|处理中/.test(status)) return 'yzm-item-status-warn';
        return 'yzm-item-status-owned';
    }

    function getWorldTypeClass(type) {
        if (/政治|组织|势力|阵营/.test(type)) return 'yzm-world-type-purple';
        if (/自然|地理|环境|现象/.test(type)) return 'yzm-world-type-green';
        if (/历史|事件|战争|传说/.test(type)) return 'yzm-world-type-gold';
        if (/物品|资源|矿物|道具/.test(type)) return 'yzm-world-type-blue';
        return 'yzm-world-type-default';
    }

    function getSummaryValue(record, fields) {
        const candidates = [];
        (Array.isArray(fields) ? fields : [fields]).forEach((field) => {
            getSummaryFieldAliases(field).forEach((alias) => {
                if (!candidates.includes(alias)) candidates.push(alias);
            });
        });
        return getRecordValueByCandidates(record, candidates);
    }

    function formatVectorDate(timestamp) {
        if (!timestamp) return '未更新';
        const date = new Date(timestamp);
        if (Number.isNaN(date.getTime())) return '未更新';
        return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }

    function clampPage(page, totalPages) {
        return Math.min(Math.max(Number(page) || 1, 1), Math.max(totalPages, 1));
    }

    function paginateItems(items, page, pageSize) {
        const totalPages = Math.max(Math.ceil(items.length / pageSize), 1);
        const currentPage = clampPage(page, totalPages);
        return {
            totalPages,
            currentPage,
            items: items.slice((currentPage - 1) * pageSize, currentPage * pageSize),
        };
    }

    function getSummarySyncContent(record) {
        const segments = getSummarySegments(record);
        if (segments.length) {
            return segments
                .map((segment) => String(segment.summary || '').trim())
                .filter(Boolean)
                .join('\n\n');
        }
        return getSummaryValue(record, ['总结内容']);
    }

    function getSummaryVectorChunks() {
        const table = getTables().find((entry) => entry.id === 'memory_summary');
        if (!table) return [];
        return getRecords(table.id).map((record) => {
            const title = getSummaryValue(record, ['总结标题', '标题']);
            const content = getSummarySyncContent(record);
            const remark = getSummaryValue(record, ['备注']);
            return [title, content, remark].filter(Boolean).join('\n');
        }).filter(Boolean);
    }

    function getSummaryWorldbookEntries() {
        const table = getTables().find((entry) => entry.id === 'memory_summary');
        if (!table) return [];
        return getRecords(table.id).map((record, index) => {
            const title = getSummaryValue(record, ['总结标题', '标题']) || `记忆总结 ${index + 1}`;
            const content = getSummarySyncContent(record);
            const remark = getSummaryValue(record, ['备注']);
            const core = getSummaryValue(record, ['核心角色', '角色名', '主视角']);
            const unresolved = getSummaryValue(record, ['未解决问题']);
            const heading = `【${title}${remark ? ` [${remark}]` : ''}】`;
            const body = [
                heading,
                core ? `核心角色：${core}` : '',
                content,
                unresolved ? `未解决问题：${unresolved}` : '',
            ].filter(Boolean).join('\n');
            return {
                uid: index,
                id: record?.id || '',
                title,
                remark,
                content: body,
            };
        }).filter((entry) => entry.content);
    }

    function recordToVectorChunk(table, record) {
        if (!table || !record) return '';
        const parts = (Array.isArray(table.columns) ? table.columns : [])
            .map((column) => {
                const name = cleanColumnName(column);
                const value = getRecordValue(record, column).trim();
                return value ? `${name}: ${value}` : '';
            })
            .filter(Boolean);
        return parts.length ? `- ${parts.join('；')}` : '';
    }

    function getCharacterVectorChunks() {
        const table = getTables().find((entry) => entry.id === 'character_profile');
        if (!table) return [];
        return getRecords(table.id)
            .filter((record) => isRecordIncludedInManagedVector(table.id, record))
            .map((record) => recordToVectorChunk(table, record))
            .filter(Boolean);
    }

    function getItemTrackingVectorChunks() {
        const table = getTables().find((entry) => entry.id === 'item_tracking');
        if (!table) return [];
        return getRecords(table.id)
            .filter((record) => isRecordIncludedInManagedVector(table.id, record))
            .map((record) => recordToVectorChunk(table, record))
            .filter(Boolean);
    }

    function getWorldSettingVectorChunks() {
        const table = getTables().find((entry) => entry.id === 'world_setting');
        if (!table) return [];
        return getRecords(table.id)
            .filter((record) => isRecordIncludedInManagedVector(table.id, record))
            .map((record) => recordToVectorChunk(table, record))
            .filter(Boolean);
    }

    function hideSummaryRecordsAfterVectorSync() {
        const table = getTables().find((entry) => entry.id === 'memory_summary');
        if (!table) return 0;
        let changed = 0;
        getRecords(table.id).forEach((record) => {
            if (!record || record.hidden) return;
            if (record.vectorSynced === true) return;
            const content = getSummaryValue(record, ['总结内容']);
            if (!String(content || '').trim()) return;
            record.vectorSynced = true;
            record.hidden = true;
            changed += 1;
        });
        if (changed > 0) saveState({ force: true });
        return changed;
    }

    function splitSummaryTimelineLine(line) {
        const timeMatch = line.match(/\d{1,2}[:：]\d{2}(?:\s*[-~－—至到]\s*\d{1,2}[:：]\d{2})?/);
        if (!timeMatch) return null;

        const beforeTime = line.slice(0, timeMatch.index).replace(/[，,\s]+$/g, '').trim();
        const afterTime = line.slice(timeMatch.index + timeMatch[0].length).replace(/^[，,、；;\s]+/g, '').trim();
        const isDatePrefix = beforeTime && /(?:年|月|日|纪|历|元|朝|代|季|旬)/.test(beforeTime);
        const eventPrefix = isDatePrefix ? '' : beforeTime;

        return {
            date: isDatePrefix ? beforeTime : '',
            time: timeMatch[0].replace(/：/g, ':').trim(),
            event: [eventPrefix, afterTime].filter(Boolean).join(' ').trim(),
        };
    }

    function getSummaryTimelineItems(text = '') {
        let lastDate = '';
        return splitSummaryLines(text)
            .map((line, sourceIndex) => {
                const timelineItem = splitSummaryTimelineLine(line);
                if (timelineItem) {
                    const displayDate = timelineItem.date && timelineItem.date !== lastDate ? timelineItem.date : '';
                    if (timelineItem.date) lastDate = timelineItem.date;
                    return {
                        date: displayDate,
                        time: timelineItem.time,
                        event: timelineItem.event,
                        sourceIndex,
                        sourceText: line,
                    };
                }
                const parts = line.split(/\s*[|｜]\s*/);
                if (parts.length > 1) {
                    return {
                        date: '',
                        time: parts.shift().trim(),
                        event: parts.join('｜').trim(),
                        sourceIndex,
                        sourceText: line,
                    };
                }
                return { date: '', time: '', event: line, sourceIndex, sourceText: line };
            });
    }

    function normalizeSummaryParagraphValue(value = '') {
        return String(value || '')
            .split(/\r?\n+/)
            .map((line) => line.trim())
            .filter(Boolean)
            .join(' ');
    }

    function replaceSummaryTimelineLine(text = '', lineIndex = -1, value = '') {
        const source = String(text || '');
        const lines = source.split(/\r?\n/);
        const contentIndexes = [];
        lines.forEach((line, index) => {
            if (line.trim()) contentIndexes.push(index);
        });
        const nextValue = normalizeSummaryParagraphValue(value);
        if (!Number.isInteger(lineIndex) || lineIndex < 0 || !nextValue) return source;
        if (lineIndex < contentIndexes.length) lines[contentIndexes[lineIndex]] = nextValue;
        else if (lineIndex === contentIndexes.length) {
            if (!source.trim()) return nextValue;
            lines.push(nextValue);
        }
        return lines.join('\n');
    }

    function removeSummaryTimelineLine(text = '', lineIndex = -1) {
        const lines = splitSummaryLines(text);
        if (!Number.isInteger(lineIndex) || lineIndex < 0 || lineIndex >= lines.length) return String(text || '').trim();
        lines.splice(lineIndex, 1);
        return lines.join('\n');
    }

    function splitTagText(text = '') {
        return String(text || '')
            .split(/[,，\n]+/)
            .map((tag) => tag.trim())
            .filter(Boolean);
    }

    function normalizeTagList(tags) {
        const seen = new Set();
        return (Array.isArray(tags) ? tags : splitTagText(tags))
            .map((tag) => String(tag || '').trim())
            .filter((tag) => {
                if (!tag || seen.has(tag)) return false;
                seen.add(tag);
                return true;
            });
    }

    function normalizeTagPreset(rawPreset) {
        if (!rawPreset || typeof rawPreset !== 'object') return null;
        const name = String(rawPreset.name || '').trim();
        if (!name) return null;
        return {
            id: String(rawPreset.id || `tag_preset_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`),
            name,
            blacklist: normalizeTagList(rawPreset.blacklist ?? rawPreset.black),
            whitelist: normalizeTagList(rawPreset.whitelist ?? rawPreset.white),
        };
    }

    function getTagPresets() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(TAG_PRESETS_STORAGE_KEY, [])
                ?? JSON.parse(localStorage.getItem(TAG_PRESETS_STORAGE_KEY) || '[]');
            return Array.isArray(raw) ? raw.map(normalizeTagPreset).filter(Boolean) : [];
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load tag presets.', error);
            return [];
        }
    }

    function saveTagPresets(presets) {
        const normalized = (Array.isArray(presets) ? presets : []).map(normalizeTagPreset).filter(Boolean);
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(TAG_PRESETS_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(TAG_PRESETS_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function createTagPresetId() {
        return `tag_preset_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function getActiveTagPresetId() {
        return String(YuzukiMemory.GlobalSettings?.get?.(TAG_ACTIVE_PRESET_STORAGE_KEY, '')
            ?? localStorage.getItem(TAG_ACTIVE_PRESET_STORAGE_KEY)
            ?? '').trim();
    }

    function saveActiveTagPresetId(presetId = '') {
        const normalized = String(presetId || '').trim();
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(TAG_ACTIVE_PRESET_STORAGE_KEY, normalized);
        } else if (normalized) {
            localStorage.setItem(TAG_ACTIVE_PRESET_STORAGE_KEY, normalized);
        } else {
            localStorage.removeItem(TAG_ACTIVE_PRESET_STORAGE_KEY);
        }
        return normalized;
    }

    function normalizeLlmApiPreset(rawPreset) {
        if (!rawPreset || typeof rawPreset !== 'object') return null;
        const name = String(rawPreset.name || '').trim();
        if (!name) return null;
        const provider = String(rawPreset.provider || '');
        const rawCustomHeaders = provider === 'opencode_go'
            ? (rawPreset.customHeaders ?? rawPreset.headers ?? '')
            : '';
        return {
            id: String(rawPreset.id || createLlmApiPresetId()),
            name,
            mode: rawPreset.mode === 'custom' ? 'custom' : 'tavern',
            provider,
            baseUrl: String(rawPreset.baseUrl || ''),
            apiKey: String(rawPreset.apiKey || ''),
            model: String(rawPreset.model || ''),
            maxTokens: String(rawPreset.maxTokens || ''),
            stream: !!rawPreset.stream,
            thinkingEnabled: rawPreset.thinkingEnabled !== false,
            customHeaders: typeof rawCustomHeaders === 'string' ? rawCustomHeaders : JSON.stringify(rawCustomHeaders, null, 2),
        };
    }

    function getLlmApiPresets() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(LLM_API_PRESETS_STORAGE_KEY, [])
                ?? JSON.parse(localStorage.getItem(LLM_API_PRESETS_STORAGE_KEY) || '[]');
            return Array.isArray(raw) ? raw.map(normalizeLlmApiPreset).filter(Boolean) : [];
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load LLM API presets.', error);
            return [];
        }
    }

    function saveLlmApiPresets(presets) {
        const normalized = (Array.isArray(presets) ? presets : []).map(normalizeLlmApiPreset).filter(Boolean);
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(LLM_API_PRESETS_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(LLM_API_PRESETS_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function getGlobalLlmApiMode() {
        const mode = YuzukiMemory.GlobalSettings?.get?.(LLM_API_MODE_STORAGE_KEY, null)
            ?? localStorage.getItem(LLM_API_MODE_STORAGE_KEY);
        return mode === 'custom' ? 'custom' : 'tavern';
    }

    function saveGlobalLlmApiMode(mode) {
        const normalized = mode === 'custom' ? 'custom' : 'tavern';
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(LLM_API_MODE_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(LLM_API_MODE_STORAGE_KEY, normalized);
        }
        return normalized;
    }

    function getActiveLlmApiPresetId() {
        return String(YuzukiMemory.GlobalSettings?.get?.(LLM_API_ACTIVE_PRESET_STORAGE_KEY, '')
            ?? localStorage.getItem(LLM_API_ACTIVE_PRESET_STORAGE_KEY)
            ?? '');
    }

    function saveActiveLlmApiPresetId(presetId = '') {
        const normalized = String(presetId || '');
        if (normalized) {
            if (YuzukiMemory.GlobalSettings?.set) {
                YuzukiMemory.GlobalSettings.set(LLM_API_ACTIVE_PRESET_STORAGE_KEY, normalized);
            } else {
                localStorage.setItem(LLM_API_ACTIVE_PRESET_STORAGE_KEY, normalized);
            }
        } else {
            if (YuzukiMemory.GlobalSettings?.remove) {
                YuzukiMemory.GlobalSettings.remove(LLM_API_ACTIVE_PRESET_STORAGE_KEY);
            } else {
                localStorage.removeItem(LLM_API_ACTIVE_PRESET_STORAGE_KEY);
            }
        }
        return normalized;
    }

    function getLlmApiTaskRoutes() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(LLM_API_TASK_ROUTES_STORAGE_KEY, {})
                ?? JSON.parse(localStorage.getItem(LLM_API_TASK_ROUTES_STORAGE_KEY) || '{}');
            return raw && typeof raw === 'object' && !Array.isArray(raw)
                ? {
                    trace: String(raw.trace || '').trim(),
                    summary: String(raw.summary || '').trim(),
                    storyDirector: String(raw.storyDirector || '').trim(),
                }
                : { trace: '', summary: '', storyDirector: '' };
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load LLM API task routes.', error);
            return { trace: '', summary: '', storyDirector: '' };
        }
    }

    function saveLlmApiTaskRoutes(routes = {}) {
        const presetIds = new Set(getLlmApiPresets().map((preset) => preset.id));
        const normalized = {
            trace: presetIds.has(String(routes.trace || '').trim()) ? String(routes.trace || '').trim() : '',
            summary: presetIds.has(String(routes.summary || '').trim()) ? String(routes.summary || '').trim() : '',
            storyDirector: presetIds.has(String(routes.storyDirector || '').trim()) ? String(routes.storyDirector || '').trim() : '',
        };
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(LLM_API_TASK_ROUTES_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(LLM_API_TASK_ROUTES_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function getResolvedActiveLlmApiPreset() {
        const presets = getLlmApiPresets();
        if (!presets.length) return null;
        const activePresetId = getActiveLlmApiPresetId();
        return presets.find((preset) => preset.id === activePresetId) || presets[0];
    }

    function createLlmApiPresetId() {
        return `llm_api_preset_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function createEmptyLlmApiPreset() {
        return {
            id: '',
            name: '',
            mode: 'tavern',
            provider: '',
            baseUrl: '',
            apiKey: '',
            model: '',
            maxTokens: '',
            stream: false,
            thinkingEnabled: true,
            customHeaders: '',
        };
    }

    function getDefaultLlmMaxTokens(provider = '') {
        const clientDefault = YuzukiMemory.LlmClient?.getProviderDefaultMaxTokens?.(provider);
        if (Number.isFinite(Number(clientDefault))) return String(clientDefault);
        return provider === 'deepseek' || provider === 'siliconflow' ? '8192' : '50000';
    }

    function createPromptSchemeId() {
        return `prompt_scheme_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function createEmptyPromptScheme(name = '') {
        const defaults = YuzukiMemory.PromptLibrary?.getAll?.() || {};
        return {
            id: '',
            name: String(name || '').trim(),
            prompts: {
                traceRealtime: String(defaults.traceRealtime || defaults.trace || ''),
                traceBatch: String(defaults.traceBatch || ''),
                trace: String(defaults.trace || defaults.traceRealtime || ''),
                traceOptimize: String(defaults.traceOptimize || ''),
                summary: String(defaults.summary || ''),
                summaryOptimize: String(defaults.summaryOptimize || ''),
            },
            modes: {
                trace: 'realtime',
            },
        };
    }

    function normalizePromptScheme(rawScheme) {
        if (!rawScheme || typeof rawScheme !== 'object') return null;
        const name = String(rawScheme.name || '').trim();
        if (!name) return null;
        const rawPrompts = rawScheme.prompts && typeof rawScheme.prompts === 'object' ? rawScheme.prompts : {};
        const legacyHistorian = String(rawScheme.legacyHistorian ?? rawPrompts.historian ?? rawScheme.historian ?? '');
        const prompts = YuzukiMemory.PromptLibrary?.mergeSchemePrompts?.(rawScheme)
            || rawPrompts;
        return {
            id: String(rawScheme.id || createPromptSchemeId()),
            name,
            builtin: rawScheme.builtin === true,
            legacyHistorian,
            tableVisibility: normalizePromptSchemeTableVisibility(rawScheme.tableVisibility),
            prompts: {
                traceRealtime: String(prompts.traceRealtime ?? prompts.trace ?? prompts.table ?? ''),
                traceBatch: String(prompts.traceBatch ?? ''),
                trace: String(prompts.trace ?? prompts.traceRealtime ?? prompts.table ?? ''),
                traceOptimize: String(prompts.traceOptimize ?? prompts.table ?? ''),
                summary: String(prompts.summary ?? ''),
                summaryOptimize: String(prompts.summaryOptimize ?? ''),
            },
            modes: {
                trace: String(rawScheme.modes?.trace || rawScheme.modes?.table || 'realtime'),
            },
        };
    }

    function createTimedPromptRuleId() {
        return YuzukiMemory.TimedPromptSettings?.createRuleId?.()
            || `timed_prompt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function normalizeTimedPromptRule(rawRule, index = 0) {
        if (YuzukiMemory.TimedPromptSettings?.normalizeRule) {
            return YuzukiMemory.TimedPromptSettings.normalizeRule(rawRule, index);
        }
        const source = rawRule && typeof rawRule === 'object' ? rawRule : {};
        const interval = Math.round(normalizeNumberSetting(source.interval ?? source.every ?? source.floorInterval, 1, 9999, 8, 0));
        return {
            id: String(source.id || createTimedPromptRuleId()),
            name: String(source.name || `提示词 ${String(index + 1).padStart(2, '0')}`).trim(),
            interval,
            content: String(source.content ?? source.prompt ?? source.text ?? ''),
            enabled: source.enabled !== false,
        };
    }

    function normalizeTimedPromptInjection(source = {}) {
        if (YuzukiMemory.TimedPromptSettings?.normalize) {
            return YuzukiMemory.TimedPromptSettings.normalize(source);
        }
        const raw = source && typeof source === 'object' ? source : {};
        const rawRules = Array.isArray(raw.rules)
            ? raw.rules
            : (Array.isArray(raw.items) ? raw.items : (Array.isArray(raw.prompts) ? raw.prompts : []));
        return {
            enabled: raw.enabled === true,
            rules: rawRules.map(normalizeTimedPromptRule).filter((rule) => rule.content || rule.name),
        };
    }

    function normalizePromptSchemeTableVisibility(source) {
        if (!source || typeof source !== 'object' || Array.isArray(source)) return {};
        return Object.fromEntries(Object.entries(source)
            .map(([tableId, visible]) => [String(tableId || ''), visible !== false])
            .filter(([tableId]) => !!tableId));
    }

    function captureCurrentTableVisibility() {
        return Object.fromEntries(getTables()
            .filter((table) => table && !isFixedTable(table.id))
            .map((table) => [table.id, table.hidden !== true]));
    }

    function getPromptSchemes() {
        const builtinSchemes = (YuzukiMemory.PromptLibrary?.getDefaultSchemes?.() || [YuzukiMemory.PromptLibrary?.getDefaultScheme?.()])
            .map(normalizePromptScheme)
            .filter(Boolean);
        const builtinIds = new Set(builtinSchemes.map((scheme) => scheme.id));
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(PROMPT_SCHEMES_STORAGE_KEY, [])
                ?? JSON.parse(localStorage.getItem(PROMPT_SCHEMES_STORAGE_KEY) || '[]');
            const schemes = Array.isArray(raw)
                ? raw.map(normalizePromptScheme).filter((scheme) => scheme && !scheme.builtin && !builtinIds.has(scheme.id))
                : [];
            return [...builtinSchemes, ...schemes];
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load prompt schemes.', error);
            return builtinSchemes;
        }
    }

    function savePromptSchemes(schemes) {
        const builtinIds = new Set((YuzukiMemory.PromptLibrary?.getDefaultSchemes?.() || [YuzukiMemory.PromptLibrary?.getDefaultScheme?.()])
            .map(normalizePromptScheme)
            .filter(Boolean)
            .map((scheme) => scheme.id));
        const normalized = (Array.isArray(schemes) ? schemes : [])
            .map(normalizePromptScheme)
            .filter((scheme) => scheme && !scheme.builtin && !builtinIds.has(scheme.id));
        const persisted = normalized.map(({ legacyHistorian: _legacyHistorian, ...scheme }) => ({
            ...scheme,
            prompts: Object.fromEntries(Object.entries(scheme.prompts || {}).filter(([id]) => !['historian', 'storyDirector'].includes(id))),
        }));
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(PROMPT_SCHEMES_STORAGE_KEY, persisted);
        } else {
            localStorage.setItem(PROMPT_SCHEMES_STORAGE_KEY, JSON.stringify(persisted));
        }
        return persisted.map(normalizePromptScheme).filter(Boolean);
    }

    function createHistorianPromptId() {
        return `historian_prompt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function normalizeHistorianPrompt(rawPrompt, index = 0) {
        if (!rawPrompt || typeof rawPrompt !== 'object') return null;
        return {
            id: String(rawPrompt.id || createHistorianPromptId()),
            name: String(rawPrompt.name || `史官破限 ${String(index + 1).padStart(2, '0')}`).trim(),
            prompt: String(rawPrompt.prompt ?? rawPrompt.content ?? rawPrompt.text ?? ''),
            legacySchemeIds: Array.isArray(rawPrompt.legacySchemeIds)
                ? [...new Set(rawPrompt.legacySchemeIds.map((id) => String(id || '').trim()).filter(Boolean))]
                : [],
            builtin: rawPrompt.builtin === true,
        };
    }

    function getHistorianPrompts() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(HISTORIAN_PROMPTS_STORAGE_KEY, [])
                ?? JSON.parse(localStorage.getItem(HISTORIAN_PROMPTS_STORAGE_KEY) || '[]');
            const source = YuzukiMemory.PromptLibrary?.mergeHistorianPrompts?.(raw)
                || (Array.isArray(raw) ? raw : []);
            const seen = new Set();
            return source.map(normalizeHistorianPrompt).filter((prompt) => {
                if (!prompt || !prompt.id || seen.has(prompt.id)) return false;
                seen.add(prompt.id);
                return true;
            });
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load historian prompts.', error);
            return [];
        }
    }

    function saveHistorianPrompts(prompts) {
        const builtinIds = new Set((YuzukiMemory.PromptLibrary?.getDefaultHistorianPrompts?.() || [])
            .map((prompt) => String(prompt?.id || '').trim())
            .filter(Boolean));
        const seen = new Set();
        const normalized = (Array.isArray(prompts) ? prompts : [])
            .map(normalizeHistorianPrompt)
            .filter((prompt) => {
                if (!prompt || !prompt.id || prompt.builtin || builtinIds.has(prompt.id) || seen.has(prompt.id)) return false;
                seen.add(prompt.id);
                return true;
            });
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(HISTORIAN_PROMPTS_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(HISTORIAN_PROMPTS_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function getGlobalHistorianPromptSelection() {
        if (YuzukiMemory.GlobalSettings?.get) {
            const missingValue = '__yzm_historian_prompt_active_unset__';
            const globalValue = YuzukiMemory.GlobalSettings.get(HISTORIAN_PROMPT_ACTIVE_STORAGE_KEY, missingValue);
            return globalValue === missingValue
                ? { initialized: false, id: '' }
                : { initialized: true, id: String(globalValue ?? '').trim() };
        }
        try {
            const raw = localStorage.getItem(HISTORIAN_PROMPT_ACTIVE_STORAGE_KEY);
            if (raw === null || raw === undefined) return { initialized: false, id: '' };
            let value = raw;
            try {
                value = JSON.parse(raw);
            } catch (_error) {
                // Accept plain-string values written by older fallback code.
            }
            return { initialized: true, id: String(value ?? '').trim() };
        } catch (_error) {
            return { initialized: false, id: '' };
        }
    }

    function saveGlobalHistorianPromptId(promptId) {
        const normalized = String(promptId || '').trim();
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(HISTORIAN_PROMPT_ACTIVE_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(HISTORIAN_PROMPT_ACTIVE_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function getCurrentHistorianPromptId() {
        const selection = getGlobalHistorianPromptSelection();
        const selectedId = selection.initialized ? selection.id : '';
        if (!selectedId) return '';
        return getHistorianPrompts().some((prompt) => prompt.id === selectedId) ? selectedId : '';
    }

    function getActiveHistorianPromptDraft() {
        const selectedId = getCurrentHistorianPromptId();
        if (!selectedId) {
            activeHistorianPromptDraft = null;
            return null;
        }
        if (!activeHistorianPromptDraft || activeHistorianPromptDraft.id !== selectedId) {
            const prompt = getHistorianPrompts().find((entry) => entry.id === selectedId);
            activeHistorianPromptDraft = prompt ? { ...prompt, legacySchemeIds: [...(prompt.legacySchemeIds || [])] } : null;
        }
        return activeHistorianPromptDraft;
    }

    function updateActiveHistorianPromptField(field, value) {
        const draft = getActiveHistorianPromptDraft();
        if (!draft || !['name', 'prompt'].includes(field)) return;
        draft[field] = String(value ?? '');
    }

    function getStoryDirectorPrompts() {
        return YuzukiMemory.StoryDirectorSettings?.getPrompts?.() || [];
    }

    function getCurrentStoryDirectorPromptId() {
        return String(YuzukiMemory.StoryDirectorSettings?.getActivePromptId?.() || '').trim();
    }

    function getActiveStoryDirectorPromptDraft() {
        const selectedId = getCurrentStoryDirectorPromptId();
        if (!selectedId) {
            activeStoryDirectorPromptDraft = null;
            return null;
        }
        if (!activeStoryDirectorPromptDraft || activeStoryDirectorPromptDraft.id !== selectedId) {
            const prompt = getStoryDirectorPrompts().find((entry) => entry.id === selectedId);
            activeStoryDirectorPromptDraft = prompt ? { ...prompt } : null;
        }
        return activeStoryDirectorPromptDraft;
    }

    function updateActiveStoryDirectorPromptField(field, value) {
        const draft = getActiveStoryDirectorPromptDraft();
        if (!draft || !['name', 'prompt'].includes(field)) return;
        draft[field] = String(value ?? '');
    }

    function createUniqueHistorianPromptName(name, prompts, currentId = '') {
        const base = String(name || '').trim() || '导入的史官破限';
        const occupied = new Set((Array.isArray(prompts) ? prompts : [])
            .filter((prompt) => prompt.id !== currentId)
            .map((prompt) => String(prompt.name || '').trim()));
        if (!occupied.has(base)) return base;
        let index = 1;
        let candidate = `${base}（迁移）`;
        while (occupied.has(candidate)) {
            index += 1;
            candidate = `${base}（迁移 ${index}）`;
        }
        return candidate;
    }

    function migrateLegacyHistorianPromptsFromSchemes(schemes = getPromptSchemes()) {
        const schemePromptIds = new Map();
        const candidates = (Array.isArray(schemes) ? schemes : [])
            .filter((scheme) => scheme && String(scheme.legacyHistorian || '').trim());
        if (!candidates.length) return { changed: false, migratedCount: 0, schemePromptIds };

        const prompts = getHistorianPrompts();
        let changed = false;
        candidates.forEach((scheme) => {
            const content = String(scheme.legacyHistorian || '').trim();
            let prompt = prompts.find((entry) => String(entry.prompt || '').trim() === content) || null;
            if (!prompt) {
                prompt = normalizeHistorianPrompt({
                    id: createHistorianPromptId(),
                    name: createUniqueHistorianPromptName(`${scheme.name || '旧方案'} · 史官破限`, prompts),
                    prompt: content,
                    legacySchemeIds: [scheme.id],
                }, prompts.length);
                prompts.push(prompt);
                changed = true;
            } else if (!prompt.builtin && scheme.id && !(prompt.legacySchemeIds || []).includes(scheme.id)) {
                prompt.legacySchemeIds = [...new Set([...(prompt.legacySchemeIds || []), scheme.id])];
                changed = true;
            }
            if (scheme.id && prompt?.id) schemePromptIds.set(scheme.id, prompt.id);
        });
        if (changed) saveHistorianPrompts(prompts);
        return { changed, migratedCount: schemePromptIds.size, schemePromptIds };
    }

    function ensureHistorianPromptSelectionInitialized(options = {}) {
        const state = getState();
        const globalSelection = getGlobalHistorianPromptSelection();
        const hasLegacySelection = Object.prototype.hasOwnProperty.call(state, 'historianPromptId');
        const hasLegacyInitialization = Object.prototype.hasOwnProperty.call(state, 'historianPromptSelectionInitialized');
        const legacySelectionInitialized = hasLegacyInitialization
            ? state.historianPromptSelectionInitialized === true
            : hasLegacySelection;
        const prompts = getHistorianPrompts();
        let selectedId = globalSelection.id;
        if (!globalSelection.initialized) {
            if (legacySelectionInitialized) {
                const legacySelectedId = String(state.historianPromptId || '').trim();
                selectedId = prompts.some((prompt) => prompt.id === legacySelectedId) ? legacySelectedId : '';
            } else {
                const candidateSchemeIds = [...new Set([
                    String(options.legacySchemeId || '').trim(),
                    String(state.promptPresetId || '').trim(),
                    String(getResolvedPromptSchemeId() || '').trim(),
                ].filter(Boolean))];
                selectedId = candidateSchemeIds
                    .map((schemeId) => options.schemePromptIds?.get?.(schemeId)
                        || prompts.find((prompt) => prompt.legacySchemeIds?.includes(schemeId))?.id
                        || '')
                    .find(Boolean) || '';
                if (!selectedId) {
                    selectedId = String(YuzukiMemory.PromptLibrary?.getDefaultHistorianPromptId?.() || prompts[0]?.id || '');
                }
            }
            saveGlobalHistorianPromptId(selectedId);
        }
        if (hasLegacySelection) delete state.historianPromptId;
        if (hasLegacyInitialization) delete state.historianPromptSelectionInitialized;
        activeHistorianPromptDraft = null;
        return !globalSelection.initialized || hasLegacySelection || hasLegacyInitialization;
    }

    function createCharacterStatusPromptId() {
        return `character_status_prompt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function normalizeCharacterStatusPrompt(rawPrompt, index = 0) {
        if (!rawPrompt || typeof rawPrompt !== 'object') return null;
        return {
            id: String(rawPrompt.id || createCharacterStatusPromptId()),
            name: String(rawPrompt.name || `角色状态提示词 ${String(index + 1).padStart(2, '0')}`).trim(),
            prompt: String(rawPrompt.prompt ?? rawPrompt.content ?? rawPrompt.text ?? ''),
            growthPrompt: String(rawPrompt.growthPrompt ?? rawPrompt.characterGrowthPrompt ?? rawPrompt.taskPrompt ?? ''),
            builtin: rawPrompt.builtin === true,
        };
    }

    function getCharacterStatusPrompts() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(CHARACTER_STATUS_PROMPTS_STORAGE_KEY, [])
                ?? JSON.parse(localStorage.getItem(CHARACTER_STATUS_PROMPTS_STORAGE_KEY) || '[]');
            const source = YuzukiMemory.PromptLibrary?.mergeCharacterStatusPrompts?.(raw)
                || (Array.isArray(raw) ? raw : []);
            const seen = new Set();
            return source.map(normalizeCharacterStatusPrompt).filter((prompt) => {
                if (!prompt || !prompt.id || seen.has(prompt.id)) return false;
                seen.add(prompt.id);
                return true;
            });
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load character status prompts.', error);
            return [];
        }
    }

    function saveCharacterStatusPrompts(prompts) {
        const builtinIds = new Set((YuzukiMemory.PromptLibrary?.getDefaultCharacterStatusPrompts?.() || [])
            .map((prompt) => String(prompt?.id || '').trim())
            .filter(Boolean));
        const seen = new Set();
        const normalized = (Array.isArray(prompts) ? prompts : [])
            .map(normalizeCharacterStatusPrompt)
            .filter((prompt) => {
                if (!prompt || !prompt.id || prompt.builtin || builtinIds.has(prompt.id) || seen.has(prompt.id)) return false;
                seen.add(prompt.id);
                return true;
            });
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(CHARACTER_STATUS_PROMPTS_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(CHARACTER_STATUS_PROMPTS_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function getCurrentCharacterStatusPromptId() {
        return YuzukiMemory.PromptLibrary.resolveCharacterStatusPrompt(getState(), getCharacterStatusPrompts())?.id || '';
    }

    function getActiveCharacterStatusPromptDraft() {
        const selectedId = getCurrentCharacterStatusPromptId();
        if (!selectedId) {
            activeCharacterStatusPromptDraft = null;
            return null;
        }
        if (!activeCharacterStatusPromptDraft || activeCharacterStatusPromptDraft.id !== selectedId) {
            const prompt = getCharacterStatusPrompts().find((entry) => entry.id === selectedId);
            activeCharacterStatusPromptDraft = prompt ? { ...prompt } : null;
        }
        return activeCharacterStatusPromptDraft;
    }

    function updateActiveCharacterStatusPromptField(field, value) {
        const draft = getActiveCharacterStatusPromptDraft();
        if (!draft || !['name', 'prompt', 'growthPrompt'].includes(field)) return;
        draft[field] = String(value ?? '');
    }

    function getCurrentCharacterPromptKeys() {
        const context = getContext() || {};
        if (context.groupId) return [`group:${context.groupId}`];
        const character = Array.isArray(context.characters) ? context.characters[context.characterId] : null;
        const characterId = context.characterId;
        const values = [
            character?.avatar,
            character?.name,
            context.name2,
            context.characterName,
            characterId,
        ];
        return [...new Set(values
            .map((value) => String(value ?? '').trim())
            .filter(Boolean)
            .map((value) => `char:${value}`))];
    }

    function getCurrentCharacterPromptKey() {
        return getCurrentCharacterPromptKeys()[0] || '';
    }

    function getCurrentCharacterPromptLabel() {
        const context = getContext() || {};
        const character = Array.isArray(context.characters) ? context.characters[context.characterId] : null;
        return String(character?.name || context.name2 || context.characterName || '当前角色');
    }

    function getPromptSchemeBindings() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(PROMPT_SCHEME_CHARACTER_BINDINGS_STORAGE_KEY, {})
                ?? JSON.parse(localStorage.getItem(PROMPT_SCHEME_CHARACTER_BINDINGS_STORAGE_KEY) || '{}');
            if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
            return Object.fromEntries(Object.entries(raw)
                .map(([key, value]) => [String(key || ''), String(value || '')])
                .filter(([key, value]) => key && value));
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load prompt scheme bindings.', error);
            return {};
        }
    }

    function savePromptSchemeBindings(bindings) {
        const normalized = Object.fromEntries(Object.entries(bindings || {})
            .map(([key, value]) => [String(key || ''), String(value || '')])
            .filter(([key, value]) => key && value));
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(PROMPT_SCHEME_CHARACTER_BINDINGS_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(PROMPT_SCHEME_CHARACTER_BINDINGS_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function getGlobalPromptSchemeId() {
        return String(YuzukiMemory.GlobalSettings?.get?.(PROMPT_SCHEME_GLOBAL_ACTIVE_STORAGE_KEY, '')
            ?? localStorage.getItem(PROMPT_SCHEME_GLOBAL_ACTIVE_STORAGE_KEY)
            ?? '');
    }

    function saveGlobalPromptSchemeId(schemeId) {
        const normalized = String(schemeId || '');
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(PROMPT_SCHEME_GLOBAL_ACTIVE_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(PROMPT_SCHEME_GLOBAL_ACTIVE_STORAGE_KEY, normalized);
        }
        return normalized;
    }

    function findPromptSchemeById(schemeId) {
        const schemes = getPromptSchemes();
        return schemes.find((scheme) => scheme.id === schemeId) || null;
    }

    function getCharacterPromptSchemeId() {
        const keys = getCurrentCharacterPromptKeys();
        if (!keys.length) return '';
        const bindings = getPromptSchemeBindings();
        const matchedKey = keys.find((key) => findPromptSchemeById(String(bindings[key] || '')));
        if (!matchedKey) return '';
        const schemeId = String(bindings[matchedKey] || '');
        const primaryKey = keys[0];
        if (matchedKey !== primaryKey) {
            const migrated = { ...bindings, [primaryKey]: schemeId };
            keys.slice(1).forEach((key) => delete migrated[key]);
            savePromptSchemeBindings(migrated);
        }
        return schemeId;
    }

    function isCharacterPromptSchemeAutoloadEnabled() {
        return !!getCharacterPromptSchemeId();
    }

    function getFallbackPromptSchemeId() {
        const schemes = getPromptSchemes();
        const globalId = getGlobalPromptSchemeId();
        if (schemes.some((scheme) => scheme.id === globalId)) return globalId;
        return schemes[0]?.id || '';
    }

    function getUnboundPromptSchemeId() {
        return getFallbackPromptSchemeId();
    }

    function getResolvedPromptSchemeId() {
        return getCharacterPromptSchemeId() || getFallbackPromptSchemeId();
    }

    function ensureGlobalPromptSchemeIdFromState() {
        if (getCharacterPromptSchemeId()) return;
        const schemes = getPromptSchemes();
        const globalId = getGlobalPromptSchemeId();
        if (schemes.some((scheme) => scheme.id === globalId)) return;
        const legacyStateId = String(getState().promptPresetId || '');
        const fallbackId = schemes.some((scheme) => scheme.id === legacyStateId)
            ? legacyStateId
            : (schemes[0]?.id || '');
        if (fallbackId) saveGlobalPromptSchemeId(fallbackId);
    }

    function bindPromptSchemeToCurrentCharacter(schemeId) {
        const key = getCurrentCharacterPromptKey();
        if (!key || !findPromptSchemeById(schemeId)) return false;
        savePromptSchemeBindings({
            ...getPromptSchemeBindings(),
            [key]: schemeId,
        });
        return true;
    }

    function unbindPromptSchemeFromCurrentCharacter() {
        const keys = getCurrentCharacterPromptKeys();
        if (!keys.length) return false;
        const bindings = getPromptSchemeBindings();
        keys.forEach((key) => delete bindings[key]);
        savePromptSchemeBindings(bindings);
        return true;
    }

    function cleanupPromptSchemeBindings(deletedSchemeId) {
        const target = String(deletedSchemeId || '');
        if (!target) return;
        const bindings = getPromptSchemeBindings();
        let changed = false;
        Object.entries(bindings).forEach(([key, schemeId]) => {
            if (schemeId === target) {
                delete bindings[key];
                changed = true;
            }
        });
        if (changed) savePromptSchemeBindings(bindings);
    }

    function applyResolvedPromptSchemeToState(options = {}) {
        const state = getState();
        const legacySchemeId = String(state.promptPresetId || '').trim();
        const schemesBeforeMigration = getPromptSchemes();
        const historianMigration = migrateLegacyHistorianPromptsFromSchemes(schemesBeforeMigration);
        if (historianMigration.migratedCount) savePromptSchemes(schemesBeforeMigration);
        ensureGlobalPromptSchemeIdFromState();
        const schemeId = getResolvedPromptSchemeId();
        if (!schemeId) return;
        if (state.promptPresetId !== schemeId) {
            state.promptPresetId = schemeId;
        }
        const historianSelectionChanged = ensureHistorianPromptSelectionInitialized({
            legacySchemeId,
            schemePromptIds: historianMigration.schemePromptIds,
        });
        const visibilityChanged = syncPromptSchemeTableVisibility(schemeId);
        if (options.save !== false || visibilityChanged || historianSelectionChanged) saveState();
        activePromptSchemeDraft = null;
    }

    function syncPromptSchemeTableVisibility(schemeOrId = getResolvedPromptSchemeId()) {
        const scheme = typeof schemeOrId === 'object' ? schemeOrId : findPromptSchemeById(schemeOrId);
        if (!scheme) return false;
        const visibility = normalizePromptSchemeTableVisibility(scheme.tableVisibility);
        const entries = Object.entries(visibility);
        const state = getState();
        let changed = false;
        if (!entries.length) return changed;
        entries.forEach(([tableId, visible]) => {
            const table = getTables().find((entry) => entry.id === tableId);
            if (!table || isFixedTable(tableId)) return;
            const nextHidden = visible === false;
            if (table.hidden === nextHidden) return;
            table.hidden = nextHidden;
            changed = true;
            if (nextHidden && state.activeTableId === tableId) {
                state.activeTableId = getSidebarTables().find((entry) => !entry.hidden)?.id || FIXED_TABLE_ID;
                activeWorkspaceView = 'table';
            }
        });
        return changed;
    }

    function getActivePromptSchemeDraft() {
        if (!activePromptSchemeDraft) {
            const schemes = getPromptSchemes();
            const activeId = getResolvedPromptSchemeId();
            activePromptSchemeDraft = schemes.find((scheme) => scheme.id === activeId) || schemes[0] || createEmptyPromptScheme('');
        }
        return activePromptSchemeDraft;
    }

    function setActivePromptSchemeDraft(scheme) {
        activePromptSchemeDraft = normalizePromptScheme(scheme) || createEmptyPromptScheme(String(scheme?.name || ''));
        return activePromptSchemeDraft;
    }

    function forkBuiltinPromptSchemeDraft(name = '') {
        const draft = getActivePromptSchemeDraft();
        if (!draft.builtin) return draft;
        const fork = setActivePromptSchemeDraft({
            ...draft,
            id: createPromptSchemeId(),
            name: String(name || '').trim() || `${draft.name}（自定义）`,
            builtin: false,
            tableVisibility: captureCurrentTableVisibility(),
            prompts: { ...(draft.prompts || {}) },
            modes: { ...(draft.modes || {}) },
        });
        getState().promptPresetId = fork.id;
        return fork;
    }

    function updateActivePromptSchemeDraftPrompt(promptId, value) {
        let draft = getActivePromptSchemeDraft();
        if (!PROMPT_SCHEME_PROMPT_IDS.includes(promptId)) return draft;
        const nextValue = String(value || '');
        if (draft.builtin && String(draft.prompts?.[promptId] || '') !== nextValue) {
            draft = forkBuiltinPromptSchemeDraft();
        }
        draft.prompts[promptId] = String(value || '');
        return draft;
    }

    function updateActivePromptSchemeMode(sectionId, modeId) {
        const options = PROMPT_SCHEME_MODE_OPTIONS[sectionId] || [];
        if (!options.some((option) => option.id === modeId)) return getActivePromptSchemeDraft();
        let draft = getActivePromptSchemeDraft();
        if (draft.builtin && String(draft.modes?.[sectionId] || '') !== modeId) {
            draft = forkBuiltinPromptSchemeDraft();
        }
        draft.modes = draft.modes || {};
        draft.modes[sectionId] = modeId;
        return draft;
    }

    function getTimedPromptInjectionDraft() {
        if (!activeTimedPromptInjectionDraft) {
            const stored = YuzukiMemory.TimedPromptSettings?.load?.() || {};
            activeTimedPromptInjectionDraft = normalizeTimedPromptInjection(stored);
        }
        return activeTimedPromptInjectionDraft;
    }

    function updateTimedPromptInjectionDraft(updater) {
        const current = normalizeTimedPromptInjection(getTimedPromptInjectionDraft());
        const next = typeof updater === 'function' ? updater(current) : updater;
        activeTimedPromptInjectionDraft = normalizeTimedPromptInjection(next);
        return activeTimedPromptInjectionDraft;
    }

    function saveTimedPromptInjectionSettings(root) {
        const saved = YuzukiMemory.TimedPromptSettings?.save?.(getTimedPromptInjectionDraft())
            || normalizeTimedPromptInjection(getTimedPromptInjectionDraft());
        activeTimedPromptInjectionDraft = normalizeTimedPromptInjection(saved);
        showTimedPromptSaveFeedback(root);
    }

    function normalizeFloatingIconStyle(value) {
        const style = String(value || '').trim();
        return FLOATING_ICON_STYLE_MAP.has(style) ? style : FLOATING_ICON_DEFAULT_STYLE;
    }

    function normalizePluginSettings(rawSettings) {
        const source = rawSettings && typeof rawSettings === 'object' ? rawSettings : {};
        return {
            injectMemoryTable: typeof source.injectMemoryTable === 'boolean' ? source.injectMemoryTable : DEFAULT_PLUGIN_SETTINGS.injectMemoryTable,
            injectVectorMemory: typeof source.injectVectorMemory === 'boolean' ? source.injectVectorMemory : DEFAULT_PLUGIN_SETTINGS.injectVectorMemory,
            enableStoryDirector: typeof source.enableStoryDirector === 'boolean' ? source.enableStoryDirector : DEFAULT_PLUGIN_SETTINGS.enableStoryDirector,
            smartCalculationLinkage: typeof source.smartCalculationLinkage === 'boolean' ? source.smartCalculationLinkage : DEFAULT_PLUGIN_SETTINGS.smartCalculationLinkage,
            hideFloorsEnabled: typeof source.hideFloorsEnabled === 'boolean' ? source.hideFloorsEnabled : DEFAULT_PLUGIN_SETTINGS.hideFloorsEnabled,
            hiddenFloorCount: Math.round(normalizeNumberSetting(source.hiddenFloorCount, 0, 9999, DEFAULT_PLUGIN_SETTINGS.hiddenFloorCount, 0)),
            keepFirstFloorVisible: typeof source.keepFirstFloorVisible === 'boolean' ? source.keepFirstFloorVisible : DEFAULT_PLUGIN_SETTINGS.keepFirstFloorVisible,
            includeCharacterGreetingInTasks: typeof source.includeCharacterGreetingInTasks === 'boolean' ? source.includeCharacterGreetingInTasks : DEFAULT_PLUGIN_SETTINGS.includeCharacterGreetingInTasks,
            mobileWorldInfoSelect2Compat: typeof source.mobileWorldInfoSelect2Compat === 'boolean' ? source.mobileWorldInfoSelect2Compat : DEFAULT_PLUGIN_SETTINGS.mobileWorldInfoSelect2Compat,
            enableFloatingIcon: typeof source.enableFloatingIcon === 'boolean' ? source.enableFloatingIcon : DEFAULT_PLUGIN_SETTINGS.enableFloatingIcon,
            floatingIconStyle: normalizeFloatingIconStyle(source.floatingIconStyle),
            enableFilling: typeof source.enableFilling === 'boolean' ? source.enableFilling : DEFAULT_PLUGIN_SETTINGS.enableFilling,
            fillMode: source.fillMode === 'batch' ? 'batch' : DEFAULT_PLUGIN_SETTINGS.fillMode,
            traceBatchEnabled: typeof source.traceBatchEnabled === 'boolean' ? source.traceBatchEnabled : DEFAULT_PLUGIN_SETTINGS.traceBatchEnabled,
            autoTraceBatchSize: Math.round(normalizeNumberSetting(source.autoTraceBatchSize ?? source.traceBatchSize, 1, 9999, DEFAULT_PLUGIN_SETTINGS.autoTraceBatchSize, 0)),
            traceBatchSize: Math.round(normalizeNumberSetting(source.traceBatchSize, 1, 9999, DEFAULT_PLUGIN_SETTINGS.traceBatchSize, 0)),
            traceBatchDelay: Math.round(normalizeNumberSetting(source.traceBatchDelay, 0, 9999, DEFAULT_PLUGIN_SETTINGS.traceBatchDelay, 0)),
            traceDirectTrigger: true,
            summaryBatchEnabled: typeof source.summaryBatchEnabled === 'boolean' ? source.summaryBatchEnabled : DEFAULT_PLUGIN_SETTINGS.summaryBatchEnabled,
            summaryBatchSize: Math.round(normalizeNumberSetting(source.summaryBatchSize, 1, 9999, DEFAULT_PLUGIN_SETTINGS.summaryBatchSize, 0)),
            traceRunMode: source.traceRunMode === 'silent' ? 'silent' : DEFAULT_PLUGIN_SETTINGS.traceRunMode,
            summaryRunMode: source.summaryRunMode === 'silent' ? 'silent' : DEFAULT_PLUGIN_SETTINGS.summaryRunMode,
        };
    }

    function getPluginSettings() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(PLUGIN_SETTINGS_STORAGE_KEY, {})
                ?? JSON.parse(localStorage.getItem(PLUGIN_SETTINGS_STORAGE_KEY) || '{}');
            return normalizePluginSettings(raw);
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load plugin settings.', error);
            return normalizePluginSettings();
        }
    }

    function savePluginSettings(nextSettings) {
        const normalized = normalizePluginSettings(nextSettings);
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(PLUGIN_SETTINGS_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(PLUGIN_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function updatePluginSetting(key, value) {
        const current = getPluginSettings();
        if (!(key in current)) return current;
        const nextSettings = savePluginSettings({
            ...current,
            [key]: value,
        });
        if (key === 'hideFloorsEnabled' && value === true) {
            updateAutoSummarySetting('hideSummaryFloors', false);
        }
        if (key === 'enableFloatingIcon') {
            syncFloatingIcon();
        }
        if (key === 'floatingIconStyle') {
            updateFloatingIconImage();
        }
        return nextSettings;
    }

    function getStoryDirectorEnabled() {
        const sessionId = getStorage()?.getCurrentSessionId?.() || loadedSessionId;
        const runtimeEnabled = YuzukiMemory.StoryDirectorRuntime?.isStoryDirectorEnabled?.(sessionId);
        if (typeof runtimeEnabled === 'boolean') return runtimeEnabled;
        const storedState = sessionId
            ? getStorage()?.loadState?.(createDefaultState(), sessionId)
            : null;
        return storedState?.storyDirector?.enabled === true;
    }

    function updateStoryDirectorEnabled(value) {
        const enabled = value === true;
        const sessionId = getStorage()?.getCurrentSessionId?.() || loadedSessionId;
        if (!sessionId || getStorage()?.isSessionSwitching?.()) return false;
        const state = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), sessionId));
        if (!state) return false;
        const director = state.storyDirector && typeof state.storyDirector === 'object'
            ? state.storyDirector
            : {};
        if (!enabled) YuzukiMemory.StoryDirectorRuntime?.disableAutomaticPlanning?.('automatic story director disabled');
        state.storyDirector = {
            ...director,
            enabled,
            enabledUpdatedAt: Date.now(),
            pendingCard: String(director.pendingCard || ''),
            source: director.source && typeof director.source === 'object' ? director.source : null,
            status: director.status === 'disabled' ? 'idle' : String(director.status || 'idle'),
            lastError: String(director.lastError || ''),
        };
        const saved = getStorage()?.saveState?.(state, createDefaultState(), sessionId, {
            force: true,
            immediate: true,
            saveOrigin: 'manual',
        }) === true;
        if (!saved) {
            memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
            return false;
        }
        loadedSessionId = sessionId;
        memoryState = state;
        sessionStateReady = true;
        window.dispatchEvent(new CustomEvent('yzm-memory-state-updated', {
            detail: { source: 'story-director-toggle' },
        }));
        return true;
    }

    function saveFillModeSetting(mode) {
        const normalizedMode = mode === 'batch' ? 'batch' : 'realtime';
        updatePluginSetting('fillMode', normalizedMode);
        if (normalizedMode === 'batch') updatePluginSetting('traceBatchEnabled', true);
        return normalizedMode;
    }

    function getActiveFillMode() {
        return getPluginSettings().fillMode === 'batch' ? 'batch' : 'realtime';
    }

    function applyHiddenFloorsFromSettings(options = {}) {
        const settings = getPluginSettings();
        if (!settings.hideFloorsEnabled && !options.force) return;
        void YuzukiMemory.FloorHider?.applyContextLimitHiding?.({
            force: options.force === true,
            keepFloors: settings.hiddenFloorCount,
            keepFirstFloorVisible: settings.keepFirstFloorVisible,
        });
    }

    function applySummaryHiddenFloorsFromSettings(options = {}) {
        const settings = getAutoSummarySettings();
        if (!settings.hideSummaryFloors && !options.force) return;
        void YuzukiMemory.FloorHider?.applySummaryPointerHiding?.({
            force: options.force === true,
            keepFirstFloorVisible: getPluginSettings().keepFirstFloorVisible,
        });
    }

    function getFloatingIconRoot() {
        let root = document.getElementById(FLOATING_ROOT_ID);
        if (root) return root;

        const memoryRoot = document.getElementById(ROOT_ID) || ensureRoot();
        root = document.createElement('div');
        root.id = FLOATING_ROOT_ID;
        root.className = 'yzm-floating-root';
        memoryRoot.appendChild(root);
        return root;
    }

    function getSavedFloatingIconPosition() {
        try {
            const parsed = JSON.parse(localStorage.getItem(FLOATING_POSITION_STORAGE_KEY) || 'null');
            const left = Number(parsed?.left);
            const top = Number(parsed?.top);
            if (!Number.isFinite(left) || !Number.isFinite(top)) return null;
            return { left, top };
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load floating icon position.', error);
            return null;
        }
    }

    function saveFloatingIconPosition(left, top) {
        localStorage.setItem(FLOATING_POSITION_STORAGE_KEY, JSON.stringify({
            left: Math.round(left),
            top: Math.round(top),
        }));
    }

    function getFloatingIconSize(button) {
        const layoutSize = Math.max(Number(button?.offsetWidth) || 0, Number(button?.offsetHeight) || 0);
        if (layoutSize > 0) return layoutSize;
        const rect = button?.getBoundingClientRect?.();
        const measuredSize = Math.max(Number(rect?.width) || 0, Number(rect?.height) || 0);
        if (measuredSize > 0) return measuredSize;
        return isMobileLayout() ? 34 : 52;
    }

    function getFloatingIconEdgeInset() {
        return isMobileLayout() ? 0 : 8;
    }

    function getFloatingIconDefaultMargin() {
        return isMobileLayout() ? 0 : 14;
    }

    function migrateSavedFloatingIconPosition(position, button) {
        if (!position || !isMobileLayout()) return position;
        const viewportWidth = window.visualViewport?.width || window.innerWidth || document.documentElement.clientWidth || 0;
        const viewportHeight = window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || 0;
        const currentSize = Math.max(24, Math.round(getFloatingIconSize(button)));
        const legacyEdgeInset = 8;
        const legacySize = 52;
        const legacyMaxLeft = Math.max(legacyEdgeInset, viewportWidth - legacySize - legacyEdgeInset);
        const legacyMaxTop = Math.max(legacyEdgeInset, viewportHeight - legacySize - legacyEdgeInset);
        const next = { ...position };
        if (Math.abs(next.left - legacyEdgeInset) <= 1) next.left = 0;
        else if (Math.abs(next.left - legacyMaxLeft) <= 1) next.left = Math.max(0, viewportWidth - currentSize);
        if (Math.abs(next.top - legacyEdgeInset) <= 1) next.top = 0;
        else if (Math.abs(next.top - legacyMaxTop) <= 1) next.top = Math.max(0, viewportHeight - currentSize);
        return next;
    }

    function clampFloatingIconPosition(left, top, button = null) {
        const size = Math.max(24, Math.round(getFloatingIconSize(button)));
        const viewportWidth = window.visualViewport?.width || window.innerWidth || document.documentElement.clientWidth || size;
        const viewportHeight = window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || size;
        const minEdge = getFloatingIconEdgeInset();
        const offsetLeft = window.visualViewport?.offsetLeft || 0;
        const offsetTop = window.visualViewport?.offsetTop || 0;
        const minLeft = offsetLeft + minEdge;
        const minTop = offsetTop + minEdge;
        const maxLeft = Math.max(minLeft, offsetLeft + viewportWidth - size - minEdge);
        const maxTop = Math.max(minTop, offsetTop + viewportHeight - size - minEdge);
        return {
            left: Math.max(minLeft, Math.min(maxLeft, Number(left) || 0)),
            top: Math.max(minTop, Math.min(maxTop, Number(top) || 0)),
        };
    }

    function applyFloatingIconPosition(button, left, top, options = {}) {
        if (!button) return;
        const next = clampFloatingIconPosition(left, top, button);
        // Keep the intended position separate from temporary keyboard/pan bounds.
        // Never feed transformed screen measurements back into fixed coordinates.
        if (!options.viewportOnly) {
            button.dataset.yzmFloatingLeft = String(next.left);
            button.dataset.yzmFloatingTop = String(next.top);
        }
        if (button.style.left !== `${next.left}px`) button.style.left = `${next.left}px`;
        if (button.style.top !== `${next.top}px`) button.style.top = `${next.top}px`;
        button.style.right = 'auto';
        button.style.bottom = 'auto';
        if (options.persist) saveFloatingIconPosition(next.left, next.top);
    }

    function positionFloatingIcon(button) {
        const saved = migrateSavedFloatingIconPosition(getSavedFloatingIconPosition(), button);
        if (saved) {
            applyFloatingIconPosition(button, saved.left, saved.top, { persist: false });
            return;
        }

        const size = Math.max(24, Math.round(getFloatingIconSize(button)));
        const margin = getFloatingIconDefaultMargin();
        const viewportWidth = window.visualViewport?.width || window.innerWidth || document.documentElement.clientWidth || size;
        const viewportHeight = window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || size;
        let left = viewportWidth - size - margin;
        const top = Math.round(viewportHeight * 0.72);
        const chatArea = document.querySelector('#sheld') || document.querySelector('#chat');
        if (chatArea) {
            const rect = chatArea.getBoundingClientRect();
            if (rect.width > 0 && rect.right > size && rect.right <= viewportWidth + 1) {
                left = rect.right - size - margin;
            }
        }
        applyFloatingIconPosition(button, left, top, { persist: false });
    }

    function ensureFloatingIconVisible(button) {
        if (!button?.isConnected) return;
        if (button.hidden || isMemoryShellOpen() || YuzukiMemory.CharacterGraphWindow?.isOpen?.() || isStoryDirectorCardOpen()) return;
        if (button.classList.contains('yzm-floating-button-dragging')) return;
        const left = Number(button.dataset.yzmFloatingLeft);
        const top = Number(button.dataset.yzmFloatingTop);
        if (!Number.isFinite(left) || !Number.isFinite(top)) positionFloatingIcon(button);
        else applyFloatingIconPosition(button, left, top, { viewportOnly: true });
    }

    function armShellOpenInteractionGuard(duration = 600) {
        shellOpenInteractionGuardUntil = Date.now() + Math.max(0, Number(duration) || 0);
    }

    function isStoryDirectorCardOpen() {
        return !!activeStoryDirectorCardWindow?.overlay?.isConnected;
    }

    function closeStoryDirectorCard() {
        const controller = activeStoryDirectorCardWindow;
        if (!controller) {
            const host = document.getElementById(GLOBAL_MODAL_ROOT_ID);
            host?.querySelector?.('.yzm-story-director-card-modal')?.remove?.();
            host?.classList?.remove('yzm-story-director-card-host-open');
            return false;
        }
        controller.abortController?.abort?.();
        controller.overlay?.remove?.();
        controller.host?.classList?.remove('yzm-story-director-card-host-open');
        activeStoryDirectorCardWindow = null;
        updateFloatingIconVisibility();
        return true;
    }

    function openStoryDirectorCard() {
        closeStoryDirectorCard();
        YuzukiMemory.CharacterGraphWindow?.close?.();
        const root = ensureRoot();
        const host = getGlobalModalHost(root);
        const initialPages = YuzukiMemory.StoryDirectorRuntime?.getDirectorCardPages?.() || {};
        let activePage = initialPages.next ? 'next' : 'used';
        const current = initialPages[activePage] || null;
        const content = String(current?.content || '').trim();
        const abortController = new AbortController();

        const overlay = document.createElement('div');
        overlay.className = 'yzm-story-director-card-modal';

        const sheet = document.createElement('section');
        sheet.className = 'yzm-story-director-card-sheet';
        sheet.setAttribute('role', 'dialog');
        sheet.setAttribute('aria-modal', 'true');
        sheet.setAttribute('aria-label', '当前轮次导演卡');

        const closeButton = document.createElement('button');
        closeButton.type = 'button';
        closeButton.className = 'yzm-story-director-card-close';
        closeButton.title = '关闭导演卡';
        closeButton.setAttribute('aria-label', closeButton.title);
        closeButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const pageTabs = document.createElement('div');
        pageTabs.className = 'yzm-story-director-card-tabs';
        pageTabs.setAttribute('role', 'tablist');
        const usedTab = document.createElement('button');
        usedTab.type = 'button';
        usedTab.className = 'yzm-story-director-card-tab';
        usedTab.dataset.yzmDirectorPage = 'used';
        usedTab.setAttribute('role', 'tab');
        const usedTabLabel = document.createElement('span');
        usedTabLabel.className = 'yzm-story-director-card-tab-label';
        usedTabLabel.textContent = '本轮已使用';
        const usedTabFloor = document.createElement('span');
        usedTabFloor.className = 'yzm-story-director-card-tab-floor';
        usedTabFloor.hidden = true;
        usedTab.append(usedTabLabel, usedTabFloor);
        const nextTab = document.createElement('button');
        nextTab.type = 'button';
        nextTab.className = 'yzm-story-director-card-tab';
        nextTab.dataset.yzmDirectorPage = 'next';
        nextTab.textContent = '下一轮待用';
        nextTab.setAttribute('role', 'tab');
        pageTabs.append(usedTab, nextTab);

        const body = document.createElement('div');
        body.className = content
            ? 'yzm-story-director-card-content'
            : 'yzm-story-director-card-content yzm-story-director-card-empty';
        body.textContent = content || '当前导演卡尚未生成';

        const editor = document.createElement('textarea');
        editor.className = 'yzm-story-director-card-editor';
        editor.setAttribute('aria-label', '编辑导演卡内容');
        editor.placeholder = '清空内容后保存，可删除当前导演卡';
        editor.spellcheck = false;
        editor.hidden = true;

        const replanButton = document.createElement('button');
        replanButton.type = 'button';
        replanButton.className = 'yzm-story-director-card-replan';
        replanButton.title = '重新剧情规划';
        replanButton.setAttribute('aria-label', replanButton.title);
        replanButton.innerHTML = '<i class="fa-solid fa-clapperboard" aria-hidden="true"></i>';

        const clearButton = document.createElement('button');
        clearButton.type = 'button';
        clearButton.className = 'yzm-story-director-card-clear';
        clearButton.title = '删除当前导演卡';
        clearButton.setAttribute('aria-label', clearButton.title);
        clearButton.innerHTML = '<i class="fa-regular fa-trash-can" aria-hidden="true"></i>';

        const resetButton = document.createElement('button');
        resetButton.type = 'button';
        resetButton.className = 'yzm-story-director-card-reset';
        resetButton.title = '清空剧情规划数据';
        resetButton.setAttribute('aria-label', resetButton.title);
        resetButton.innerHTML = '<i class="fa-solid fa-broom" aria-hidden="true"></i>';

        const editButton = document.createElement('button');
        editButton.type = 'button';
        editButton.className = 'yzm-story-director-card-edit';
        editButton.title = '编辑导演卡';
        editButton.setAttribute('aria-label', editButton.title);
        editButton.innerHTML = '<i class="fa-solid fa-pen" aria-hidden="true"></i>';

        const cancelEditButton = document.createElement('button');
        cancelEditButton.type = 'button';
        cancelEditButton.className = 'yzm-story-director-card-edit-cancel';
        cancelEditButton.title = '取消编辑';
        cancelEditButton.setAttribute('aria-label', cancelEditButton.title);
        cancelEditButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        cancelEditButton.hidden = true;

        const saveEditButton = document.createElement('button');
        saveEditButton.type = 'button';
        saveEditButton.className = 'yzm-story-director-card-edit-save';
        saveEditButton.title = '保存导演卡';
        saveEditButton.setAttribute('aria-label', saveEditButton.title);
        saveEditButton.innerHTML = '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>';
        saveEditButton.hidden = true;

        const actionBar = document.createElement('div');
        actionBar.className = 'yzm-story-director-card-actions';
        actionBar.append(resetButton, clearButton, replanButton, editButton, cancelEditButton, saveEditButton);

        const syncEditSaveButton = () => {
            saveEditButton.disabled = YuzukiMemory.StoryDirectorRuntime?.isRunning?.() === true;
        };

        const setEditing = (editing) => {
            const active = editing === true;
            sheet.classList.toggle('yzm-story-director-card-editing', active);
            body.hidden = active;
            editor.hidden = !active;
            clearButton.hidden = active || clearButton.dataset.yzmAvailable !== 'true';
            resetButton.hidden = active;
            editButton.hidden = active || editButton.dataset.yzmAvailable !== 'true';
            replanButton.hidden = active;
            cancelEditButton.hidden = !active;
            saveEditButton.hidden = !active;
            if (active) {
                syncEditSaveButton();
                editor.focus({ preventScroll: true });
                editor.setSelectionRange(editor.value.length, editor.value.length);
            }
        };

        const syncClearButton = (latest, latestContent) => {
            const canClear = ['pending', 'bound'].includes(latest?.origin)
                && !!latestContent
                && YuzukiMemory.StoryDirectorRuntime?.isRunning?.() !== true;
            clearButton.dataset.yzmAvailable = canClear ? 'true' : 'false';
            clearButton.hidden = sheet.classList.contains('yzm-story-director-card-editing') || !canClear;
            clearButton.disabled = !canClear;
        };

        const syncEditButton = (latest, latestContent) => {
            const available = ['pending', 'bound'].includes(latest?.origin) && !!latestContent;
            editButton.dataset.yzmAvailable = available ? 'true' : 'false';
            editButton.hidden = sheet.classList.contains('yzm-story-director-card-editing') || !available;
            editButton.disabled = !available || YuzukiMemory.StoryDirectorRuntime?.isRunning?.() === true;
            syncEditSaveButton();
        };

        const syncResetButton = () => {
            resetButton.disabled = YuzukiMemory.StoryDirectorRuntime?.isRunning?.() === true;
        };

        const refreshCardContent = () => {
            const pages = YuzukiMemory.StoryDirectorRuntime?.getDirectorCardPages?.() || {};
            const latest = pages[activePage] || null;
            const latestContent = String(latest?.content || '').trim();
            const usedFloor = Number(pages.used?.userIndex);
            const hasUsedFloor = Number.isInteger(usedFloor) && usedFloor >= 0;
            usedTabFloor.hidden = !hasUsedFloor;
            usedTabFloor.textContent = hasUsedFloor ? `#${usedFloor}` : '';
            usedTab.title = hasUsedFloor
                ? `该导演卡随 #${usedFloor} 楼用户消息发送，用于生成其下方回复`
                : '本轮已使用的导演卡';
            usedTab.setAttribute('aria-label', usedTab.title);
            setEditing(false);
            [usedTab, nextTab].forEach((tab) => {
                const page = tab.dataset.yzmDirectorPage;
                const selected = page === activePage;
                tab.classList.toggle('yzm-story-director-card-tab-active', selected);
                tab.setAttribute('aria-selected', selected ? 'true' : 'false');
                tab.classList.toggle('yzm-story-director-card-tab-empty', !pages[page]);
            });
            body.classList.toggle('yzm-story-director-card-empty', !latestContent);
            body.textContent = latestContent || (activePage === 'used' ? '本轮没有已使用的导演卡' : '下一轮导演卡尚未生成');
            syncClearButton(latest, latestContent);
            syncEditButton(latest, latestContent);
            syncResetButton();
            body.scrollTop = 0;
        };

        sheet.append(closeButton, pageTabs, body, editor, actionBar);
        overlay.appendChild(sheet);
        host.appendChild(overlay);
        host.classList.add('yzm-story-director-card-host-open');
        activeStoryDirectorCardWindow = { host, overlay, abortController, syncClearButton, syncEditButton, syncResetButton };
        refreshCardContent();
        updateStoryDirectorActionButton(replanButton, YuzukiMemory.StoryDirectorRuntime?.isRunning?.() === true);

        closeButton.addEventListener('click', closeStoryDirectorCard, { signal: abortController.signal });
        [usedTab, nextTab].forEach((tab) => tab.addEventListener('click', () => {
            if (sheet.classList.contains('yzm-story-director-card-editing')) return;
            activePage = tab.dataset.yzmDirectorPage;
            refreshCardContent();
        }, { signal: abortController.signal }));
        clearButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const result = YuzukiMemory.StoryDirectorRuntime?.updateCurrentDirectorCard?.('', activePage);
            refreshCardContent();
            showTaskToast(
                result?.success ? '导演卡已删除，后续生成不再注入此卡' : String(result?.error || '导演卡删除失败。'),
                result?.success ? 'success' : 'warning',
            );
        }, { signal: abortController.signal });
        resetButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const confirmed = window.confirm(
                '确定清空当前会话的剧情规划数据吗？\n\n将删除 NPC 名册、近期剧情历史、轨道 B 调用历史、已使用导演卡、待用导演卡，以及导演请求查看记录。不会删除正文、表格或总结。',
            );
            if (!confirmed) return;
            const result = YuzukiMemory.StoryDirectorRuntime?.resetCurrentDirectorData?.();
            refreshCardContent();
            showTaskToast(
                result?.success ? '剧情规划数据已清空' : String(result?.error || '剧情规划数据清理失败。'),
                result?.success ? 'success' : 'warning',
            );
        }, { signal: abortController.signal });
        editButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const latest = YuzukiMemory.StoryDirectorRuntime?.getDirectorCardPage?.(activePage);
            const latestContent = String(latest?.content || '').trim();
            if (!latestContent || !['pending', 'bound'].includes(latest?.origin)) {
                refreshCardContent();
                return;
            }
            editor.value = latestContent;
            setEditing(true);
        }, { signal: abortController.signal });
        cancelEditButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            refreshCardContent();
        }, { signal: abortController.signal });
        editor.addEventListener('input', syncEditSaveButton, { signal: abortController.signal });
        saveEditButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const result = YuzukiMemory.StoryDirectorRuntime?.updateCurrentDirectorCard?.(editor.value, activePage);
            if (!result?.success) {
                showTaskToast(String(result?.error || '导演卡保存失败。'), 'warning');
                return;
            }
            refreshCardContent();
            showTaskToast(result.deleted ? '导演卡已删除，后续生成不再注入此卡' : '导演卡已更新', 'success');
        }, { signal: abortController.signal });
        replanButton.addEventListener('click', async (event) => {
            event.preventDefault();
            event.stopPropagation();
            clearButton.disabled = true;
            await runManualStoryDirector(replanButton, activePage);
            if (body.isConnected) refreshCardContent();
        }, { signal: abortController.signal });
        overlay.addEventListener('pointerdown', (event) => {
            if (event.target === overlay) closeStoryDirectorCard();
        }, { signal: abortController.signal });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Enter'
                && (event.ctrlKey || event.metaKey)
                && sheet.classList.contains('yzm-story-director-card-editing')) {
                event.preventDefault();
                saveEditButton.click();
                return;
            }
            if (event.key === 'Escape' && sheet.classList.contains('yzm-story-director-card-editing')) {
                event.preventDefault();
                refreshCardContent();
                return;
            }
            if (event.key === 'Escape') closeStoryDirectorCard();
        }, { signal: abortController.signal });

        updateFloatingIconVisibility();
        window.requestAnimationFrame(() => closeButton.focus?.({ preventScroll: true }));
        return true;
    }

    function bindShellOpenInteractionGuard(root) {
        if (!root || root.dataset.yzmShellOpenGuardBound === 'true') return;
        root.dataset.yzmShellOpenGuardBound = 'true';
        root.addEventListener('click', (event) => {
            if (Date.now() > shellOpenInteractionGuardUntil) return;
            const target = event.target instanceof Element ? event.target : null;
            if (!target?.closest('.yzm-shell')) return;
            event.preventDefault();
            event.stopImmediatePropagation();
        }, true);
    }

    function bindFloatingIconDrag(button) {
        let pointerId = null;
        let startX = 0;
        let startY = 0;
        let startLeft = 0;
        let startTop = 0;
        let moved = false;
        let longPressed = false;
        let longPressTimer = null;
        let graphOpenTimer = null;
        let shellOpenTimer = null;
        let lastTapAt = 0;

        const suppressNativeIconAction = (event) => {
            if (event.cancelable) event.preventDefault();
        };

        // Android Chrome/WebView may open the image action menu before the
        // long-press timer fires. Capture the native gesture at the button.
        button.addEventListener('touchstart', suppressNativeIconAction, { capture: true, passive: false });
        button.addEventListener('contextmenu', suppressNativeIconAction, { capture: true });
        button.addEventListener('dragstart', suppressNativeIconAction, { capture: true });
        button.addEventListener('selectstart', suppressNativeIconAction, { capture: true });

        const cancelLongPress = () => {
            window.clearTimeout(longPressTimer);
            longPressTimer = null;
            button.classList.remove('yzm-floating-button-long-pressing');
        };

        const cancelPendingShellOpen = (resetTap = false) => {
            window.clearTimeout(shellOpenTimer);
            shellOpenTimer = null;
            if (resetTap) lastTapAt = 0;
        };

        const scheduleGraphOpen = () => {
            cancelPendingShellOpen(true);
            window.clearTimeout(graphOpenTimer);
            graphOpenTimer = window.setTimeout(() => {
                graphOpenTimer = null;
                YuzukiMemory.CharacterGraphWindow?.open?.();
            }, 80);
        };

        const scheduleDirectorCardOpen = () => {
            cancelPendingShellOpen(true);
            window.clearTimeout(graphOpenTimer);
            graphOpenTimer = window.setTimeout(() => {
                graphOpenTimer = null;
                openStoryDirectorCard();
            }, 80);
        };

        const finish = (event, cancelled = false) => {
            if (pointerId === null || event.pointerId !== pointerId) return;
            const shouldOpenDirectorCard = !cancelled && !moved && longPressed;
            cancelLongPress();
            if (!cancelled) {
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation?.();
            }
            button.releasePointerCapture?.(pointerId);
            pointerId = null;
            button.classList.remove('yzm-floating-button-dragging');

            if (moved && !cancelled) {
                cancelPendingShellOpen(true);
                applyFloatingIconPosition(button, parseFloat(button.style.left), parseFloat(button.style.top), { persist: true });
            } else if (shouldOpenDirectorCard) {
                scheduleDirectorCardOpen();
            } else if (!cancelled) {
                const now = Date.now();
                if (lastTapAt > 0 && now - lastTapAt <= FLOATING_DOUBLE_TAP_MS) {
                    scheduleGraphOpen();
                } else {
                    lastTapAt = now;
                    cancelPendingShellOpen();
                    shellOpenTimer = window.setTimeout(() => {
                        shellOpenTimer = null;
                        lastTapAt = 0;
                        armShellOpenInteractionGuard();
                        toggleShell(true);
                    }, FLOATING_DOUBLE_TAP_MS);
                }
            } else if (cancelled) {
                cancelPendingShellOpen(true);
            }

            window.setTimeout(() => {
                moved = false;
                longPressed = false;
            }, 40);
        };

        button.addEventListener('pointerdown', (event) => {
            if (event.button !== undefined && event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            if (lastTapAt > 0 && Date.now() - lastTapAt <= FLOATING_DOUBLE_TAP_MS) {
                cancelPendingShellOpen();
            }
            pointerId = event.pointerId;
            startX = event.clientX;
            startY = event.clientY;
            startLeft = parseFloat(button.style.left) || 0;
            startTop = parseFloat(button.style.top) || 0;
            moved = false;
            longPressed = false;
            window.clearTimeout(graphOpenTimer);
            graphOpenTimer = null;
            button.classList.add('yzm-floating-button-dragging');
            button.setPointerCapture?.(pointerId);
            cancelLongPress();
            button.classList.add('yzm-floating-button-long-pressing');
            longPressTimer = window.setTimeout(() => {
                longPressTimer = null;
                if (pointerId === null || moved) return;
                longPressed = true;
                button.classList.remove('yzm-floating-button-long-pressing');
                button.classList.add('yzm-floating-button-long-pressed');
                window.setTimeout(() => button.classList.remove('yzm-floating-button-long-pressed'), 180);
                navigator.vibrate?.(24);
            }, FLOATING_LONG_PRESS_MS);
        });

        button.addEventListener('pointermove', (event) => {
            if (pointerId === null || event.pointerId !== pointerId) return;
            const deltaX = event.clientX - startX;
            const deltaY = event.clientY - startY;
            if (!moved && Math.hypot(deltaX, deltaY) > 8) {
                moved = true;
                cancelLongPress();
                cancelPendingShellOpen(true);
            }
            if (!moved) return;
            event.preventDefault();
            applyFloatingIconPosition(button, startLeft + deltaX, startTop + deltaY, { persist: false });
        });

        button.addEventListener('pointerup', (event) => finish(event));
        button.addEventListener('pointercancel', (event) => finish(event, true));
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopImmediatePropagation();
        });
    }

    function isMemoryShellOpen() {
        const shell = document.getElementById(ROOT_ID)?.querySelector('.yzm-shell');
        return isMemoryShellElementOpen(shell);
    }

    function ensureStoryDirectorProgressIndicator(root = ensureRoot()) {
        let indicator = document.getElementById(STORY_DIRECTOR_PROGRESS_ID);
        if (indicator) return indicator;

        indicator = document.createElement('div');
        indicator.id = STORY_DIRECTOR_PROGRESS_ID;
        indicator.className = 'yzm-story-director-progress';
        indicator.hidden = true;
        indicator.setAttribute('role', 'status');
        indicator.setAttribute('aria-live', 'polite');
        indicator.setAttribute('aria-atomic', 'true');
        indicator.setAttribute('aria-label', '正在剧情规划，请稍候');

        const spinner = document.createElement('span');
        spinner.className = 'yzm-story-director-progress-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        spinner.innerHTML = '<i class="fa-solid fa-clapperboard"></i>';

        const label = document.createElement('span');
        label.className = 'yzm-story-director-progress-label';
        label.textContent = '正在剧情规划';

        const dots = document.createElement('span');
        dots.className = 'yzm-story-director-progress-dots';
        dots.setAttribute('aria-hidden', 'true');
        dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));

        indicator.append(spinner, label, dots);
        root.appendChild(indicator);
        return indicator;
    }

    function positionStoryDirectorProgressIndicator(indicator = document.getElementById(STORY_DIRECTOR_PROGRESS_ID)) {
        if (!indicator?.isConnected) return false;

        const viewport = window.visualViewport;
        const viewportHeight = Number(viewport?.height)
            || window.innerHeight
            || document.documentElement.clientHeight
            || 0;
        const viewportWidth = Number(viewport?.width)
            || window.innerWidth
            || document.documentElement.clientWidth
            || 0;
        const offsetTop = Number.isFinite(Number(viewport?.offsetTop)) ? Number(viewport.offsetTop) : 0;
        const offsetLeft = Number.isFinite(Number(viewport?.offsetLeft)) ? Number(viewport.offsetLeft) : 0;
        const layoutWidth = window.innerWidth || document.documentElement.clientWidth || viewportWidth;
        const rightOffset = Math.max(0, layoutWidth - (offsetLeft + viewportWidth));

        indicator.style.setProperty(
            '--yzm-story-director-progress-center-y',
            `${Math.max(0, offsetTop + viewportHeight / 2)}px`,
        );
        indicator.style.setProperty(
            '--yzm-story-director-progress-right-offset',
            `${rightOffset}px`,
        );
        return true;
    }

    function updateStoryDirectorProgressIndicator(running = YuzukiMemory.StoryDirectorRuntime?.isRunning?.() === true) {
        const root = document.getElementById(ROOT_ID);
        if (!root) return false;
        const indicator = ensureStoryDirectorProgressIndicator(root);
        const visible = running === true;
        if (visible) positionStoryDirectorProgressIndicator(indicator);
        indicator.hidden = !visible;
        indicator.setAttribute('aria-hidden', String(!visible));
        return visible;
    }

    function updateFloatingIconVisibility() {
        const button = document.getElementById(FLOATING_BUTTON_ID);
        if (!button) return;
        const wasHidden = button.hidden;
        const shouldHide = isMemoryShellOpen() || YuzukiMemory.CharacterGraphWindow?.isOpen?.() || isStoryDirectorCardOpen();
        button.hidden = shouldHide;
        button.setAttribute('aria-hidden', String(shouldHide));
        if (shouldHide) return;
        if (wasHidden) {
            positionFloatingIcon(button);
            return;
        }
        ensureFloatingIconVisible(button);
    }

    function getFloatingIconStyleMeta(styleId = getPluginSettings().floatingIconStyle) {
        return FLOATING_ICON_STYLE_MAP.get(normalizeFloatingIconStyle(styleId))
            || FLOATING_ICON_STYLE_MAP.get(FLOATING_ICON_DEFAULT_STYLE);
    }

    function updateFloatingIconImage(button = document.getElementById(FLOATING_BUTTON_ID)) {
        const image = button?.querySelector?.('.yzm-floating-button-image');
        if (!image) return;
        const style = getFloatingIconStyleMeta();
        image.src = new URL(style.file, YuzukiMemory.baseUrl || './').href;
        button.dataset.yzmFloatingCurrentStyle = style.id;
    }

    function createFloatingIconButton() {
        const button = document.createElement('button');
        button.id = FLOATING_BUTTON_ID;
        button.type = 'button';
        button.className = 'yzm-floating-button';
        button.title = '点击打开记忆，双击打开角色图谱，长按查看导演卡';
        button.setAttribute('aria-label', '点击打开记忆，双击打开角色图谱，长按查看导演卡');

        const icon = document.createElement('img');
        icon.className = 'yzm-floating-button-image';
        icon.alt = '';
        icon.draggable = false;
        icon.setAttribute('aria-hidden', 'true');

        button.appendChild(icon);
        updateFloatingIconImage(button);
        bindFloatingIconDrag(button);
        return button;
    }

    function mountFloatingIcon() {
        const root = getFloatingIconRoot();
        let button = document.getElementById(FLOATING_BUTTON_ID);
        if (!button) {
            button = createFloatingIconButton();
            root.appendChild(button);
            positionFloatingIcon(button);
        } else if (button.parentElement !== root) {
            root.appendChild(button);
        }
        updateFloatingIconImage(button);

        if (!floatingResizeController) {
            floatingResizeController = new AbortController();
            const reposition = () => {
                window.clearTimeout(floatingResizeTimer);
                floatingResizeTimer = window.setTimeout(() => {
                    floatingResizeTimer = null;
                    ensureFloatingIconVisible(button);
                }, 120);
            };
            window.addEventListener('resize', reposition, { passive: true, signal: floatingResizeController.signal });
            window.visualViewport?.addEventListener?.('resize', reposition, { passive: true, signal: floatingResizeController.signal });
            window.visualViewport?.addEventListener?.('scroll', reposition, { passive: true, signal: floatingResizeController.signal });
        }

        window.clearInterval(floatingVisibilityTimer);
        floatingVisibilityTimer = window.setInterval(() => ensureFloatingIconVisible(button), 3000);
        updateFloatingIconVisibility();
    }

    function unmountFloatingIcon() {
        window.clearTimeout(floatingResizeTimer);
        floatingResizeTimer = null;
        floatingResizeController?.abort?.();
        floatingResizeController = null;
        window.clearInterval(floatingVisibilityTimer);
        floatingVisibilityTimer = null;
        document.getElementById(FLOATING_BUTTON_ID)?.remove();
        const root = document.getElementById(FLOATING_ROOT_ID);
        if (root && !root.childElementCount) root.remove();
    }

    function syncFloatingIcon() {
        if (getPluginSettings().enableFloatingIcon) {
            mountFloatingIcon();
        } else {
            unmountFloatingIcon();
        }
    }

    function normalizeAutoSummarySettings(rawSettings) {
        const source = rawSettings && typeof rawSettings === 'object' ? rawSettings : {};
        const normalized = {
            summaryEnabled: typeof source.summaryEnabled === 'boolean' ? source.summaryEnabled : DEFAULT_AUTO_SUMMARY_SETTINGS.summaryEnabled,
            summaryEvery: Math.round(normalizeNumberSetting(source.summaryEvery, 1, 9999, DEFAULT_AUTO_SUMMARY_SETTINGS.summaryEvery, 0)),
            historyEnabled: typeof source.historyEnabled === 'boolean' ? source.historyEnabled : DEFAULT_AUTO_SUMMARY_SETTINGS.historyEnabled,
            historyEvery: Math.round(normalizeNumberSetting(source.historyEvery, 1, 9999, DEFAULT_AUTO_SUMMARY_SETTINGS.historyEvery, 0)),
            summaryDelay: Math.round(normalizeNumberSetting(source.summaryDelay, 0, 9999, DEFAULT_AUTO_SUMMARY_SETTINGS.summaryDelay, 0)),
            historyDelay: Math.round(normalizeNumberSetting(source.historyDelay, 0, 9999, DEFAULT_AUTO_SUMMARY_SETTINGS.historyDelay, 0)),
            directTrigger: typeof source.directTrigger === 'boolean' ? source.directTrigger : DEFAULT_AUTO_SUMMARY_SETTINGS.directTrigger,
            autoSave: typeof source.autoSave === 'boolean' ? source.autoSave : DEFAULT_AUTO_SUMMARY_SETTINGS.autoSave,
            autoVectorizeAfterHistory: typeof source.autoVectorizeAfterHistory === 'boolean' ? source.autoVectorizeAfterHistory : DEFAULT_AUTO_SUMMARY_SETTINGS.autoVectorizeAfterHistory,
            autoSyncSummaryWorldbook: typeof source.autoSyncSummaryWorldbook === 'boolean' ? source.autoSyncSummaryWorldbook : DEFAULT_AUTO_SUMMARY_SETTINGS.autoSyncSummaryWorldbook,
            hideSummaryFloors: typeof source.hideSummaryFloors === 'boolean' ? source.hideSummaryFloors : DEFAULT_AUTO_SUMMARY_SETTINGS.hideSummaryFloors,
        };
        if (normalized.autoVectorizeAfterHistory && normalized.autoSyncSummaryWorldbook) {
            normalized.autoSyncSummaryWorldbook = false;
        }
        return normalized;
    }

    function getAutoSummarySettings() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(AUTO_SUMMARY_SETTINGS_STORAGE_KEY, {})
                ?? JSON.parse(localStorage.getItem(AUTO_SUMMARY_SETTINGS_STORAGE_KEY) || '{}');
            return normalizeAutoSummarySettings(raw);
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load auto summary settings.', error);
            return normalizeAutoSummarySettings();
        }
    }

    function saveAutoSummarySettings(nextSettings) {
        const normalized = normalizeAutoSummarySettings(nextSettings);
        if (YuzukiMemory.GlobalSettings?.set) {
            YuzukiMemory.GlobalSettings.set(AUTO_SUMMARY_SETTINGS_STORAGE_KEY, normalized);
        } else {
            localStorage.setItem(AUTO_SUMMARY_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
        }
        return normalized;
    }

    function updateAutoSummarySetting(key, value) {
        const current = getAutoSummarySettings();
        if (!(key in current)) return current;
        const linkedSettings = key === 'autoVectorizeAfterHistory' && value === true
            ? { autoSyncSummaryWorldbook: false }
            : key === 'autoSyncSummaryWorldbook' && value === true
                ? { autoVectorizeAfterHistory: false }
                : {};
        const nextSettings = saveAutoSummarySettings({
            ...current,
            ...linkedSettings,
            [key]: value,
        });
        if (key === 'hideSummaryFloors' && value === true) {
            updatePluginSetting('hideFloorsEnabled', false);
        }
        return nextSettings;
    }

    function resetAutoSummarySettings() {
        if (YuzukiMemory.GlobalSettings?.remove) {
            YuzukiMemory.GlobalSettings.remove(AUTO_SUMMARY_SETTINGS_STORAGE_KEY);
        } else {
            localStorage.removeItem(AUTO_SUMMARY_SETTINGS_STORAGE_KEY);
        }
        return getAutoSummarySettings();
    }

    function createRecord(table) {
        return {
            id: `record_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            hidden: false,
            ...(['memory_summary', 'plot_summary'].includes(table?.id) ? { floorScope: getCurrentFloorScope() } : {}),
            values: Object.fromEntries((table?.columns || []).map((column) => [cleanColumnName(column), ''])),
        };
    }

    function createEmptyRecordForTable(table) {
        const record = createRecord(table);
        const primaryColumn = getPrimaryColumn(table);
        const nextIndex = getRecords(table.id).length + 1;
        record.values[primaryColumn] = `${primaryColumn}${nextIndex}`;
        return record;
    }

    function createSummaryRecord(table, kind) {
        const record = createRecord(table);
        const primaryColumn = getPrimaryColumn(table);
        record.values[primaryColumn] = getNextSummaryTitle(table, kind);
        if (kind === 'branch' && Object.prototype.hasOwnProperty.call(record.values, '核心角色')) record.values['核心角色'] = '';
        return record;
    }

    function getPlotSummaryRecord(options = {}) {
        const table = getTables().find((entry) => entry.id === 'plot_summary');
        if (!table) return null;

        const records = getRecords(table.id);
        let record = records[0] || null;
        if (!record) {
            record = createRecord(table);
            records.push(record);
        }

        const mergeValues = (field) => records
            .map((entry) => getRecordValue(entry, field).trim())
            .filter(Boolean)
            .filter((value, index, values) => values.indexOf(value) === index)
            .join('\n');

        record.values = record.values && typeof record.values === 'object' ? record.values : {};
        record.values['主线'] = mergeValues('主线');
        record.values['支线'] = mergeValues('支线');

        if (records.length > 1) {
            getState().records[table.id] = [record];
        }

        if (!getActiveRecordId(table.id) || getActiveRecordId(table.id) !== record.id) {
            getState().activeRecordIds = getState().activeRecordIds && typeof getState().activeRecordIds === 'object' ? getState().activeRecordIds : {};
            getState().activeRecordIds[table.id] = record.id;
        }

        if (options.save !== false) saveState();
        return record;
    }

    function deleteRecordById(root, tableId, recordId) {
        const table = getTables().find((entry) => entry.id === tableId);
        if (!table || !recordId) return;

        const records = getRecords(table.id);
        const nextRecords = records.filter((record) => record.id !== recordId);
        getState().records[table.id] = nextRecords;
        if (getActiveRecordId(table.id) === recordId) {
            setActiveRecordId(table.id, nextRecords.find((record) => !record.hidden)?.id || '');
        }
        if (!persistStateOrReload(root, '当前会话尚未就绪，删除记录未保存。', {
            tableId: table.id,
            recordId,
            exists: false,
        })) return;
        closeRecordActionMenu(root);
        setMobileDetailOpen(root, false);
        renderWorkspaceList(root);
        renderTableWorkspace(root);
        bindPanelInteractions(root);
    }

    function saveState(options = {}) {
        const currentSessionId = getStorage()?.getCurrentSessionId?.() || loadedSessionId;
        if (currentSessionId && (!loadedSessionId || (loadedSessionId !== currentSessionId && !getStorage()?.isSessionSwitching?.()))) {
            loadedSessionId = currentSessionId;
        }
        getStorage()?.sortSummaryRecordsInState?.(getState());
        return !!getStorage()?.saveState?.(getState(), createDefaultState(), loadedSessionId, options);
    }

    function getStoredRecord(tableId, recordId) {
        const storedState = getStorage()?.loadState?.(createDefaultState(), loadedSessionId);
        const records = Array.isArray(storedState?.records?.[tableId]) ? storedState.records[tableId] : [];
        return records.find((record) => String(record?.id || '') === String(recordId || '')) || null;
    }

    function valuesMatchStoredRecord(record, expectedValues) {
        if (!expectedValues || typeof expectedValues !== 'object') return true;
        const storedValues = record?.values && typeof record.values === 'object' ? record.values : {};
        return Object.entries(expectedValues).every(([key, value]) => String(storedValues[key] ?? '') === String(value ?? ''));
    }

    function dispatchManualStateUpdated(detail = {}) {
        const manualEditedAt = YuzukiMemory.BranchSnapshot?.markManualEdit?.() || Date.now();
        YuzukiMemory.BranchSnapshot?.captureCurrentStateSnapshot?.(getState(), { sessionId: loadedSessionId, timestamp: manualEditedAt });
        window.dispatchEvent(new CustomEvent('yzm-memory-state-updated', {
            detail: {
                source: 'manual',
                ...detail,
            },
        }));
    }

    function persistStateOrReload(root, message, verify = {}) {
        const saved = saveState({ force: true });
        if (saved) {
            if (!verify.tableId || !verify.recordId) {
                dispatchManualStateUpdated({ tableId: verify.tableId || '', recordId: verify.recordId || '' });
                return true;
            }
            const storedRecord = getStoredRecord(verify.tableId, verify.recordId);
            const shouldExist = verify.exists !== false;
            const verified = shouldExist
                ? !!storedRecord && valuesMatchStoredRecord(storedRecord, verify.values)
                : !storedRecord;
            const debugInfo = getStorage()?.getDebugInfo?.(loadedSessionId, createDefaultState());
            console.log('[yuzuki-Memory] Record save verification.', {
                saved,
                verified,
                loadedSessionId,
                currentSessionId: getStorage()?.getCurrentSessionId?.() || '',
                tableId: verify.tableId,
                recordId: verify.recordId,
                expectedValues: verify.values || null,
                storedValues: storedRecord?.values || null,
                storage: debugInfo || null,
            });
            if (verified) {
                dispatchManualStateUpdated({
                    tableId: verify.tableId,
                    recordId: verify.recordId,
                    exists: shouldExist,
                });
                return true;
            }
        }

        console.warn('[yuzuki-Memory] Record save verification failed.', {
            saved,
            loadedSessionId,
            currentSessionId: getStorage()?.getCurrentSessionId?.() || '',
            verify,
            storage: getStorage()?.getDebugInfo?.(loadedSessionId, createDefaultState()) || null,
        });
        if (message) window.alert(message);
        memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
        if (root) {
            renderWorkspaceList(root);
            renderTableWorkspace(root);
            bindPanelInteractions(root);
        }
        return false;
    }

    function closeMoreMenu(root) {
        const moreButton = root.querySelector('.yzm-top-more-button');
        const moreMenu = root.querySelector('.yzm-top-more-menu');
        if (!moreButton || !moreMenu) return;

        moreMenu.hidden = true;
        moreButton.setAttribute('aria-expanded', 'false');
    }

    function resetCurrentChatState(root) {
        if (!window.confirm('确定重置当前会话的所有表格结构和记录吗？')) return;

        memoryState = prepareLoadedState(createDefaultState());
        if (saveState({ force: true })) {
            dispatchManualStateUpdated({ source: 'reset-state' });
        }
        refreshActiveWorkspace(root);
        closeMoreMenu(root);
    }

    function cleanupMemoryCache(root) {
        const storage = getStorage();
        if (!storage?.cleanupMemoryCache) {
            window.alert('存储模块尚未加载，暂时无法清理缓存。');
            return;
        }
        if (!window.confirm('确定清理插件本地缓存吗？\n\n将清理旧聊天缓存和分支快照，当前聊天记忆会先保存到酒馆聊天元数据中。不会删除 API 预设、提示词方案或全局设置。')) return;

        saveState({ force: true, immediate: true });
        const result = storage.cleanupMemoryCache({ keepCurrent: false });
        closeMoreMenu(root);
        if (typeof toastr !== 'undefined') {
            toastr.success(`已清理 ${result.cleaned || 0} 项本地缓存。`, '柚月记忆', { timeOut: 3000 });
        } else {
            window.alert(`已清理 ${result.cleaned || 0} 项本地缓存。`);
        }
    }

    function showMemoryIoMessage(message, type = 'success') {
        if (typeof toastr !== 'undefined') {
            const fn = typeof toastr[type] === 'function' ? toastr[type] : toastr.info;
            fn.call(toastr, message, '柚月记忆', { timeOut: 3000 });
            return;
        }
        window.alert(message);
    }

    function exportCurrentMemoryTables(root) {
        const memoryIo = YuzukiMemory.MemoryIO;
        if (!memoryIo?.downloadBackup) {
            window.alert('导入导出模块尚未加载。');
            return;
        }
        const state = getState();
        const stats = memoryIo.getStats?.(state) || {};
        memoryIo.downloadBackup(state, 'yuzuki_memory_tables');
        closeMoreMenu(root);
        showMemoryIoMessage(`已导出 ${stats.tableCount || 0} 张表、${stats.recordCount || 0} 条记录。`);
    }

    async function importCurrentMemoryTables(root, file) {
        const memoryIo = YuzukiMemory.MemoryIO;
        if (!memoryIo?.parseFile || !memoryIo?.importIntoState) {
            window.alert('导入导出模块尚未加载。');
            return;
        }
        if (!file) return;
        if (!window.confirm('导入会覆盖当前聊天的所有记忆表格和总结内容，不会导入向量化书库。确定继续吗？')) return;

        try {
            const raw = await memoryIo.parseFile(file);
            const nextState = memoryIo.importIntoState(getState(), raw);
            const stats = memoryIo.getStats?.(nextState) || {};
            memoryState = prepareLoadedState(nextState);
            YuzukiMemory.FloorLedger?.rebaseState?.(memoryState, { reason: 'import' });
            loadedSessionId = getStorage()?.getCurrentSessionId?.() || loadedSessionId;
            if (!saveState({ force: true, immediate: true })) {
                memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
                window.alert('当前会话尚未就绪，导入结果未保存。');
                return;
            }
            dispatchManualStateUpdated({ source: 'import', tableId: nextState.activeTableId || '' });
            closeRecordActionMenu(root);
            setMobileDetailOpen(root, false);
            activeWorkspaceView = 'table';
            refreshActiveWorkspace(root);
            closeMoreMenu(root);
            showMemoryIoMessage(`导入完成：${stats.tableCount || 0} 张表、${stats.recordCount || 0} 条记录。`);
        } catch (error) {
            window.alert(`导入失败：${error?.message || error}`);
        }
    }

    function openMemoryImportPicker(root) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,.txt,application/json,text/plain';
        input.style.display = 'none';
        input.addEventListener('change', () => {
            const file = input.files?.[0] || null;
            input.remove();
            importCurrentMemoryTables(root, file);
        }, { once: true });
        document.body.appendChild(input);
        input.click();
    }

    function resetManualPointers(options = {}) {
        const state = getState();
        state.settings = state.settings && typeof state.settings === 'object' ? state.settings : {};
        const current = getManualPointerSettings();
        state.settings.manualPointers = {
            ...current,
            ...(options.trace ? { trace: 0, tracePostponeUntil: 0 } : {}),
            ...(options.summary ? {
                summary: 0,
                summaryPostponeUntil: 0,
                historySummary: 0,
                historySummaryPostponeUntil: 0,
            } : {}),
        };
    }

    function clearRecordContent(root, mode) {
        const state = getState();
        state.records = state.records && typeof state.records === 'object' ? state.records : {};
        state.activeRecordIds = state.activeRecordIds && typeof state.activeRecordIds === 'object' ? state.activeRecordIds : {};
        const activeTable = getActiveTable();

        if (mode === 'current') {
            if (!activeTable) return false;
            state.records[activeTable.id] = [];
            delete state.activeRecordIds[activeTable.id];
        } else if (mode === 'without-summary') {
            getTables().forEach((table) => {
                if (table.id === 'memory_summary') return;
                state.records[table.id] = [];
                delete state.activeRecordIds[table.id];
            });
            resetManualPointers({ trace: true });
        } else if (mode === 'all') {
            getTables().forEach((table) => {
                state.records[table.id] = [];
            });
            state.activeRecordIds = {};
            resetManualPointers({ trace: true, summary: true });
        } else {
            return false;
        }

        YuzukiMemory.FloorLedger?.rebaseState?.(state, { reason: `clear-table:${mode}` });

        const saved = saveState({ force: true });
        if (!saved) {
            window.alert('当前会话尚未就绪，清表操作未保存。');
            memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
            return false;
        }

        YuzukiMemory.BranchSnapshot?.resetSnapshotHistory?.(getState(), {
            sessionId: loadedSessionId,
            reason: `clear-table:${mode}`,
        });

        closeRecordActionMenu(root);
        setMobileDetailOpen(root, false);
        dispatchManualStateUpdated({ source: 'clear-table', mode });
        refreshActiveWorkspace(root);
        return true;
    }

    function createClearTableOption(mode, iconClassName, titleText, descText, danger = false) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = danger ? 'yzm-clear-option yzm-clear-option-danger' : 'yzm-clear-option';
        button.dataset.yzmClearMode = mode;

        const icon = createIconNode(iconClassName, 'yzm-clear-option-icon');
        const text = document.createElement('span');
        text.className = 'yzm-clear-option-text';
        const title = document.createElement('strong');
        title.textContent = titleText;
        const desc = document.createElement('small');
        desc.textContent = descText;
        text.append(title, desc);

        button.append(icon, text);
        return button;
    }

    function openClearTableDialog(root) {
        const table = getActiveTable();
        if (!table) return;

        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-clear-table-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-clear-table-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-clear-table-dialog';
        dialog.setAttribute('aria-label', '清表选项');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = '清表选项';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭清表选项');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const options = document.createElement('div');
        options.className = 'yzm-clear-options';
        options.append(
            createClearTableOption('current', 'fa-regular fa-trash-can', `清理当前表：${table.name}`, '只清理当前表的所有内容，不清理追溯或总结进度指针。'),
            createClearTableOption('without-summary', 'fa-solid fa-eraser', '清理非总结内容', '清理所有非总结表的内容，并将追溯进度指针归零。'),
            createClearTableOption('all', 'fa-solid fa-triangle-exclamation', '清理全部内容', '清理所有表内容，包括总结，并将追溯和总结进度全部归零。', true)
        );

        const hint = document.createElement('div');
        hint.className = 'yzm-structure-hint';
        hint.textContent = '清表只作用于当前会话窗口，不会影响其他会话，也不会写入全局配置。';

        dialog.append(header, options, hint);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => {
            removePluginElement(overlay);
        };
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => {
            event.stopPropagation();
            const target = event.target instanceof Element ? event.target : null;
            const option = target?.closest('[data-yzm-clear-mode]');
            if (!option) return;
            if (clearRecordContent(root, option.dataset.yzmClearMode)) closeModal();
        });
    }

    function openDeleteFloorRangeDialog(root) {
        const table = getActiveTable();
        if (!['memory_summary', 'plot_summary'].includes(table?.id)) return;
        const sessionId = loadedSessionId;
        const floorScope = getCurrentFloorScope();
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-delete-floor-range-modal');
        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-delete-floor-range-modal';
        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-clear-table-dialog';
        dialog.setAttribute('aria-label', '按楼层范围删除');
        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = `按楼层范围删除 · ${table.name}`;
        const close = createButton('×', 'yzm-structure-close');
        close.setAttribute('aria-label', '关闭按楼层范围删除');
        header.append(title, close);
        const field = createRecordInput('楼层范围', '', false, { placeholder: '例如 40-60' });
        field.classList.add('yzm-record-field-wide');
        const fields = document.createElement('div');
        fields.className = 'yzm-record-fields';
        fields.appendChild(field);
        const input = field.querySelector('input');
        const hint = document.createElement('p');
        hint.className = 'yzm-structure-hint';
        hint.textContent = '删除当前表、本篇中完整落在输入区域内的主线和支线内容。例如输入 200-300，会删除 220-280，但保留跨出边界的 180-220 和 280-320。删除后重 Roll、Swipe 不会恢复旧内容。';
        const feedback = document.createElement('p');
        feedback.className = 'yzm-structure-hint';
        feedback.setAttribute('role', 'status');
        feedback.setAttribute('aria-live', 'polite');
        feedback.hidden = true;
        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions';
        const cancel = createButton('取消', 'yzm-api-button');
        const remove = createButton('删除区域内内容', 'yzm-api-button yzm-api-button-danger');
        actions.append(cancel, remove);
        dialog.append(header, fields, hint, feedback, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);
        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        cancel.onclick = closeModal;
        overlay.addEventListener('click', (event) => { if (event.target === overlay) closeModal(); });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        remove.addEventListener('click', () => {
            const fail = (message) => { feedback.textContent = message; feedback.hidden = false; };
            if (!isSessionStateReady() || sessionId !== loadedSessionId) {
                fail('聊天会话已切换或尚未就绪，请关闭后重新打开。');
                return;
            }
            if (taskRunnerBusy || YuzukiMemory.TaskRunner?.isForegroundGenerationBusy?.()
                || YuzukiMemory.TaskRunner?.isBackgroundWorkPending?.()) {
                fail('当前正在生成或处理记忆任务，请等待完成后删除。');
                return;
            }
            const result = YuzukiMemory.TaskRunner?.deleteContentByExactFloorRange?.(
                getState(), table.id, input.value, { floorScope }
            );
            if (!result?.success) {
                fail(result?.error || '删除模块尚未加载，请刷新后重试。');
                return;
            }
            if (!saveState({ force: true, immediate: true, saveOrigin: 'manual' })) {
                memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), sessionId));
                fail('删除结果保存失败，请重试。');
                return;
            }
            dispatchManualStateUpdated({ source: 'delete-floor-range', tableId: table.id, count: result.count });
            if (table.id === 'memory_summary') YuzukiMemory.TaskRunner?.scheduleSummaryDeletionSync?.();
            closeModal();
            closeRecordActionMenu(root);
            refreshActiveWorkspace(root);
            showMemoryIoMessage(`已删除 ${result.count} 条${table.name}内容（楼层 ${result.range.start}-${result.range.end}）。`);
        });
        input.focus();
    }

    function clearSidebarActionActive(root) {
        root.querySelectorAll('.yzm-sidebar-action-active').forEach((node) => {
            node.classList.remove('yzm-sidebar-action-active');
        });
    }

    function setActiveTable(tableId) {
        const table = getTables().find((entry) => entry.id === tableId);
        if (!table) return;

        getState().activeTableId = table.id;
        saveState();
    }

    function isPluginTextControl(element) {
        if (!(element instanceof Element)) return false;
        return element.matches(TEXT_CONTROL_SELECTOR);
    }

    function preparePluginTextControl(element) {
        if (!isPluginTextControl(element)) return element;
        element.setAttribute('autocomplete', 'off');
        element.setAttribute('autocorrect', 'off');
        element.setAttribute('autocapitalize', 'off');
        element.setAttribute('spellcheck', 'false');
        element.dataset.yzmNoAutocomplete = 'true';
        if ('autocomplete' in element) element.autocomplete = 'off';
        if ('autocapitalize' in element) element.autocapitalize = 'off';
        if ('spellcheck' in element) element.spellcheck = false;
        return element;
    }

    function preparePluginTextControls(container) {
        if (!(container instanceof Element)) return;
        if (isPluginTextControl(container)) preparePluginTextControl(container);
        container.querySelectorAll(TEXT_CONTROL_SELECTOR).forEach(preparePluginTextControl);
    }

    function bindPluginTextControlIsolation(container) {
        if (!(container instanceof Element) || container.dataset.yzmTextControlIsolationBound === 'true') return;
        container.dataset.yzmTextControlIsolationBound = 'true';
        preparePluginTextControls(container);
        container.addEventListener('focusin', (event) => {
            const target = event.target instanceof Element ? event.target : null;
            preparePluginTextControl(target);
        }, true);
        container.addEventListener('pointerdown', (event) => {
            const target = event.target instanceof Element ? event.target : null;
            if (!target) return;
            if (
                target.closest('.yzm-structure-close, .yzm-shell-close')
                || target.classList.contains('yzm-structure-modal')
            ) {
                blurPluginFocus(container);
            }
        }, true);
    }

    function blurPluginFocus(scope = null) {
        const active = document.activeElement;
        if (!active || active === document.body || typeof active.blur !== 'function') return;
        const root = document.getElementById(ROOT_ID);
        const globalHost = document.getElementById(GLOBAL_MODAL_ROOT_ID);
        const insideScope = (scope instanceof Element && scope.contains(active))
            || root?.contains(active)
            || globalHost?.contains(active);
        if (insideScope) active.blur();
    }

    function removePluginElement(element) {
        if (!(element instanceof Element)) return;
        blurPluginFocus(element);
        element.remove();
    }

    function createButton(label, className) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = className;
        button.textContent = label;
        return button;
    }

    function createIconButton(label, iconClassName, className) {
        const button = createButton('', className);
        button.innerHTML = `<i class="${iconClassName}" aria-hidden="true"></i><span>${label}</span>`;
        return button;
    }

    function createTopActions(shell) {
        const actions = document.createElement('div');
        actions.className = 'yzm-top-actions';
        actions.setAttribute('aria-label', '记忆面板操作');

        const storyDirectorButton = createIconButton(
            '剧情规划',
            'fa-solid fa-clapperboard',
            'yzm-top-action-button yzm-top-story-director',
        );
        storyDirectorButton.title = '根据最新对话和记忆重新生成下一轮导演卡';
        storyDirectorButton.dataset.yzmStoryDirectorReplan = 'true';

        const characterGraphButton = createIconButton(
            '图谱',
            'fa-solid fa-share-nodes',
            'yzm-top-action-button yzm-top-character-graph',
        );
        characterGraphButton.title = '进入角色图谱';

        const moreMenu = document.createElement('div');
        moreMenu.className = 'yzm-top-more';

        const moreButton = createIconButton('更多', 'fa-solid fa-ellipsis', 'yzm-top-action-button yzm-top-more-button');
        moreButton.setAttribute('aria-haspopup', 'menu');
        moreButton.setAttribute('aria-expanded', 'false');

        const moreList = document.createElement('div');
        moreList.className = 'yzm-top-more-menu';
        moreList.setAttribute('role', 'menu');
        moreList.hidden = true;
        moreList.append(
            createIconButton('新增', 'fa-solid fa-plus', 'yzm-top-more-item yzm-top-add-record'),
            createIconButton('清表', 'fa-solid fa-eraser', 'yzm-top-more-item yzm-top-clear-table'),
            createIconButton('整理', 'fa-solid fa-layer-group', 'yzm-top-more-item yzm-top-organize-structure'),
            createIconButton('导出', 'fa-solid fa-file-export', 'yzm-top-more-item yzm-top-export-memory'),
            createIconButton('导入', 'fa-solid fa-file-import', 'yzm-top-more-item yzm-top-import-memory'),
            createThemeButton(shell, 'yzm-top-more-item yzm-theme-button'),
            createIconButton('清理缓存', 'fa-solid fa-broom', 'yzm-top-more-item yzm-top-clean-cache'),
            createIconButton('重置结构', 'fa-solid fa-rotate-right', 'yzm-top-more-item yzm-top-reset-structure'),
            createIconButton('按楼层范围删除', 'fa-solid fa-trash-can', 'yzm-top-more-item yzm-top-delete-floor-range')
        );

        moreMenu.append(moreButton, moreList);
        actions.append(storyDirectorButton, characterGraphButton, moreMenu);

        return actions;
    }

    function updateStoryDirectorActionButton(button, running = false) {
        if (!(button instanceof HTMLButtonElement)) return false;
        const icon = button.querySelector('i');
        const label = button.querySelector('span');
        if (!button.dataset.yzmStoryDirectorIdleTitle) {
            button.dataset.yzmStoryDirectorIdleTitle = button.title || '剧情规划';
            button.dataset.yzmStoryDirectorIdleLabel = label?.textContent || '';
            button.dataset.yzmStoryDirectorIdleIcon = icon?.className || 'fa-solid fa-clapperboard';
        }
        const active = running === true;
        button.classList.toggle('yzm-story-director-loading', active);
        button.classList.toggle('yzm-story-director-stoppable', active);
        if (active) button.setAttribute('aria-busy', 'true');
        else button.removeAttribute('aria-busy');
        const title = active ? '停止当前剧情规划' : button.dataset.yzmStoryDirectorIdleTitle;
        button.title = title;
        button.setAttribute('aria-label', title);
        if (icon) icon.className = active ? 'fa-solid fa-stop' : button.dataset.yzmStoryDirectorIdleIcon;
        if (label) label.textContent = active ? '停止规划' : button.dataset.yzmStoryDirectorIdleLabel;
        return true;
    }

    function updateStoryDirectorActionButtons(running = YuzukiMemory.StoryDirectorRuntime?.isRunning?.() === true) {
        document.querySelectorAll('[data-yzm-story-director-replan], .yzm-story-director-card-replan')
            .forEach((button) => updateStoryDirectorActionButton(button, running));
        const latest = YuzukiMemory.StoryDirectorRuntime?.getCurrentDirectorCard?.();
        const content = String(latest?.content || '').trim();
        activeStoryDirectorCardWindow?.syncClearButton?.(latest, content);
        activeStoryDirectorCardWindow?.syncEditButton?.(latest, content);
        activeStoryDirectorCardWindow?.syncResetButton?.();
    }

    async function runManualStoryDirector(button, page = 'next') {
        if (!(button instanceof HTMLButtonElement)) return null;
        const runtime = YuzukiMemory.StoryDirectorRuntime;
        if (typeof runtime?.replanLatest !== 'function') {
            showTaskToast('剧情导演模块尚未加载。', 'error');
            return { success: false, error: '剧情导演模块尚未加载。' };
        }
        if (runtime.isRunning?.() === true) {
            runtime.cancelActiveRun?.('manual story director stop');
            updateStoryDirectorActionButtons(false);
            showTaskToast('已停止当前剧情规划', 'warning');
            return { success: false, skipped: true, aborted: true, reason: 'manual-stop' };
        }
        if (button.disabled) return null;

        updateStoryDirectorActionButtons(true);

        let result;
        try {
            result = page === 'used'
                ? await runtime.replanUsedCard?.()
                : await runtime.replanLatest();
        } catch (error) {
            result = { success: false, error: String(error?.message || error || '剧情规划失败。') };
        } finally {
            updateStoryDirectorActionButtons(runtime.isRunning?.() === true);
        }

        if (result?.success) {
            showTaskToast('剧情规划完成', 'success');
            return result;
        }
        if (result?.aborted) return result;
        const errorText = String(result?.details || result?.error || '剧情规划失败，请稍后重试。');
        if (result?.skipped) {
            showTaskToast(errorText, 'warning');
            return result;
        }
        if (result?.errorNotified !== true) openStoryDirectorErrorDialog(ensureRoot(), errorText);
        return result;
    }

    function openStoryDirectorErrorDialog(root, errorText = '') {
        const modalHost = getGlobalModalHost(root);
        const normalizedError = String(errorText || '').trim() || '未知错误';
        const existingOverlay = modalHost.querySelector('.yzm-story-director-error-modal');
        const existingContent = existingOverlay?.querySelector('.yzm-story-director-error-content');
        if (existingContent) {
            existingContent.textContent = normalizedError;
            existingContent.scrollTop = 0;
            return;
        }
        removePluginElement(existingOverlay);

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-story-director-error-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-story-director-error-dialog';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', '剧情规划失败详情');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title yzm-story-director-error-title';
        title.append(
            createIconNode('fa-solid fa-circle-exclamation', ''),
            document.createTextNode('剧情规划失败详情'),
        );
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭失败详情');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const content = document.createElement('pre');
        content.className = 'yzm-story-director-error-content';
        content.textContent = normalizedError;

        const actions = document.createElement('div');
        actions.className = 'yzm-structure-actions yzm-story-director-error-actions';
        const copy = createIconButton('复制', 'fa-regular fa-copy', 'yzm-api-button yzm-story-director-error-copy');
        const retry = createIconButton('重试', 'fa-solid fa-rotate-right', 'yzm-api-button yzm-api-button-primary yzm-story-director-error-retry');
        const confirm = createButton('关闭', 'yzm-add-table-confirm');
        actions.append(copy, retry, confirm);

        dialog.append(header, content, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeDialog = () => {
            removePluginElement(overlay);
            document.removeEventListener('keydown', handleKeydown, true);
        };
        const handleKeydown = (event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            closeDialog();
        };
        close.onclick = closeDialog;
        confirm.onclick = closeDialog;
        retry.onclick = () => {
            closeDialog();
            void runManualStoryDirector(retry);
        };
        copy.onclick = async () => {
            const copied = await writeTextToClipboard(content.textContent || '');
            const icon = copy.querySelector('i');
            const label = copy.querySelector('span');
            if (icon) icon.className = copied ? 'fa-solid fa-check' : 'fa-solid fa-xmark';
            if (label) label.textContent = copied ? '已复制' : '复制失败';
            window.setTimeout(() => {
                if (icon?.isConnected) icon.className = 'fa-regular fa-copy';
                if (label?.isConnected) label.textContent = '复制';
            }, 1200);
        };
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeDialog();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        document.addEventListener('keydown', handleKeydown, true);
        close.focus();
    }

    function createSidebarTableItem(table, isActive) {
        const item = document.createElement('div');
        item.className = [
            'yzm-nav-table',
            isActive ? 'yzm-nav-table-active' : '',
            table.hidden ? 'yzm-nav-table-hidden' : '',
        ].filter(Boolean).join(' ');
        item.dataset.yzmTableId = table.id;

        const nameButton = createButton(table.name, 'yzm-nav-table-name');
        nameButton.dataset.yzmTableName = 'true';
        nameButton.prepend(createTableIcon(table));

        item.appendChild(nameButton);
        return item;
    }

    function renderTableNav(root) {
        const nav = root.querySelector('.yzm-nav-list');
        if (!nav) return;

        const state = getState();
        const shouldHighlightTable = activeWorkspaceView === 'table';
        nav.replaceChildren(createOverviewRow());
        getSidebarTables().forEach((table) => {
            nav.appendChild(createSidebarTableItem(table, shouldHighlightTable && table.id === state.activeTableId));
        });
    }

    function renderActiveTableTitle(root) {
        const table = getActiveTable();
        const title = root.querySelector('.yzm-current-table-title');
        if (!table || !title) return;

        title.replaceChildren(createTableIcon(table), createCurrentTableTitleText(table.name));
    }

    function renderPanelState(root) {
        renderTableNav(root);
        renderWorkspaceList(root);
        if (activeWorkspaceView === 'table') {
            renderTableWorkspace(root);
            renderActiveTableTitle(root);
        }
        bindPanelInteractions(root);
    }

    function refreshActiveWorkspace(root) {
        if (!root) return;
        workspaceRefreshPending = !isMemoryShellElementOpen(root.querySelector('.yzm-shell'));
        if (workspaceRefreshPending) return;
        renderPanelState(root);
        if (activeWorkspaceView === 'config') renderConfigWorkspace(root);
        else if (activeWorkspaceView === 'api') renderApiWorkspace(root);
        else if (activeWorkspaceView === 'trace') renderTraceWorkspace(root);
        else if (activeWorkspaceView === 'summaryTool') renderSummaryToolWorkspace(root);
        else if (activeWorkspaceView === 'scheme') renderPromptSchemeWorkspace(root);
        else if (activeWorkspaceView === 'vector') renderVectorWorkspace(root);
        updateWorkspaceMode(root);
        bindPanelInteractions(root);
    }

    function renderVectorWorkspace(root, options = {}) {
        syncVectorSelectedBookToFirstVisible(options.selectFirstVisible === true);
        const primaryView = root.querySelector('.yzm-vector-primary-view');
        const workspaceView = root.querySelector('.yzm-vector-workspace-view');
        if (primaryView) primaryView.replaceWith(createVectorPrimaryView());
        if (workspaceView) workspaceView.replaceWith(createVectorWorkspaceView());
        updateWorkspaceMode(root);
        bindPanelInteractions(root);
    }

    function syncVectorSelectedBookToFirstVisible(forceFirst = false) {
        const store = getVectorStore();
        const visibleBooks = store?.listBooks?.() || [];
        const selectedIsVisible = visibleBooks.some((book) => book.id === store?.selectedBookId);
        if (!forceFirst && selectedIsVisible) return;
        store?.selectBook?.(visibleBooks[0]?.id || '');
    }

    function createOverviewRow() {
        const row = document.createElement('div');
        row.className = 'yzm-overview-row';

        const overview = createButton('总览', 'yzm-nav-item yzm-overview-item yzm-add-table-trigger');
        overview.title = '新增表';
        overview.setAttribute('aria-label', '新增表');
        overview.prepend(createIconNode('fa-solid fa-house', 'yzm-nav-icon'));

        row.appendChild(overview);
        return row;
    }

    function getTableIconMeta(table) {
        return TABLE_ICONS.find((icon) => icon.id === table.icon) || TABLE_ICONS[0];
    }

    function getCustomTableIconChoices(table) {
        const originalIcon = DEFAULT_TABLES.find((entry) => entry.id === table?.id)?.icon;
        const ids = new Set([originalIcon, table?.icon, ...CUSTOM_TABLE_ICON_IDS]);
        return [...ids].map((id) => TABLE_ICONS.find((icon) => icon.id === id)).filter(Boolean);
    }

    function getDefaultCustomTableIconId() {
        return getCustomTableIconChoices()[0]?.id || TABLE_ICONS[0]?.id || 'summary';
    }

    function createIconNode(className, extraClassName) {
        const icon = document.createElement('i');
        icon.className = `${className} ${extraClassName || ''}`.trim();
        icon.setAttribute('aria-hidden', 'true');
        return icon;
    }

    function createTableIcon(table) {
        return createIconNode(getTableIconMeta(table).className, 'yzm-nav-icon');
    }

    function getSavedTheme() {
        try {
            return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
        } catch (_error) {
            return 'light';
        }
    }

    function saveTheme(theme) {
        try {
            localStorage.setItem(THEME_STORAGE_KEY, theme);
        } catch (_error) {
            // Theme persistence is optional if browser storage is blocked.
        }
    }

    function getLayoutMode() {
        return isMobileLayout() ? 'mobile' : 'desktop';
    }

    function clampNumber(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function getLayoutLimits(mode, area) {
        return LAYOUT_DEFAULTS[mode]?.[area] || LAYOUT_DEFAULTS.desktop[area];
    }

    function normalizeLayoutWidth(mode, area, value) {
        const limits = getLayoutLimits(mode, area);
        return clampNumber(Number(value) || limits.value, limits.min, limits.max);
    }

    function normalizeDesktopShellGeometry(value) {
        if (!value || typeof value !== 'object') return null;
        const x = Number(value.x);
        const y = Number(value.y);
        const width = Number(value.width);
        const height = Number(value.height);
        if (![x, y, width, height].every(Number.isFinite)) return null;
        if (width < 1 || height < 1) return null;
        return {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(width),
            height: Math.round(height),
        };
    }

    function getSavedLayoutWidths() {
        const fallback = {
            desktop: {
                sidebar: LAYOUT_DEFAULTS.desktop.sidebar.value,
                primary: LAYOUT_DEFAULTS.desktop.primary.value,
            },
            mobile: {
                sidebar: LAYOUT_DEFAULTS.mobile.sidebar.value,
                primary: LAYOUT_DEFAULTS.mobile.primary.value,
            },
        };

        try {
            const parsed = JSON.parse(localStorage.getItem(LAYOUT_STORAGE_KEY) || '{}');
            return {
                desktop: {
                    sidebar: normalizeLayoutWidth('desktop', 'sidebar', parsed.desktop?.sidebar ?? fallback.desktop.sidebar),
                    primary: normalizeLayoutWidth('desktop', 'primary', parsed.desktop?.primary ?? fallback.desktop.primary),
                    shell: normalizeDesktopShellGeometry(parsed.desktop?.shell),
                },
                mobile: {
                    sidebar: normalizeLayoutWidth('mobile', 'sidebar', parsed.mobile?.sidebar ?? fallback.mobile.sidebar),
                    primary: normalizeLayoutWidth('mobile', 'primary', parsed.mobile?.primary ?? fallback.mobile.primary),
                },
            };
        } catch (_error) {
            return fallback;
        }
    }

    function saveLayoutWidth(mode, area, value) {
        try {
            const widths = getSavedLayoutWidths();
            widths[mode][area] = normalizeLayoutWidth(mode, area, value);
            localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(widths));
        } catch (_error) {
            // Layout persistence is optional if browser storage is blocked.
        }
    }

    function applyLayoutWidths(shell) {
        if (!shell) return;

        const widths = getSavedLayoutWidths();
        ['desktop', 'mobile'].forEach((mode) => {
            shell.style.setProperty(`--yzm-${mode}-sidebar-width`, `${widths[mode].sidebar}px`);
            shell.style.setProperty(`--yzm-${mode}-primary-width`, `${widths[mode].primary}px`);
        });
        updateLayoutModeClasses(shell, widths);
    }

    function updateLayoutModeClasses(shell, widths = getSavedLayoutWidths()) {
        if (!shell) return;

        const mode = getLayoutMode();
        const iconLimits = LAYOUT_ICON_MODE_AT[mode] || {};
        shell.classList.toggle('yzm-sidebar-icon-mode', !!iconLimits.sidebar && widths[mode].sidebar <= iconLimits.sidebar);
        shell.classList.toggle('yzm-primary-icon-mode', !!iconLimits.primary && widths[mode].primary <= iconLimits.primary);
        shell.classList.toggle('yzm-primary-compact-mode', widths[mode].primary <= (LAYOUT_PRIMARY_COMPACT_AT[mode] || 0));
        shell.classList.toggle('yzm-primary-tight-mode', widths[mode].primary <= (LAYOUT_PRIMARY_TIGHT_AT[mode] || 0));
    }

    function getDesktopShellViewport() {
        return {
            width: window.innerWidth || document.documentElement.clientWidth || 0,
            height: window.innerHeight || document.documentElement.clientHeight || 0,
        };
    }

    function isDesktopShellGeometryEnabled() {
        return !isMobileLayout() && window.matchMedia?.('(pointer: fine)').matches;
    }

    function getDesktopShellSizeLimits(x = DESKTOP_SHELL_VIEWPORT_GAP, y = DESKTOP_SHELL_VIEWPORT_GAP) {
        const viewport = getDesktopShellViewport();
        const maxWidth = Math.max(320, viewport.width - Math.max(x, DESKTOP_SHELL_VIEWPORT_GAP) - DESKTOP_SHELL_VIEWPORT_GAP);
        const maxHeight = Math.max(240, viewport.height - Math.max(y, DESKTOP_SHELL_VIEWPORT_GAP) - DESKTOP_SHELL_VIEWPORT_GAP);
        return {
            minWidth: Math.min(DESKTOP_SHELL_MIN_WIDTH, maxWidth),
            minHeight: Math.min(DESKTOP_SHELL_MIN_HEIGHT, maxHeight),
            maxWidth,
            maxHeight,
        };
    }

    function clampDesktopShellGeometry(geometry) {
        const viewport = getDesktopShellViewport();
        const outerMaxWidth = Math.max(320, viewport.width - (DESKTOP_SHELL_VIEWPORT_GAP * 2));
        const outerMaxHeight = Math.max(240, viewport.height - (DESKTOP_SHELL_VIEWPORT_GAP * 2));
        const minWidth = Math.min(DESKTOP_SHELL_MIN_WIDTH, outerMaxWidth);
        const minHeight = Math.min(DESKTOP_SHELL_MIN_HEIGHT, outerMaxHeight);
        const width = clampNumber(Number(geometry.width) || minWidth, minWidth, outerMaxWidth);
        const height = clampNumber(Number(geometry.height) || minHeight, minHeight, outerMaxHeight);
        const maxX = Math.max(DESKTOP_SHELL_VIEWPORT_GAP, viewport.width - width - DESKTOP_SHELL_VIEWPORT_GAP);
        const maxY = Math.max(DESKTOP_SHELL_VIEWPORT_GAP, viewport.height - height - DESKTOP_SHELL_VIEWPORT_GAP);
        return {
            x: Math.round(clampNumber(Number(geometry.x) || DESKTOP_SHELL_VIEWPORT_GAP, DESKTOP_SHELL_VIEWPORT_GAP, maxX)),
            y: Math.round(clampNumber(Number(geometry.y) || DESKTOP_SHELL_VIEWPORT_GAP, DESKTOP_SHELL_VIEWPORT_GAP, maxY)),
            width: Math.round(width),
            height: Math.round(height),
        };
    }

    function setDesktopShellGeometryStyles(shell, geometry) {
        if (!shell || !geometry) return;
        shell.style.position = 'fixed';
        shell.style.left = `${geometry.x}px`;
        shell.style.top = `${geometry.y}px`;
        shell.style.width = `${geometry.width}px`;
        shell.style.height = `${geometry.height}px`;
        shell.classList.add('yzm-shell-custom-geometry');
    }

    function clearDesktopShellGeometryStyles(shell) {
        if (!shell) return;
        ['position', 'left', 'top', 'width', 'height'].forEach((property) => shell.style.removeProperty(property));
        shell.classList.remove('yzm-shell-custom-geometry', 'yzm-shell-moving', 'yzm-shell-resizing');
    }

    function getCurrentDesktopShellGeometry(shell) {
        const rect = shell.getBoundingClientRect();
        return clampDesktopShellGeometry({
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height,
        });
    }

    function saveDesktopShellGeometry(shell) {
        if (!shell || !isDesktopShellGeometryEnabled()) return;
        try {
            const widths = getSavedLayoutWidths();
            widths.desktop.shell = getCurrentDesktopShellGeometry(shell);
            localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(widths));
        } catch (_error) {
            // Window geometry persistence is optional if browser storage is blocked.
        }
    }

    function applySavedDesktopShellGeometry(shell) {
        if (!shell) return;
        if (!isDesktopShellGeometryEnabled()) {
            clearDesktopShellGeometryStyles(shell);
            return;
        }
        const geometry = getSavedLayoutWidths().desktop.shell;
        if (!geometry) {
            clearDesktopShellGeometryStyles(shell);
            return;
        }
        setDesktopShellGeometryStyles(shell, clampDesktopShellGeometry(geometry));
    }

    function resizeDesktopShellFromOrigin(geometry, width, height) {
        const limits = getDesktopShellSizeLimits(geometry.x, geometry.y);
        return {
            x: geometry.x,
            y: geometry.y,
            width: Math.round(clampNumber(width, limits.minWidth, limits.maxWidth)),
            height: Math.round(clampNumber(height, limits.minHeight, limits.maxHeight)),
        };
    }

    function bindDesktopShellGeometry(shell, moveHandle, resizeHandle) {
        if (!shell || !moveHandle || !resizeHandle || shell.dataset.yzmShellGeometryBound === 'true') return;
        shell.dataset.yzmShellGeometryBound = 'true';
        let interaction = null;

        const beginInteraction = (event, mode, handle) => {
            if (!isDesktopShellGeometryEnabled() || event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            const hadSavedGeometry = !!getSavedLayoutWidths().desktop.shell;
            const geometry = getCurrentDesktopShellGeometry(shell);
            setDesktopShellGeometryStyles(shell, geometry);
            interaction = {
                mode,
                handle,
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                geometry,
                hadSavedGeometry,
                moved: false,
            };
            handle.setPointerCapture?.(event.pointerId);
            shell.classList.add(mode === 'move' ? 'yzm-shell-moving' : 'yzm-shell-resizing');
        };

        const updateInteraction = (event) => {
            if (!interaction || event.pointerId !== interaction.pointerId) return;
            const deltaX = event.clientX - interaction.startX;
            const deltaY = event.clientY - interaction.startY;
            if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) interaction.moved = true;
            const nextGeometry = interaction.mode === 'move'
                ? clampDesktopShellGeometry({
                    ...interaction.geometry,
                    x: interaction.geometry.x + deltaX,
                    y: interaction.geometry.y + deltaY,
                })
                : resizeDesktopShellFromOrigin(
                    interaction.geometry,
                    interaction.geometry.width + deltaX,
                    interaction.geometry.height + deltaY,
                );
            setDesktopShellGeometryStyles(shell, nextGeometry);
            event.preventDefault();
        };

        const finishInteraction = (event, cancelled = false) => {
            if (!interaction || event.pointerId !== interaction.pointerId) return;
            const finished = interaction;
            interaction = null;
            shell.classList.remove('yzm-shell-moving', 'yzm-shell-resizing');
            try {
                finished.handle.releasePointerCapture?.(event.pointerId);
            } catch (_error) {
                // Pointer capture may already be released by the browser.
            }
            if (cancelled) {
                if (finished.hadSavedGeometry) {
                    applySavedDesktopShellGeometry(shell);
                } else {
                    clearDesktopShellGeometryStyles(shell);
                }
            } else if (finished.moved) {
                saveDesktopShellGeometry(shell);
            } else if (!finished.hadSavedGeometry) {
                clearDesktopShellGeometryStyles(shell);
            }
            event.preventDefault();
            event.stopPropagation();
        };

        const handleGeometryKey = (event, mode) => {
            if (!isDesktopShellGeometryEnabled() || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
            event.preventDefault();
            event.stopPropagation();
            const step = event.shiftKey ? 4 : 16;
            const deltaX = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
            const deltaY = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
            const geometry = getCurrentDesktopShellGeometry(shell);
            const nextGeometry = mode === 'move'
                ? clampDesktopShellGeometry({ ...geometry, x: geometry.x + deltaX, y: geometry.y + deltaY })
                : resizeDesktopShellFromOrigin(geometry, geometry.width + deltaX, geometry.height + deltaY);
            setDesktopShellGeometryStyles(shell, nextGeometry);
            saveDesktopShellGeometry(shell);
        };

        moveHandle.addEventListener('pointerdown', (event) => beginInteraction(event, 'move', moveHandle));
        resizeHandle.addEventListener('pointerdown', (event) => beginInteraction(event, 'resize', resizeHandle));
        [moveHandle, resizeHandle].forEach((handle) => {
            handle.addEventListener('pointermove', updateInteraction);
            handle.addEventListener('pointerup', (event) => finishInteraction(event));
            handle.addEventListener('pointercancel', (event) => finishInteraction(event, true));
        });
        moveHandle.addEventListener('keydown', (event) => handleGeometryKey(event, 'move'));
        resizeHandle.addEventListener('keydown', (event) => handleGeometryKey(event, 'resize'));
    }

    function updateThemeButton(themeButton, theme) {
        if (!themeButton) return;

        const isDark = theme === 'dark';
        themeButton.dataset.yzmThemeValue = theme;
        themeButton.title = isDark ? '当前夜间，切换白天模式' : '当前白天，切换夜间模式';
        themeButton.setAttribute('aria-label', themeButton.title);
        themeButton.setAttribute('aria-pressed', String(isDark));
        themeButton.innerHTML = `<i class="fa-solid ${isDark ? 'fa-moon' : 'fa-sun'}" aria-hidden="true"></i><span>${isDark ? '夜间模式' : '白天模式'}</span>`;
    }

    function setTheme(shell, theme, options = {}) {
        const nextTheme = theme === 'dark' ? 'dark' : 'light';
        shell.dataset.yzmTheme = nextTheme;
        const memoryRoot = document.getElementById(ROOT_ID);
        if (memoryRoot) memoryRoot.dataset.yzmTheme = nextTheme;
        const globalModalHost = document.getElementById(GLOBAL_MODAL_ROOT_ID);
        if (globalModalHost) globalModalHost.dataset.yzmTheme = nextTheme;
        updateThemeButton(shell.querySelector('.yzm-theme-button'), nextTheme);
        if (!options.skipSave) saveTheme(nextTheme);
    }

    function createThemeButton(shell, className = 'yzm-theme-button') {
        const themeButton = createButton('', className);
        updateThemeButton(themeButton, shell.dataset.yzmTheme || getSavedTheme());
        themeButton.addEventListener('click', () => {
            setTheme(shell, shell.dataset.yzmTheme === 'dark' ? 'light' : 'dark');
        });
        return themeButton;
    }

    function createSidebarGroupLabel(label) {
        const group = document.createElement('div');
        group.className = 'yzm-sidebar-group-label';
        const text = document.createElement('span');
        text.textContent = label;
        group.appendChild(text);
        return group;
    }

    function createPanelBody() {
        const body = document.createElement('div');
        body.className = 'yzm-shell-body';

        const sidebar = document.createElement('aside');
        sidebar.className = 'yzm-sidebar';
        sidebar.setAttribute('aria-label', '记忆分区');

        const nav = document.createElement('div');
        nav.className = 'yzm-nav-list';

        nav.appendChild(createOverviewRow());
        getSidebarTables().forEach((table) => {
            nav.appendChild(createSidebarTableItem(table, table.id === getState().activeTableId));
        });

        const tableSearch = createSearchBox('搜索记忆', 'yzm-table-search');

        const sidebarMain = document.createElement('div');
        sidebarMain.className = 'yzm-sidebar-main';
        sidebarMain.append(tableSearch, createSidebarGroupLabel('记忆管理'), nav);

        const sidebarActions = document.createElement('div');
        sidebarActions.className = 'yzm-sidebar-actions';
        const configAction = createIconButton('设置', 'fa-solid fa-gear', 'yzm-sidebar-action');
        configAction.dataset.yzmAction = 'config';
        const traceAction = createIconButton('追溯', 'fa-solid fa-pen', 'yzm-sidebar-action');
        traceAction.dataset.yzmAction = 'trace';
        const summaryToolAction = createIconButton('总结', 'fa-solid fa-window-restore', 'yzm-sidebar-action');
        summaryToolAction.dataset.yzmAction = 'summaryTool';
        const apiAction = createIconButton('API', 'fa-solid fa-plug', 'yzm-sidebar-action');
        apiAction.dataset.yzmAction = 'api';
        const vectorAction = createIconButton('向量化', 'fa-solid fa-database', 'yzm-sidebar-action');
        vectorAction.dataset.yzmAction = 'vector';
        const schemeAction = createIconButton('记忆方案', 'fa-solid fa-book-bookmark', 'yzm-sidebar-action');
        schemeAction.dataset.yzmAction = 'scheme';
        sidebarActions.append(
            createSidebarGroupLabel('系统功能'),
            configAction,
            traceAction,
            summaryToolAction,
            apiAction,
            vectorAction,
            schemeAction
        );

        sidebar.append(sidebarMain, sidebarActions);

        const sidebarToggle = createButton('', 'yzm-collapse-button yzm-sidebar-toggle');
        sidebarToggle.setAttribute('aria-label', '折叠表格分区');
        sidebarToggle.setAttribute('aria-pressed', 'true');
        sidebarToggle.innerHTML = '<i class="fa-solid fa-chevron-left" aria-hidden="true"></i>';

        const workspace = document.createElement('main');
        workspace.className = 'yzm-workspace';

        const toolbar = document.createElement('div');
        toolbar.className = 'yzm-toolbar';

        const content = document.createElement('div');
        content.className = 'yzm-workspace-content';

        const primaryPane = document.createElement('aside');
        primaryPane.className = 'yzm-primary-pane';
        primaryPane.setAttribute('aria-label', '主键列表');

        const primaryHeader = document.createElement('div');
        primaryHeader.className = 'yzm-primary-header';
        primaryHeader.append(
            createTitleBadge(getActiveTable(), 'yzm-current-table-title'),
            createIconButton('', 'fa-solid fa-pencil', 'yzm-tool-button yzm-current-table-edit')
        );

        const primarySearch = createSearchBox('搜索主键', 'yzm-primary-search');
        primarySearch.querySelector('.yzm-search-input')?.setAttribute('enterkeyhint', 'search');

        const primaryList = document.createElement('div');
        primaryList.className = 'yzm-primary-list';

        const configPrimaryHeader = document.createElement('div');
        configPrimaryHeader.className = 'yzm-config-primary-header';
        configPrimaryHeader.hidden = true;
        configPrimaryHeader.append(createIconNode('fa-solid fa-gear', ''), document.createTextNode('设置项目'));

        const apiPrimaryHeader = document.createElement('div');
        apiPrimaryHeader.className = 'yzm-api-primary-header';
        apiPrimaryHeader.hidden = true;
        apiPrimaryHeader.append(createIconNode('fa-solid fa-plug', ''), document.createTextNode('API 配置'));

        const tracePrimaryHeader = document.createElement('div');
        tracePrimaryHeader.className = 'yzm-trace-primary-header';
        tracePrimaryHeader.hidden = true;
        tracePrimaryHeader.append(createIconNode('fa-solid fa-clock-rotate-left', ''), document.createTextNode('追溯项目'));

        const summaryToolPrimaryHeader = document.createElement('div');
        summaryToolPrimaryHeader.className = 'yzm-summary-tool-primary-header';
        summaryToolPrimaryHeader.hidden = true;
        summaryToolPrimaryHeader.append(createIconNode('fa-solid fa-clipboard-list', ''), document.createTextNode('总结项目'));

        const schemePrimaryHeader = document.createElement('div');
        schemePrimaryHeader.className = 'yzm-scheme-primary-header';
        schemePrimaryHeader.hidden = true;
        schemePrimaryHeader.append(createIconNode('fa-solid fa-book-bookmark', ''), document.createTextNode('记忆方案'));

        const vectorPrimaryView = document.createElement('div');
        vectorPrimaryView.className = 'yzm-vector-primary-view';
        vectorPrimaryView.hidden = true;

        primaryPane.append(primaryHeader, primarySearch, primaryList, configPrimaryHeader, createConfigNavList(), tracePrimaryHeader, createTraceNavList(), summaryToolPrimaryHeader, createSummaryToolNavList(), apiPrimaryHeader, createApiNavList(), schemePrimaryHeader, createPromptSchemeNavList(), vectorPrimaryView);

        const primaryToggle = createButton('', 'yzm-collapse-button yzm-primary-toggle');
        primaryToggle.setAttribute('aria-label', '折叠主键列表');
        primaryToggle.setAttribute('aria-pressed', 'true');
        primaryToggle.innerHTML = '<i class="fa-solid fa-chevron-left" aria-hidden="true"></i>';

        const tableFrame = document.createElement('section');
        tableFrame.className = 'yzm-table-frame';
        tableFrame.setAttribute('aria-label', '记忆表格预览');
        const tableContent = document.createElement('div');
        tableContent.className = 'yzm-table-content-view';
        const activeTable = getActiveTable();
        tableContent.classList.toggle('yzm-character-table-content', activeTable?.id === 'character_profile');
        tableContent.classList.toggle('yzm-character-status-table-content', activeTable?.id === 'character_status');
        tableContent.appendChild(createTableWorkspaceView(activeTable));
        const configView = createConfigWorkspaceView();
        configView.hidden = true;
        const apiView = createApiWorkspaceView();
        apiView.hidden = true;
        const traceView = createTraceWorkspaceView();
        traceView.hidden = true;
        const summaryToolView = createSummaryToolWorkspaceView();
        summaryToolView.hidden = true;
        const schemeView = createPromptSchemeWorkspaceView();
        schemeView.hidden = true;
        const vectorView = document.createElement('div');
        vectorView.className = 'yzm-vector-workspace-view';
        vectorView.hidden = true;
        tableFrame.append(tableContent, configView, traceView, summaryToolView, apiView, schemeView, vectorView);
        content.append(primaryPane, primaryToggle, tableFrame);
        workspace.append(toolbar, content);

        body.append(sidebar, sidebarToggle, workspace);
        return body;
    }

    function createTitleBadge(table, className) {
        const badge = document.createElement('div');
        badge.className = className;
        badge.dataset.yzmCurrentTableTitle = 'true';
        badge.append(createTableIcon(table), createCurrentTableTitleText(table.name));
        return badge;
    }

    function createCurrentTableTitleText(name) {
        const text = document.createElement('span');
        text.className = 'yzm-current-table-name';
        text.textContent = name;
        return text;
    }

    function createSearchBox(placeholder, className) {
        const wrapper = document.createElement('label');
        wrapper.className = `yzm-search-box ${className}`;

        const icon = document.createElement('i');
        icon.className = 'fa-solid fa-magnifying-glass';
        icon.setAttribute('aria-hidden', 'true');

        const input = document.createElement('input');
        input.className = 'yzm-search-input';
        input.type = 'search';
        input.placeholder = placeholder;
        input.setAttribute('aria-label', placeholder);
        preparePluginTextControl(input);

        wrapper.append(icon, input);
        return wrapper;
    }

    function isMobileLayout() {
        return window.matchMedia?.('(max-width: 760px) and (pointer: coarse)').matches;
    }

    function focusEditorControlOnDesktop(control, options = {}) {
        if (!control || isMobileLayout()) return false;
        if (options.preventScroll === true) control.focus({ preventScroll: true });
        else control.focus();
        if (options.select === true) control.select?.();
        return true;
    }

    function isTauriTavernMobileRuntime() {
        const isTauriRuntime = window.__TAURI_RUNNING__ === true
            || window.__TAURI_INTERNALS__ !== undefined
            || typeof window.__TAURI__?.core?.invoke === 'function';
        const isTauriTavernRuntime = window.__TAURITAVERN__ !== undefined
            || window.__TAURITAVERN_MAIN_READY__ !== undefined;
        if (!isTauriRuntime || !isTauriTavernRuntime) return false;

        const userAgent = String(navigator.userAgent || '');
        const platform = String(navigator.platform || '');
        return /android|iphone|ipad|ipod/i.test(userAgent)
            || /android|iphone|ipad|ipod/i.test(platform)
            || (platform === 'MacIntel' && Number(navigator.maxTouchPoints) > 1);
    }

    function getImmersivePwaShift(rootElement = document.documentElement) {
        if (!rootElement?.classList?.contains('st-immersive-pwa-standalone')) return 0;
        const shift = Number.parseFloat(rootElement.dataset?.stImmersivePwaShift || '');
        return Number.isFinite(shift) ? Math.max(0, shift) : 0;
    }

    function isShellPopoverOpen(shell) {
        if (!shell?.matches) return false;
        try {
            return shell.matches(':popover-open');
        } catch (_error) {
            return false;
        }
    }

    function isMemoryShellElementOpen(shell) {
        if (!shell || shell.hidden) return false;
        if (shell.hasAttribute('popover')) return isShellPopoverOpen(shell);
        return true;
    }

    function restoreHostToastContainer() {
        const transfer = window.yzmMemoryHostToastContainerTransfer;
        if (!transfer) return false;
        window.yzmMemoryHostToastContainerTransfer = null;

        const { container, parent, nextSibling, shell } = transfer;
        if (!container || !parent || container.parentNode !== shell) return false;
        if (nextSibling?.parentNode === parent) {
            parent.insertBefore(container, nextSibling);
        } else {
            parent.appendChild(container);
        }
        return true;
    }

    function syncHostToastContainer(root, shell) {
        const shouldTransfer = root?.classList?.contains('yzm-immersive-pwa')
            && isMemoryShellElementOpen(shell);
        if (!shouldTransfer) return restoreHostToastContainer();

        const container = document.getElementById('toast-container');
        if (!container) return false;

        const currentTransfer = window.yzmMemoryHostToastContainerTransfer;
        if (currentTransfer?.container === container && container.parentNode === shell) return true;
        if (currentTransfer) restoreHostToastContainer();
        if (!container.parentNode || container.parentNode === shell || shell.contains?.(container)) return false;

        const parent = container.parentNode;
        const nextSibling = container.nextSibling;
        shell.appendChild(container);
        window.yzmMemoryHostToastContainerTransfer = {
            container,
            parent,
            nextSibling,
            shell,
        };
        return true;
    }

    function bindHostToastContainerObserver(root) {
        const existingObserver = window.yzmMemoryHostToastContainerObserver;
        const shell = root?.querySelector?.('.yzm-shell');
        if (existingObserver?.yzmRoot === root) {
            syncHostToastContainer(root, shell);
            return;
        }

        existingObserver?.disconnect?.();
        if (existingObserver) restoreHostToastContainer();
        syncHostToastContainer(root, shell);
        if (!document.body || typeof MutationObserver !== 'function') return;

        const observer = new MutationObserver(() => {
            syncHostToastContainer(root, root.querySelector('.yzm-shell'));
        });
        observer.yzmRoot = root;
        observer.observe(document.body, { childList: true });
        window.yzmMemoryHostToastContainerObserver = observer;
    }

    function setMemoryShellOpen(root, shell, open) {
        if (!root || !shell) return false;
        const immersivePwaActive = root.classList.contains('yzm-immersive-pwa');
        const canUseTopLayer = immersivePwaActive
            && typeof shell.showPopover === 'function'
            && typeof shell.hidePopover === 'function';

        if (canUseTopLayer) {
            shell.setAttribute('popover', 'manual');
        } else if (shell.hasAttribute('popover')) {
            if (isShellPopoverOpen(shell)) {
                try {
                    shell.hidePopover();
                } catch (_error) {
                    // The popover may already have been closed by the host page.
                }
            }
            shell.removeAttribute('popover');
        }

        if (!open) {
            if (isShellPopoverOpen(shell)) {
                try {
                    shell.hidePopover();
                } catch (_error) {
                    // The popover may already have been closed by the host page.
                }
            }
            shell.hidden = true;
            syncHostToastContainer(root, shell);
            return false;
        }

        shell.hidden = false;
        if (canUseTopLayer) {
            if (isShellPopoverOpen(shell)) {
                syncHostToastContainer(root, shell);
                return true;
            }
            try {
                shell.showPopover();
                document.getElementById(GLOBAL_MODAL_ROOT_ID)?._yzmSyncModalLayer?.(true);
                syncHostToastContainer(root, shell);
                return true;
            } catch (error) {
                console.warn('[yuzuki-Memory] Immersive PWA top-layer fallback active.', error);
                shell.removeAttribute('popover');
            }
        }

        if (immersivePwaActive) {
            root.style.setProperty('z-index', '2147483647', 'important');
            if (root.parentElement === document.body) document.body.appendChild(root);
        }
        syncHostToastContainer(root, shell);
        return true;
    }

    function applyHostCompatibilityClasses(root) {
        const tauriTavernMobile = isTauriTavernMobileRuntime();
        const immersivePwaShift = getImmersivePwaShift();
        const immersivePwaActive = document.documentElement?.classList?.contains('st-immersive-pwa-standalone') === true;
        const compatibilityRoots = [root];
        const globalModalRoot = document.getElementById(GLOBAL_MODAL_ROOT_ID);
        if (globalModalRoot && globalModalRoot !== root) compatibilityRoots.push(globalModalRoot);

        compatibilityRoots.forEach((compatibilityRoot) => {
            compatibilityRoot.classList.remove('yzm-tauritavern-ios');
            compatibilityRoot.classList.toggle('yzm-tauritavern-mobile', tauriTavernMobile);
            compatibilityRoot.classList.toggle('yzm-immersive-pwa', immersivePwaActive);
            if (immersivePwaActive) {
                compatibilityRoot.style.setProperty('--yzm-immersive-pwa-shift', `${immersivePwaShift}px`);
            } else {
                compatibilityRoot.style.removeProperty('--yzm-immersive-pwa-shift');
                compatibilityRoot.style.removeProperty('z-index');
            }
        });
        const shell = root.querySelector('.yzm-shell');
        if (shell) setMemoryShellOpen(root, shell, isMemoryShellElementOpen(shell));
    }

    function bindHostCompatibilityObserver(root) {
        applyHostCompatibilityClasses(root);
        const documentRoot = document.documentElement;
        if (!documentRoot || typeof MutationObserver !== 'function') return;

        const existingObserver = window.yzmMemoryHostCompatibilityObserver;
        if (existingObserver?.yzmRoot === root) return;
        existingObserver?.disconnect?.();

        const observer = new MutationObserver(() => applyHostCompatibilityClasses(root));
        observer.yzmRoot = root;
        observer.observe(documentRoot, {
            attributes: true,
            attributeFilter: ['class', 'data-st-immersive-pwa-shift'],
        });
        window.yzmMemoryHostCompatibilityObserver = observer;
    }

    function setMobileDetailOpen(root, isOpen) {
        root.querySelector('.yzm-shell')?.classList.toggle('yzm-mobile-detail-open', isOpen);
        if (isMobileLayout()) root.querySelector('.yzm-workspace')?.classList.toggle('yzm-primary-collapsed', isOpen);
    }

    function getPointerClientX(event) {
        return event.clientX ?? event.touches?.[0]?.clientX ?? 0;
    }

    function setLayoutWidth(shell, mode, area, value) {
        const nextValue = normalizeLayoutWidth(mode, area, value);
        shell.style.setProperty(`--yzm-${mode}-${area}-width`, `${nextValue}px`);
        saveLayoutWidth(mode, area, nextValue);
        updateLayoutModeClasses(shell);
    }

    function bindColumnResizeHandle(root, handle, options) {
        if (!handle || handle.dataset.yzmResizeBound === 'true') return;
        handle.dataset.yzmResizeBound = 'true';
        handle.dataset.yzmResizeArea = options.area;

        let dragState = null;
        let suppressNextClick = false;

        const finishDrag = (event) => {
            if (!dragState) return;

            const state = dragState;
            dragState = null;
            suppressNextClick = state.moved;
            handle.classList.remove('yzm-resizing');
            root.querySelector('.yzm-shell')?.classList.remove('yzm-column-resizing');
            try {
                handle.releasePointerCapture?.(event.pointerId);
            } catch (_error) {
                // Pointer capture may already be released by the browser.
            }

            if (state.moved) {
                event.preventDefault();
                event.stopPropagation();
                window.setTimeout(() => {
                    suppressNextClick = false;
                }, 220);
            }
        };

        handle.addEventListener('pointerdown', (event) => {
            if (event.button !== 0) return;

            const shell = root.querySelector('.yzm-shell');
            const targetPane = options.getPane();
            if (!shell || !targetPane || targetPane.offsetWidth <= 0) return;

            const mode = getLayoutMode();
            dragState = {
                mode,
                area: options.area,
                startX: getPointerClientX(event),
                startWidth: targetPane.getBoundingClientRect().width,
                moved: false,
            };

            handle.setPointerCapture?.(event.pointerId);
        });

        handle.addEventListener('pointermove', (event) => {
            if (!dragState) return;

            const shell = root.querySelector('.yzm-shell');
            if (!shell) return;

            const delta = getPointerClientX(event) - dragState.startX;
            if (!dragState.moved && Math.abs(delta) < 4) return;

            dragState.moved = true;
            handle.classList.add('yzm-resizing');
            shell.classList.add('yzm-column-resizing');
            setLayoutWidth(shell, dragState.mode, dragState.area, dragState.startWidth + delta);
            event.preventDefault();
        });

        handle.addEventListener('pointerup', finishDrag);
        handle.addEventListener('pointercancel', finishDrag);

        handle.addEventListener('click', (event) => {
            if (!suppressNextClick) return;
            suppressNextClick = false;
            event.preventDefault();
            event.stopPropagation();
        }, true);
    }

    function closeRecordActionMenu(root) {
        root.querySelector('.yzm-record-action-menu')?.remove();
        root.querySelector('.yzm-vector-book-action-menu')?.remove();
        root.querySelector('.yzm-table-action-menu')?.remove();
    }

    function openRecordActionMenu(root, tableId, recordId, clientX, clientY) {
        const shell = root.querySelector('.yzm-shell');
        if (!shell || !tableId || !recordId) return;

        closeRecordActionMenu(root);

        const menu = document.createElement('div');
        menu.className = 'yzm-record-action-menu';

        const deleteButton = createIconButton('删除', 'fa-solid fa-trash-can', 'yzm-record-action-delete');
        deleteButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            deleteRecordById(root, tableId, recordId);
        });

        menu.appendChild(deleteButton);
        shell.appendChild(menu);

        const shellRect = shell.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        const x = Math.min(Math.max(clientX - shellRect.left, 6), shellRect.width - menuRect.width - 6);
        const y = Math.min(Math.max(clientY - shellRect.top, 6), shellRect.height - menuRect.height - 6);
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
    }

    function openVectorBookActionMenu(root, bookId, clientX, clientY) {
        const shell = root.querySelector('.yzm-shell');
        const store = getVectorStore();
        const book = store?.getBook?.(bookId);
        if (!shell || !store || !bookId || !book) return;

        closeRecordActionMenu(root);

        const menu = document.createElement('div');
        menu.className = 'yzm-record-action-menu yzm-vector-book-action-menu';

        const isBoundToCurrentChat = store.getActiveBooks().includes(bookId);
        const bindButton = createIconButton(
            isBoundToCurrentChat ? '取消绑定当前会话' : '绑定当前会话',
            isBoundToCurrentChat ? 'fa-solid fa-link-slash' : 'fa-solid fa-link',
            'yzm-record-action-delete yzm-record-action-hide'
        );
        bindButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            store.toggleActiveBook(bookId, !isBoundToCurrentChat);
            closeRecordActionMenu(root);
            renderVectorWorkspace(root, { selectFirstVisible: true });
        });

        const vectorizeButton = createIconButton('向量化', 'fa-solid fa-wand-magic-sparkles', 'yzm-record-action-delete yzm-record-action-muted');
        vectorizeButton.disabled = store.vectorizeQueues?.has(bookId) === true;
        vectorizeButton.addEventListener('click', async (event) => {
            event.preventDefault();
            event.stopPropagation();
            store.selectBook(bookId);
            closeRecordActionMenu(root);
            await handleVectorAction(root, 'vectorize-current-book');
        });

        const deleteButton = createIconButton('删除', 'fa-solid fa-trash-can', 'yzm-record-action-delete');
        deleteButton.addEventListener('click', async (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!window.confirm(`确定删除《${book.name}》吗？`)) return;
            await store.deleteBook(bookId);
            renderVectorWorkspace(root);
            closeRecordActionMenu(root);
        });

        menu.append(bindButton, vectorizeButton, deleteButton);
        shell.appendChild(menu);

        const shellRect = shell.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        const x = Math.min(Math.max(clientX - shellRect.left, 6), shellRect.width - menuRect.width - 6);
        const y = Math.min(Math.max(clientY - shellRect.top, 6), shellRect.height - menuRect.height - 6);
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
    }

    function openTableActionMenu(root, tableId, clientX, clientY) {
        const shell = root.querySelector('.yzm-shell');
        const table = getTables().find((entry) => entry.id === tableId);
        if (!shell || !tableId || !table) return;

        closeRecordActionMenu(root);

        const menu = document.createElement('div');
        menu.className = 'yzm-record-action-menu yzm-table-action-menu';

        if (isFixedTable(tableId)) {
            const fixedButton = createIconButton('固定表', 'fa-solid fa-lock', 'yzm-record-action-delete yzm-record-action-muted');
            fixedButton.disabled = true;
            menu.appendChild(fixedButton);
        } else if (isBuiltInTable(tableId)) {
            const hidden = !!table.hidden;
            const hideButton = createIconButton(hidden ? '取消隐藏' : '隐藏', hidden ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash', 'yzm-record-action-delete yzm-record-action-hide');
            hideButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                setTableHiddenById(root, tableId, !hidden);
            });
            menu.appendChild(hideButton);
        } else {
            const hidden = !!table.hidden;
            const hideButton = createIconButton(hidden ? '当前会话启用' : '当前会话停用', hidden ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash', 'yzm-record-action-delete yzm-record-action-hide');
            hideButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                setTableHiddenById(root, tableId, !hidden);
            });
            const deleteButton = createIconButton('删除', 'fa-solid fa-trash-can', 'yzm-record-action-delete');
            deleteButton.disabled = getTables().length <= 1;
            deleteButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                deleteTableById(root, tableId);
            });
            menu.append(hideButton, deleteButton);
        }

        shell.appendChild(menu);

        const shellRect = shell.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        const x = Math.min(Math.max(clientX - shellRect.left, 6), shellRect.width - menuRect.width - 6);
        const y = Math.min(Math.max(clientY - shellRect.top, 6), shellRect.height - menuRect.height - 6);
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
    }

    function renderTableWorkspace(root) {
        const tableContent = root.querySelector('.yzm-table-content-view');
        if (!tableContent) return;

        const activeTable = getActiveTable();
        tableContent.classList.toggle('yzm-character-table-content', activeTable?.id === 'character_profile');
        tableContent.classList.toggle('yzm-character-status-table-content', activeTable?.id === 'character_status');
        tableContent.replaceChildren(createTableWorkspaceView(activeTable));
    }

    function renderWorkspaceList(root) {
        if (activeWorkspaceView === 'table') renderPrimaryList(root);
        updateWorkspaceMode(root);
    }

    function refreshPrimaryListSelection(root, table, activeRecordId) {
        if (!isProgressivePrimaryTable(table)) {
            renderPrimaryList(root);
            return;
        }

        root?.querySelectorAll?.('.yzm-primary-list .yzm-primary-item[data-yzm-record-id]').forEach((item) => {
            const isActive = String(item.dataset.yzmRecordId || '') === String(activeRecordId || '');
            item.classList.toggle('yzm-primary-item-active', isActive);
            if (isActive) item.setAttribute('aria-current', 'true');
            else item.removeAttribute('aria-current');
        });
    }

    function replacePrimaryListChildren(list, nodes) {
        const scrollTop = list.scrollTop;
        list.replaceChildren(...nodes);
        list.scrollTop = scrollTop;
    }

    function applyPrimaryListSearch(root) {
        const query = String(root?.querySelector?.('.yzm-primary-search .yzm-search-input')?.value || '').trim().toLowerCase();
        root?.querySelectorAll?.('.yzm-primary-list .yzm-primary-item').forEach((item) => {
            const name = item.textContent?.toLowerCase() || '';
            item.hidden = !!query && !name.includes(query);
        });
        root?.querySelectorAll?.('.yzm-primary-list .yzm-primary-hidden-divider').forEach((divider) => {
            divider.hidden = !!query;
        });
    }

    function isProgressivePrimaryTable(table) {
        return PROGRESSIVE_PRIMARY_TABLE_IDS.has(String(table?.id || ''));
    }

    function primaryRecordMatchesQuery(table, record, query = '') {
        const normalizedQuery = String(query || '').trim().toLowerCase();
        if (!normalizedQuery) return true;
        const values = record?.values && typeof record.values === 'object'
            ? Object.values(record.values)
            : [];
        return [getRecordTitle(table, record), ...values]
            .map((value) => String(value || ''))
            .join(' ')
            .toLowerCase()
            .includes(normalizedQuery);
    }

    function createPrimaryLoadMoreItem(renderedCount, totalCount) {
        const button = createButton(
            `继续加载（${Math.max(0, totalCount - renderedCount)} 条）`,
            'yzm-primary-load-more',
        );
        button.dataset.yzmPrimaryLoadMore = 'true';
        button.setAttribute('aria-label', `已显示 ${renderedCount} 条，共 ${totalCount} 条，继续加载`);
        return button;
    }

    function loadMorePrimaryRecords(root) {
        const list = root?.querySelector?.('.yzm-primary-list');
        const table = getActiveTable();
        if (!list || !isProgressivePrimaryTable(table)) return false;
        const currentLimit = Math.max(0, Number.parseInt(list.dataset.yzmRenderLimit || '', 10) || PRIMARY_LIST_BATCH_SIZE);
        const totalCount = Math.max(0, Number.parseInt(list.dataset.yzmTotalCount || '', 10) || 0);
        if (currentLimit >= totalCount) return false;
        list.dataset.yzmRenderLimit = String(Math.min(totalCount, currentLimit + PRIMARY_LIST_BATCH_SIZE));
        renderPrimaryList(root);
        bindPanelInteractions(root);
        return true;
    }

    function renderPrimaryList(root, options = {}) {
        const list = root.querySelector('.yzm-primary-list');
        const table = getActiveTable();
        if (!list || !table) return;
        if (!isProgressivePrimaryTable(table)) {
            primaryCharacterAvatarObserver?.disconnect?.();
            primaryCharacterAvatarObserver = null;
            visiblePrimaryCharacterAvatarItems.clear();
        }

        list.classList.toggle('yzm-summary-primary-list', isSummaryLikeTable(table.id));
        list.classList.toggle('yzm-plot-primary-list', table.id === 'plot_summary');
        const activeRecordId = getActiveRecordId(table.id);
        if (table.id === 'plot_summary') {
            renderPlotPrimaryList(list);
            return;
        }

        if (isSummaryLikeTable(table.id)) {
            renderSummaryPrimaryList(list, table, activeRecordId);
            return;
        }

        const progressive = isProgressivePrimaryTable(table);
        const query = progressive
            ? String(root.querySelector('.yzm-primary-search .yzm-search-input')?.value || '').trim().toLowerCase()
            : '';
        const sourceRecords = getPrimaryDisplayRecords(table.id);
        const records = progressive
            ? sourceRecords.filter((record) => primaryRecordMatchesQuery(table, record, query))
            : sourceRecords;
        const renderKey = `${table.id}\u0000${query}`;
        if (progressive && (options.resetProgressive === true || list.dataset.yzmRenderKey !== renderKey)) {
            list.dataset.yzmRenderLimit = String(PRIMARY_LIST_BATCH_SIZE);
        }
        const requestedLimit = progressive
            ? Math.max(PRIMARY_LIST_BATCH_SIZE, Number.parseInt(list.dataset.yzmRenderLimit || '', 10) || PRIMARY_LIST_BATCH_SIZE)
            : records.length;
        const renderLimit = Math.min(records.length, requestedLimit);
        const renderedRecords = progressive ? records.slice(0, renderLimit) : records;
        const nodes = [];
        renderedRecords.forEach((record, index) => {
            const displayedAsVectorized = isRecordDisplayedAsVectorized(table.id, record);
            const previousDisplayedAsVectorized = renderedRecords[index - 1]
                ? isRecordDisplayedAsVectorized(table.id, renderedRecords[index - 1])
                : false;
            if (displayedAsVectorized && renderedRecords[index - 1] && !previousDisplayedAsVectorized) {
                nodes.push(createPrimaryHiddenDivider());
            }
            let item;
            if (table.id === 'character_profile') {
                item = createCharacterPrimaryItem(table, record, activeRecordId === record.id);
            } else if (table.id === 'character_status') {
                item = createCharacterStatusPrimaryItem(table, record, activeRecordId === record.id);
            } else if (table.id === 'item_tracking') {
                item = createItemPrimaryItem(table, record, activeRecordId === record.id);
            } else if (table.id === 'world_setting') {
                item = createWorldPrimaryItem(table, record, activeRecordId === record.id);
            } else {
                item = createButton(getRecordTitle(table, record), activeRecordId === record.id ? 'yzm-primary-item yzm-primary-item-active' : 'yzm-primary-item');
            }
            item.classList.toggle('yzm-primary-item-hidden', displayedAsVectorized);
            item.dataset.yzmRecordId = record.id;
            nodes.push(item);
        });
        if (progressive && renderLimit < records.length) {
            nodes.push(createPrimaryLoadMoreItem(renderLimit, records.length));
        }
        list.dataset.yzmRenderKey = renderKey;
        list.dataset.yzmRenderLimit = String(renderLimit);
        list.dataset.yzmTotalCount = String(records.length);
        replacePrimaryListChildren(list, nodes);
        if (progressive) observePrimaryCharacterAvatars(root, table);
        else applyPrimaryListSearch(root);
    }

    function renderSummaryPrimaryList(list, table, activeRecordId) {
        const records = getPrimaryDisplayRecords(table.id).filter((record) => summaryRecordMatchesPrimarySearch(record));
        const visibleRecords = records.filter((record) => !record.hidden);
        const hiddenRecords = records.filter((record) => record.hidden);
        const sortedRecords = [
            ...visibleRecords.filter((record) => getSummaryKind(record) === 'main'),
            ...visibleRecords.filter((record) => getSummaryKind(record) === 'branch'),
            ...hiddenRecords.filter((record) => getSummaryKind(record) === 'main'),
            ...hiddenRecords.filter((record) => getSummaryKind(record) === 'branch'),
        ];

        const nodes = [];
        sortedRecords.forEach((record, index) => {
            if (record.hidden && sortedRecords[index - 1] && !sortedRecords[index - 1].hidden) {
                nodes.push(createPrimaryHiddenDivider());
            }
            const item = createSummaryPrimaryItem(table, record, activeRecordId === record.id);
            item.classList.toggle('yzm-primary-item-hidden', !!record.hidden);
            item.dataset.yzmRecordId = record.id;
            nodes.push(item);
        });
        replacePrimaryListChildren(list, nodes);
    }

    function getPrimarySearchQuery() {
        return String(document.getElementById(ROOT_ID)?.querySelector('.yzm-primary-search .yzm-search-input')?.value || '').trim().toLowerCase();
    }

    function summaryRecordMatchesPrimarySearch(record) {
        const query = getPrimarySearchQuery();
        if (!query) return true;
        if (!record) return false;

        const ranges = [
            parseSummaryFloorRange(getSummaryFloorText(record)),
            getSummaryRecordTaskRange(record),
            ...getSummarySegments(record).map((segment) => parseSummaryFloorRange(segment.floor) || (Number.isFinite(Number(segment.floor)) ? { start: Number(segment.floor), end: Number(segment.floor) } : null)),
        ].filter(Boolean);
        const rangeQuery = query.match(/(\d+)\s*(?:-|~|－|—|至|到)\s*(\d+)/);
        if (rangeQuery) {
            const start = Number.parseInt(rangeQuery[1], 10);
            const end = Number.parseInt(rangeQuery[2], 10);
            if (Number.isFinite(start) && Number.isFinite(end)) {
                return ranges.some((range) => range.start === Math.min(start, end) && range.end === Math.max(start, end));
            }
        }

        const floorMatches = query.match(/\d+/g) || [];
        if (floorMatches.length) {
            const matchesFloor = floorMatches.some((value) => {
                const floor = Number.parseInt(value, 10);
                if (!Number.isFinite(floor)) return false;
                return ranges.some((range) => floor >= range.start && floor <= range.end);
            });
            if (matchesFloor) return true;
        }

        const values = record?.values && typeof record.values === 'object' ? record.values : {};
        const segmentText = getSummarySegments(record)
            .map((segment) => [segment.floor, segment.summary, segment.unresolved, segment.remark].filter(Boolean).join(' '))
            .join(' ');
        const haystack = [
            getSummaryPrimaryTitle(getTables().find((table) => table.id === 'memory_summary') || getActiveTable(), record),
            getSummaryFloorText(record),
            ...Object.values(values).map((value) => String(value || '')),
            segmentText,
        ].join(' ').toLowerCase();
        return haystack.includes(query);
    }

    function createPrimaryHiddenDivider() {
        const divider = document.createElement('div');
        divider.className = 'yzm-primary-hidden-divider';
        divider.setAttribute('aria-hidden', 'true');
        return divider;
    }

    function renderPlotPrimaryList(list) {
        const record = getPlotSummaryRecord({ save: false });
        const mainCount = getPlotSummaryItems(getRecordValue(record, '主线'), {
            metadata: record?.plotItemMeta?.main,
            preserveDistinctMetadata: true,
        }).length;
        const branchCount = getPlotSummaryItems(getRecordValue(record, '支线'), {
            metadata: record?.plotItemMeta?.branch,
            preserveDistinctMetadata: true,
        }).length;
        const entries = [
            { kind: 'main', title: '主线摘要', icon: 'fa-solid fa-timeline', count: mainCount, hidden: isPlotSummaryKindHidden(record, 'main') },
            { kind: 'branch', title: '支线摘要', icon: 'fa-solid fa-code-branch', count: branchCount, hidden: isPlotSummaryKindHidden(record, 'branch') },
        ].filter((entry) => entry.count > 0 || record?.manualPlotKinds?.[entry.kind] === true);
        if (entries.length && !entries.some((entry) => entry.kind === activePlotSummaryKind)) {
            activePlotSummaryKind = (entries.find((entry) => !entry.hidden) || entries[0]).kind;
        }
        const displayEntries = [
            ...entries.filter((entry) => !entry.hidden),
            ...entries.filter((entry) => entry.hidden),
        ];
        const nodes = [];
        displayEntries.forEach((entry, index) => {
            if (entry.hidden && displayEntries[index - 1] && !displayEntries[index - 1].hidden) {
                nodes.push(createPrimaryHiddenDivider());
            }
            nodes.push(createPlotPrimaryItem(entry.kind, entry.title, entry.icon, entry.count, entry.hidden));
        });

        replacePrimaryListChildren(list, nodes);
    }

    function createPlotPrimaryItem(kind, titleText, iconClassName, count, hidden = false) {
        const item = createButton('', activePlotSummaryKind === kind ? 'yzm-primary-item yzm-primary-character-item yzm-primary-plot-summary-item yzm-primary-item-active yzm-plot-primary-item-active' : 'yzm-primary-item yzm-primary-character-item yzm-primary-plot-summary-item');
        item.classList.add(kind === 'branch' ? 'yzm-plot-primary-branch' : 'yzm-plot-primary-main');
        item.classList.toggle('yzm-primary-item-hidden', !!hidden);
        item.dataset.yzmPlotKind = kind;

        const avatar = document.createElement('div');
        avatar.className = 'yzm-primary-character-avatar yzm-primary-plot-summary-avatar';
        avatar.appendChild(createIconNode(iconClassName, ''));

        const content = document.createElement('div');
        content.className = 'yzm-primary-character-info';

        const title = document.createElement('div');
        title.className = 'yzm-primary-character-name';
        title.textContent = titleText;

        const meta = document.createElement('div');
        meta.className = 'yzm-primary-character-meta';
        meta.textContent = `${count} 条摘要`;

        content.append(title, meta);
        item.append(avatar, content);
        return item;
    }

    function getSummarySectionIcon(table, kind) {
        return kind === 'branch' ? 'fa-solid fa-code-branch' : 'fa-solid fa-book-open';
    }

    function createSummaryPrimarySection(title, records, table, activeRecordId, kind) {
        const section = document.createElement('section');
        section.className = 'yzm-summary-primary-section';

        const header = document.createElement('div');
        header.className = 'yzm-summary-primary-section-title';
        header.append(createIconNode(getSummarySectionIcon(table, kind), ''), document.createTextNode(title));

        const body = document.createElement('div');
        body.className = 'yzm-summary-primary-section-body';
        records.forEach((record) => {
            const item = createSummaryPrimaryItem(table, record, activeRecordId === record.id);
            item.dataset.yzmRecordId = record.id;
            body.appendChild(item);
        });

        section.append(header, body);
        return section;
    }

    function updateWorkspaceMode(root) {
        const isConfig = activeWorkspaceView === 'config';
        const isVector = activeWorkspaceView === 'vector';
        const isApi = activeWorkspaceView === 'api';
        const isTrace = activeWorkspaceView === 'trace';
        const isSummaryTool = activeWorkspaceView === 'summaryTool';
        const isScheme = activeWorkspaceView === 'scheme';
        root.querySelector('.yzm-workspace')?.classList.toggle('yzm-config-mode', isConfig);
        root.querySelector('.yzm-workspace')?.classList.toggle('yzm-vector-mode', isVector);
        root.querySelector('.yzm-workspace')?.classList.toggle('yzm-api-mode', isApi);
        root.querySelector('.yzm-workspace')?.classList.toggle('yzm-trace-mode', isTrace);
        root.querySelector('.yzm-workspace')?.classList.toggle('yzm-summary-tool-mode', isSummaryTool);
        root.querySelector('.yzm-workspace')?.classList.toggle('yzm-scheme-mode', isScheme);
        root.querySelectorAll('.yzm-nav-table').forEach((item) => {
            item.classList.toggle('yzm-nav-table-active', activeWorkspaceView === 'table' && item.dataset.yzmTableId === getState().activeTableId);
        });
        root.querySelector('.yzm-primary-header')?.toggleAttribute('hidden', isConfig || isVector || isApi || isTrace || isSummaryTool || isScheme);
        root.querySelector('.yzm-primary-search')?.toggleAttribute('hidden', isConfig || isVector || isApi || isTrace || isSummaryTool || isScheme);
        root.querySelector('.yzm-primary-list')?.toggleAttribute('hidden', isConfig || isVector || isApi || isTrace || isSummaryTool || isScheme);
        root.querySelector('.yzm-config-primary-header')?.toggleAttribute('hidden', !isConfig);
        root.querySelector('.yzm-config-nav-list')?.toggleAttribute('hidden', !isConfig);
        root.querySelector('.yzm-trace-primary-header')?.toggleAttribute('hidden', !isTrace);
        root.querySelector('.yzm-trace-nav-list')?.toggleAttribute('hidden', !isTrace);
        root.querySelector('.yzm-summary-tool-primary-header')?.toggleAttribute('hidden', !isSummaryTool);
        root.querySelector('.yzm-summary-tool-nav-list')?.toggleAttribute('hidden', !isSummaryTool);
        root.querySelector('.yzm-api-primary-header')?.toggleAttribute('hidden', !isApi);
        root.querySelector('.yzm-api-nav-list')?.toggleAttribute('hidden', !isApi);
        root.querySelector('.yzm-scheme-primary-header')?.toggleAttribute('hidden', !isScheme);
        root.querySelector('.yzm-scheme-nav-list')?.toggleAttribute('hidden', !isScheme);
        root.querySelector('.yzm-vector-primary-view')?.toggleAttribute('hidden', !isVector);
        root.querySelector('.yzm-table-content-view')?.toggleAttribute('hidden', isConfig || isVector || isApi || isTrace || isSummaryTool || isScheme);
        root.querySelector('.yzm-config-view')?.toggleAttribute('hidden', !isConfig);
        root.querySelector('.yzm-trace-view')?.toggleAttribute('hidden', !isTrace);
        root.querySelector('.yzm-summary-tool-view')?.toggleAttribute('hidden', !isSummaryTool);
        root.querySelector('.yzm-api-view')?.toggleAttribute('hidden', !isApi);
        root.querySelector('.yzm-scheme-view')?.toggleAttribute('hidden', !isScheme);
        root.querySelector('.yzm-vector-workspace-view')?.toggleAttribute('hidden', !isVector);
    }

    function createConfigNavList() {
        const list = document.createElement('div');
        list.className = 'yzm-config-nav-list';
        list.hidden = true;

        CONFIG_SECTIONS.forEach((section) => {
            const item = createIconButton(section.label, section.icon, section.id === activeConfigSectionId
                ? 'yzm-config-nav-item yzm-config-nav-item-active'
                : 'yzm-config-nav-item');
            item.dataset.yzmConfigSectionId = section.id;
            list.appendChild(item);
        });

        return list;
    }

    function createApiNavList() {
        const list = document.createElement('div');
        list.className = 'yzm-api-nav-list';
        list.hidden = true;

        API_SECTIONS.forEach((section) => {
            const item = createIconButton(section.label, section.icon, section.id === activeApiSectionId
                ? 'yzm-api-nav-item yzm-api-nav-item-active'
                : 'yzm-api-nav-item');
            item.dataset.yzmApiSectionId = section.id;
            list.appendChild(item);
        });

        return list;
    }

    function createTraceNavList() {
        const list = document.createElement('div');
        list.className = 'yzm-trace-nav-list';
        list.hidden = true;

        TRACE_SECTIONS.forEach((section) => {
            const item = createIconButton(section.label, section.icon, section.id === activeTraceSectionId
                ? 'yzm-trace-nav-item yzm-trace-nav-item-active'
                : 'yzm-trace-nav-item');
            item.dataset.yzmTraceSectionId = section.id;
            list.appendChild(item);
        });

        return list;
    }

    function createSummaryToolNavList() {
        const list = document.createElement('div');
        list.className = 'yzm-summary-tool-nav-list';
        list.hidden = true;

        SUMMARY_TOOL_SECTIONS.forEach((section) => {
            const item = createIconButton(section.label, section.icon, section.id === activeSummaryToolSectionId
                ? 'yzm-summary-tool-nav-item yzm-summary-tool-nav-item-active'
                : 'yzm-summary-tool-nav-item');
            item.dataset.yzmSummaryToolSectionId = section.id;
            list.appendChild(item);
        });

        return list;
    }

    function createPromptSchemeNavList() {
        const list = document.createElement('div');
        list.className = 'yzm-scheme-nav-list';
        list.hidden = true;

        PROMPT_SCHEME_SECTIONS.forEach((section) => {
            const item = createButton('', section.id === activePromptSchemeSectionId
                ? 'yzm-scheme-nav-item yzm-scheme-nav-item-active'
                : 'yzm-scheme-nav-item');
            item.dataset.yzmSchemeSectionId = section.id;
            const text = document.createElement('span');
            text.className = 'yzm-scheme-nav-text';
            const title = document.createElement('strong');
            title.textContent = section.label;
            text.appendChild(title);
            item.append(createIconNode(section.icon, ''), text);
            list.appendChild(item);
        });

        return list;
    }

    function getVectorDisplayBookName(book) {
        const name = String(book?.name || '').trim() || '未命名书籍';
        const kind = String(book?.kind || '').trim();
        const managedKinds = ['summary', 'character_profile', 'item_tracking', 'world_setting'];
        if (!managedKinds.includes(kind)) return name;
        const managedName = kind === 'summary' && book?.autoName !== false && !/\s*[-·]\s*记忆总结\s*$/.test(name)
            ? `${name} - 记忆总结`
            : name;
        return managedName.replace(
            /\s*-\s*\d{4}-\d{2}-\d{2}@\d{1,2}h\d{1,2}m\d{1,2}s(?:\d+ms)?(?=\s*[·-]\s*(?:记忆总结|角色档案|物品追踪|世界设定)\s*$)/i,
            ''
        ).trim();
    }

    function createVectorPrimaryView() {
        const view = document.createElement('div');
        view.className = 'yzm-vector-primary-view';
        const store = getVectorStore();
        const allBooks = store?.listBooks?.() || [];
        const query = vectorUiState.bookQuery.trim().toLowerCase();
        const filteredBooks = query ? allBooks.filter((book) => book.name.toLowerCase().includes(query)) : allBooks;

        const header = document.createElement('div');
        header.className = 'yzm-vector-primary-header';
        header.append(createIconNode('fa-solid fa-database', ''), document.createTextNode('我的书架'));

        const controls = document.createElement('div');
        controls.className = 'yzm-vector-primary-controls';
        const search = createSearchBox('搜索书名...', 'yzm-vector-book-search');
        const searchInput = search.querySelector('.yzm-search-input');
        if (searchInput) searchInput.value = vectorUiState.bookQuery;
        controls.appendChild(search);

        const table = document.createElement('div');
        table.className = 'yzm-vector-book-table';
        table.append(createVectorBookHeader());
        if (filteredBooks.length) {
            table.append(...filteredBooks.map(createVectorBookRow));
        } else {
            table.appendChild(createVectorEmptyState(allBooks.length ? '没有匹配的书籍' : '暂无向量化书籍'));
        }

        const bookFile = document.createElement('input');
        bookFile.type = 'file';
        bookFile.accept = '.txt,text/plain';
        bookFile.hidden = true;
        bookFile.dataset.yzmVectorFile = 'book';

        const backupFile = document.createElement('input');
        backupFile.type = 'file';
        backupFile.accept = '.txt,application/json,text/plain';
        backupFile.hidden = true;
        backupFile.dataset.yzmVectorFile = 'backup';

        view.append(header, controls, table, bookFile, backupFile);
        return view;
    }

    function createVectorBookHeader() {
        const header = document.createElement('div');
        header.className = 'yzm-vector-book-row yzm-vector-book-head';
        header.append(
            createVectorHeadCell('书名'),
            createVectorHeadCell('向量化状态')
        );
        return header;
    }

    function createVectorHeadCell(text) {
        const cell = document.createElement('span');
        cell.textContent = text;
        return cell;
    }

    function createVectorBookRow(book) {
        const displayName = getVectorDisplayBookName(book);
        const row = document.createElement('button');
        row.type = 'button';
        row.className = [
            'yzm-vector-book-row',
            book.selected ? 'yzm-vector-book-row-active' : '',
            book.active ? 'yzm-vector-book-row-bound' : '',
        ].filter(Boolean).join(' ');
        row.dataset.yzmVectorBookId = book.id;
        row.title = displayName;
        row.setAttribute('aria-label', displayName);

        const icon = document.createElement('span');
        icon.className = 'yzm-vector-book-icon';
        icon.appendChild(createIconNode('fa-solid fa-book-open', ''));

        const name = document.createElement('span');
        name.className = 'yzm-vector-book-name';
        name.textContent = displayName;
        name.title = displayName;

        row.append(icon, name, createVectorStatus(book));
        return row;
    }

    function createVectorStatus(book) {
        const wrap = document.createElement('span');
        wrap.className = 'yzm-vector-status-wrap';
        const status = document.createElement('span');
        status.className = `yzm-vector-status yzm-vector-status-${book.status}`;
        status.textContent = getVectorStatusText(book.status);
        wrap.appendChild(status);
        return wrap;
    }

    function getVectorStatusText(status) {
        if (status === 'done') return '已完成';
        if (status === 'running') return '进行中';
        if (status === 'failed') return '已失败';
        return '待向量化';
    }

    function createVectorPager(kind, currentPage, totalPages) {
        const pager = document.createElement('div');
        pager.className = 'yzm-vector-pager';
        const previous = createIconButton('上一页', 'fa-solid fa-chevron-left', 'yzm-vector-page-button');
        previous.dataset.yzmVectorPage = kind;
        previous.dataset.yzmVectorPageDelta = '-1';
        previous.disabled = currentPage <= 1;

        const current = createButton(String(currentPage), 'yzm-vector-page-button yzm-vector-page-current');
        current.disabled = true;
        current.title = `第 ${currentPage} / ${totalPages} 页`;

        const next = createIconButton('下一页', 'fa-solid fa-chevron-right', 'yzm-vector-page-button');
        next.dataset.yzmVectorPage = kind;
        next.dataset.yzmVectorPageDelta = '1';
        next.disabled = currentPage >= totalPages;

        pager.append(previous, current, next);
        return pager;
    }

    function createVectorWorkspaceView() {
        const view = document.createElement('div');
        view.className = 'yzm-vector-workspace-view';
        const store = getVectorStore();
        const book = store?.getBook?.();
        if (!book) {
            view.appendChild(createVectorEmptyDetail());
            return view;
        }
        view.append(
            createVectorDetailHero(book),
            createVectorCompletionCard(book),
            createVectorSegmentPanel(book)
        );
        updateVectorProgressView(view);
        return view;
    }

    function updateVectorProgressView(root) {
        const store = getVectorStore();
        const book = store?.getBook?.();
        if (!book) return;
        const stats = store.getBookStats(book);
        const job = store.getVectorJob?.();
        const displayName = getVectorDisplayBookName(book);
        const setText = (selector, value) => {
            const node = root.querySelector(selector);
            if (node && node.textContent !== String(value)) node.textContent = String(value);
        };
        setText('.yzm-vector-detail-title-text', job?.running
            ? `${displayName}（${stats.done}/${stats.total}）` : displayName);
        setText('[data-yzm-vector-metric="维度"] strong', stats.dimension || '未生成');
        setText('[data-yzm-vector-metric="进度"] strong', `${stats.progress}%`);
        const fill = root.querySelector('.yzm-vector-metric-bar > span');
        if (fill) fill.style.width = `${stats.progress}%`;
        setText('[data-yzm-vector-stat="总分段"] strong', stats.total.toLocaleString());
        setText('[data-yzm-vector-stat="已向量化"] strong', stats.done.toLocaleString());
        setText('[data-yzm-vector-stat="待处理"] strong', Math.max(0, stats.total - stats.done).toLocaleString());
        setText('[data-yzm-vector-stat="更新时间"] strong', formatVectorDate(book.updateTime));
        const complete = stats.total > 0 && stats.done >= stats.total;
        const label = job?.running ? (job.phase === 'retrying' ? '连接重试中' : '正在向量化')
            : job?.phase === 'failed' ? '向量化已停止' : complete ? '向量化已完成' : '等待向量化';
        const title = root.querySelector('.yzm-vector-complete-title');
        if (title?.lastChild) title.lastChild.textContent = label;
        setText('.yzm-vector-complete-desc', job?.running
            ? job.phase === 'retrying' ? `请求暂时失败，正在重试（${job.retries}/2）；已完成分段保留。`
                : `已完成 ${stats.done}/${stats.total} 段，正在等待本批结果。`
            : job?.phase === 'failed' ? `已完成 ${stats.done}/${stats.total} 段。${job.error} 修复后可再次向量化，继续未完成分段。`
                : complete ? '当前书籍所有分段已建立索引。' : '当前书籍仍有分段未建立索引。');
        root.querySelectorAll('[data-yzm-vector-segment-index]').forEach((row) => {
            const status = row.querySelector('.yzm-vector-status');
            const done = book.vectorized?.[Number(row.dataset.yzmVectorSegmentIndex)] === true;
            if (status) {
                status.className = `yzm-vector-status yzm-vector-status-${done ? 'done' : 'pending'}`;
                status.textContent = done ? '已完成' : '待向量化';
            }
        });
        root.querySelectorAll('[data-yzm-vector-book-id]').forEach((row) => {
            const id = row.dataset.yzmVectorBookId;
            const rowBook = store.getBook(id);
            const status = row.querySelector('.yzm-vector-status');
            if (!rowBook || !status) return;
            const rowJob = store.getVectorJob?.(id);
            const state = rowJob?.running ? 'running' : rowJob?.phase === 'failed' ? 'failed' : store.getBookStats(rowBook).status;
            status.className = `yzm-vector-status yzm-vector-status-${state}`;
            status.textContent = getVectorStatusText(state);
        });
    }

    function createVectorEmptyDetail() {
        const panel = document.createElement('section');
        panel.className = 'yzm-vector-empty-detail';
        panel.appendChild(createVectorMoreMenu());

        const content = document.createElement('div');
        content.className = 'yzm-vector-empty-detail-content';
        content.append(
            createIconNode('fa-solid fa-book-open', ''),
            document.createTextNode('暂无选中的向量化书籍')
        );
        panel.appendChild(content);
        return panel;
    }

    function createVectorEmptyState(text) {
        const empty = document.createElement('div');
        empty.className = 'yzm-vector-empty-state';
        empty.append(
            createIconNode('fa-regular fa-folder-open', ''),
            document.createTextNode(text)
        );
        return empty;
    }

    function createVectorDetailHero(book) {
        const hero = document.createElement('section');
        hero.className = 'yzm-vector-detail-hero';
        const stats = getVectorStore()?.getBookStats?.(book) || { total: 0, progress: 0 };

        const cover = document.createElement('div');
        cover.className = 'yzm-vector-book-cover';
        cover.appendChild(createIconNode('fa-solid fa-book-open', ''));

        const info = document.createElement('div');
        info.className = 'yzm-vector-detail-info';
        const title = document.createElement('div');
        title.className = 'yzm-vector-detail-title';
        const titleText = document.createElement('span');
        titleText.className = 'yzm-vector-detail-title-text';
        titleText.textContent = getVectorDisplayBookName(book);
        const renameButton = createIconButton('改名', 'fa-solid fa-pen', 'yzm-vector-rename-button');
        renameButton.dataset.yzmVectorAction = 'rename';
        title.append(titleText, renameButton);
        const metrics = document.createElement('div');
        metrics.className = 'yzm-vector-detail-metrics';
        metrics.append(
            createVectorMetric('维度', stats.dimension ? String(stats.dimension) : '未生成'),
            createVectorMetric('进度', `${stats.progress}%`, true, stats.progress)
        );
        info.append(title, metrics);

        const more = createVectorMoreMenu(true);
        hero.append(cover, info, more);
        return hero;
    }

    function createVectorMetric(label, value, withBar = false, progress = 0) {
        const metric = document.createElement('div');
        metric.className = 'yzm-vector-metric';
        metric.dataset.yzmVectorMetric = label;
        const labelNode = document.createElement('span');
        labelNode.textContent = label;
        const valueNode = document.createElement('strong');
        valueNode.textContent = value;
        metric.append(labelNode, valueNode);
        if (withBar) {
            const bar = document.createElement('span');
            bar.className = 'yzm-vector-metric-bar';
            const fill = document.createElement('span');
            fill.style.width = `${Math.min(Math.max(progress, 0), 100)}%`;
            bar.appendChild(fill);
            metric.appendChild(bar);
        }
        return metric;
    }

    function createVectorMoreMenu(hasCurrentBook = false) {
        const wrap = document.createElement('div');
        wrap.className = 'yzm-vector-more';
        const button = createIconButton('更多', 'fa-solid fa-ellipsis-vertical', 'yzm-vector-more-button');
        const menu = document.createElement('div');
        menu.className = 'yzm-vector-more-menu';
        menu.hidden = true;
        const exportCurrentButton = createVectorActionButton('export-current-book', '导出当前书籍备份', 'fa-solid fa-file-export');
        exportCurrentButton.disabled = !hasCurrentBook;
        menu.append(
            createVectorActionButton('new-book', '新建空白书', 'fa-solid fa-plus'),
            createVectorActionButton('import-book', '导入新书（TXT）', 'fa-solid fa-file-import'),
            createVectorActionButton('import-backup', '导入书籍备份', 'fa-solid fa-box-archive'),
            exportCurrentButton,
            createVectorActionButton('export-backup', '导出全部书籍备份', 'fa-solid fa-upload'),
            createVectorActionButton('clear-all', '清空全部书籍', 'fa-solid fa-trash-can', true)
        );
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            menu.hidden = !menu.hidden;
        });
        wrap.append(button, menu);
        return wrap;
    }

    function createVectorActionButton(action, label, iconClassName, danger = false) {
        const button = createIconButton(label, iconClassName, danger ? 'yzm-vector-more-item yzm-vector-more-danger' : 'yzm-vector-more-item');
        button.dataset.yzmVectorAction = action;
        return button;
    }

    function createVectorCompletionCard(book) {
        const card = document.createElement('section');
        card.className = 'yzm-vector-complete-card';
        const bookStats = getVectorStore()?.getBookStats?.(book) || { total: 0, done: 0, progress: 0, status: 'pending' };
        const isDone = bookStats.total > 0 && bookStats.done >= bookStats.total;
        const status = document.createElement('div');
        status.className = 'yzm-vector-complete-title';
        status.append(
            createIconNode(isDone ? 'fa-solid fa-circle-check' : 'fa-regular fa-clock', ''),
            document.createTextNode(isDone ? '向量化已完成' : '等待向量化')
        );
        const desc = document.createElement('div');
        desc.className = 'yzm-vector-complete-desc';
        desc.textContent = isDone ? '当前书籍所有分段已建立索引。' : '当前书籍仍有分段未建立索引。';
        const statsGrid = document.createElement('div');
        statsGrid.className = 'yzm-vector-complete-stats';
        [
            ['总分段', bookStats.total.toLocaleString()],
            ['已向量化', bookStats.done.toLocaleString()],
            ['待处理', Math.max(bookStats.total - bookStats.done, 0).toLocaleString()],
            ['更新时间', formatVectorDate(book.updateTime)],
        ].forEach(([label, value]) => statsGrid.appendChild(createVectorStat(label, value)));
        card.append(status, desc, statsGrid);
        return card;
    }

    function createVectorStat(label, value) {
        const item = document.createElement('div');
        item.className = 'yzm-vector-stat';
        item.dataset.yzmVectorStat = label;
        const labelNode = document.createElement('span');
        labelNode.textContent = label;
        const valueNode = document.createElement('strong');
        valueNode.textContent = value;
        item.append(labelNode, valueNode);
        return item;
    }

    function createVectorSegmentPanel(book) {
        const panel = document.createElement('section');
        panel.className = 'yzm-vector-segment-panel';
        const query = vectorUiState.segmentQuery.trim().toLowerCase();
        const segments = (book.chunks || []).map((text, index) => ({
            id: String(index + 1),
            index,
            text,
            status: book.vectorized?.[index] ? 'done' : 'pending',
        }));
        const filteredSegments = query ? segments.filter((segment) => segment.text.toLowerCase().includes(query)) : segments;
        const page = paginateItems(filteredSegments, vectorUiState.segmentPage, VECTOR_SEGMENT_PAGE_SIZE);
        vectorUiState.segmentPage = page.currentPage;

        const header = document.createElement('div');
        header.className = 'yzm-vector-segment-header';
        const search = createSearchBox('搜索分段内容...', 'yzm-vector-segment-search');
        const searchInput = search.querySelector('.yzm-search-input');
        if (searchInput) searchInput.value = vectorUiState.segmentQuery;
        const exportButton = createIconButton('导出', 'fa-solid fa-download', 'yzm-vector-export-button');
        exportButton.dataset.yzmVectorAction = 'export-current-book';
        header.append(search, exportButton);

        const table = document.createElement('div');
        table.className = 'yzm-vector-segment-table';
        table.append(createVectorSegmentHead());
        if (page.items.length) {
            table.append(...page.items.map(createVectorSegmentRow));
        } else {
            table.appendChild(createVectorEmptyState(segments.length ? '没有匹配的分段' : '暂无分段内容'));
        }

        panel.append(header, table);
        if (page.totalPages > 1) {
            const footer = document.createElement('div');
            footer.className = 'yzm-vector-segment-footer';
            footer.appendChild(createVectorPager('segment', page.currentPage, page.totalPages));
            panel.appendChild(footer);
        }
        return panel;
    }

    function createVectorSegmentHead() {
        const row = document.createElement('div');
        row.className = 'yzm-vector-segment-row yzm-vector-segment-head';
        ['ID', '内容', '向量化状态'].forEach((text) => {
            const cell = document.createElement('span');
            cell.textContent = text;
            row.appendChild(cell);
        });
        return row;
    }

    function createVectorSegmentRow(segment) {
        const row = document.createElement('div');
        row.className = 'yzm-vector-segment-row';
        row.dataset.yzmVectorSegmentIndex = String(segment.index);
        row.setAttribute('role', 'button');
        row.setAttribute('tabindex', '0');
        row.setAttribute('aria-label', `编辑分段 ${segment.id}`);
        row.title = '点击编辑分段内容';
        const id = document.createElement('span');
        id.textContent = segment.id;
        const text = document.createElement('span');
        text.className = 'yzm-vector-segment-text';
        text.textContent = segment.text;
        const status = document.createElement('span');
        status.className = `yzm-vector-status yzm-vector-status-${segment.status}`;
        status.textContent = getVectorStatusText(segment.status);
        row.append(id, text, status);
        return row;
    }

    function openVectorSegmentEditor(root, segmentIndex) {
        const store = getVectorStore();
        const book = store?.getBook?.();
        const bookId = String(store?.selectedBookId || '');
        const index = Number.parseInt(segmentIndex, 10);
        if (!book || !bookId || !Number.isFinite(index) || index < 0) return;
        const text = String(book.chunks?.[index] || '');
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-vector-preview-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-vector-preview-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-vector-preview-dialog';
        dialog.setAttribute('aria-label', `编辑分段 ${index + 1}`);

        const header = document.createElement('div');
        header.className = 'yzm-structure-header yzm-vector-preview-header';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'yzm-vector-preview-title-wrap';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title yzm-vector-preview-title';
        title.textContent = `分段 ${index + 1}`;
        const meta = document.createElement('span');
        meta.className = 'yzm-vector-preview-meta';
        meta.textContent = `${book.name || '未命名书籍'} · ${text.length.toLocaleString()} 字`;
        titleWrap.append(title, meta);

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭分段编辑');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const content = document.createElement('textarea');
        content.className = 'yzm-vector-preview-content yzm-vector-segment-editor';
        content.value = text;
        content.setAttribute('aria-label', `分段 ${index + 1} 内容`);

        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions yzm-vector-segment-actions';
        const save = createIconButton('保存', 'fa-solid fa-floppy-disk', 'yzm-add-table-confirm yzm-vector-segment-save');
        actions.appendChild(save);

        let saving = false;
        const removeEditor = () => removePluginElement(overlay);
        const closeModal = () => {
            if (!saving) removeEditor();
        };
        const saveSegment = async () => {
            if (saving) return;
            const nextText = String(content.value || '').trim();
            if (!nextText) {
                content.focus();
                return;
            }
            if (nextText === text) {
                removeEditor();
                return;
            }

            saving = true;
            save.disabled = true;
            close.disabled = true;
            content.disabled = true;
            save.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>保存中</span>';
            try {
                await store.updateBookChunk(bookId, index, nextText);
                removeEditor();
                refreshVectorAfterAction(root);
            } catch (error) {
                const message = String(error?.message || error || '分段保存失败');
                if (error?.vectorSegmentSaved === true) {
                    removeEditor();
                    refreshVectorAfterAction(root);
                    window.alert(`文本已保存，但该分段重新向量化失败：${message}`);
                    return;
                }
                window.alert(message);
                saving = false;
                save.disabled = false;
                close.disabled = false;
                content.disabled = false;
                save.innerHTML = '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i><span>保存</span>';
                content.focus();
            }
        };

        close.addEventListener('click', closeModal);
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        content.addEventListener('input', () => {
            meta.textContent = `${book.name || '未命名书籍'} · ${content.value.length.toLocaleString()} 字`;
        });
        save.addEventListener('click', saveSegment);

        header.append(titleWrap, close);
        dialog.append(header, content, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);
    }

    async function ensureVectorStoreReady() {
        const store = getVectorStore();
        if (!store) return null;
        await store.whenReady?.();
        return store;
    }

    function refreshVectorAfterAction(root) {
        renderVectorWorkspace(root);
        root.querySelectorAll('.yzm-vector-more-menu').forEach((menu) => {
            menu.hidden = true;
        });
    }

    async function syncSummaryToVectorBook(options = {}) {
        const store = await ensureVectorStoreReady();
        if (!store) return { success: false, error: '向量书模块尚未加载' };
        const result = await store.syncSummaryToBook(getSummaryVectorChunks(), getStorage()?.getCurrentSessionId?.() || 'default', getCurrentChatVectorBookName());
        if (!result.success) return result;
        const hiddenSummaryCount = options.hideAfterSync === true ? hideSummaryRecordsAfterVectorSync() : 0;
        if (options.vectorize === true && result.removed !== true && result.count > 0) {
            const vectorizeResult = await store.vectorizeBook(result.bookId, options.onProgress || null);
            return { ...result, vectorized: true, vectorizeResult, hiddenSummaryCount };
        }
        return { ...result, vectorized: false, hiddenSummaryCount };
    }

    async function syncSummaryToWorldbook() {
        const manager = YuzukiMemory.WorldbookManager;
        if (!manager?.syncSummaryEntriesToWorldbook) return { success: false, error: '世界书同步模块尚未加载' };
        return manager.syncSummaryEntriesToWorldbook(
            getSummaryWorldbookEntries(),
            getStorage()?.getCurrentSessionId?.() || 'default',
            getCurrentChatVectorBookName()
        );
    }

    async function syncCharacterProfilesToVectorBook(options = {}) {
        const store = await ensureVectorStoreReady();
        if (!store) return { success: false, error: '向量书模块尚未加载' };
        const result = await store.syncCharacterProfilesToBook(getCharacterVectorChunks(), getStorage()?.getCurrentSessionId?.() || 'default', `${getCurrentChatVectorBookName()} · 角色档案`);
        if (!result.success) return result;
        if (options.vectorize === true && result.removed !== true && result.count > 0) {
            const vectorizeResult = await store.vectorizeBook(result.bookId, options.onProgress || null);
            return { ...result, vectorized: true, vectorizeResult };
        }
        return { ...result, vectorized: false };
    }

    async function syncItemTrackingToVectorBook(options = {}) {
        const store = await ensureVectorStoreReady();
        if (!store) return { success: false, error: '向量书模块尚未加载' };
        const result = await store.syncItemTrackingToBook(getItemTrackingVectorChunks(), getStorage()?.getCurrentSessionId?.() || 'default', `${getCurrentChatVectorBookName()} · 物品追踪`);
        if (!result.success) return result;
        if (options.vectorize === true && result.removed !== true && result.count > 0) {
            const vectorizeResult = await store.vectorizeBook(result.bookId, options.onProgress || null);
            return { ...result, vectorized: true, vectorizeResult };
        }
        return { ...result, vectorized: false };
    }

    async function syncWorldSettingsToVectorBook(options = {}) {
        const store = await ensureVectorStoreReady();
        if (!store) return { success: false, error: '向量书模块尚未加载' };
        const result = await store.syncWorldSettingsToBook(getWorldSettingVectorChunks(), getStorage()?.getCurrentSessionId?.() || 'default', `${getCurrentChatVectorBookName()} · 世界设定`);
        if (!result.success) return result;
        if (options.vectorize === true && result.removed !== true && result.count > 0) {
            const vectorizeResult = await store.vectorizeBook(result.bookId, options.onProgress || null);
            return { ...result, vectorized: true, vectorizeResult };
        }
        return { ...result, vectorized: false };
    }

    function hasCharacterVectorRecords() {
        return isTableAutoVectorizeEnabled('character_profile')
            || getRecords('character_profile').some((record) => record?.characterVectorSynced === true);
    }

    function hasItemTrackingVectorRecords() {
        return isTableAutoVectorizeEnabled('item_tracking')
            || getRecords('item_tracking').some((record) => record?.itemTrackingVectorSynced === true);
    }

    function hasWorldSettingVectorRecords() {
        return isTableAutoVectorizeEnabled('world_setting')
            || getRecords('world_setting').some((record) => record?.worldSettingVectorSynced === true);
    }

    function hasManagedVectorBook(tableId) {
        const config = getManagedVectorTableConfig(tableId);
        const store = getVectorStore();
        const sessionId = getStorage()?.getCurrentSessionId?.() || loadedSessionId || 'default';
        return Boolean(config?.kind && store?.findSessionBookId?.(config.kind, sessionId));
    }

    async function syncExistingSummaryVectorBook() {
        const store = await ensureVectorStoreReady();
        const sessionId = getStorage()?.getCurrentSessionId?.() || loadedSessionId || 'default';
        if (!isSessionStateReady() || loadedSessionId !== sessionId) {
            return { success: true, unchanged: true, deferred: true };
        }
        if (!store?.findExactSessionBookId?.('summary', sessionId)) return { success: true, unchanged: true };
        return syncSummaryToVectorBook({ vectorize: false });
    }

    function getManagedVectorTableByQueue(kind) {
        const entry = Object.entries(MANAGED_VECTOR_TABLES).find(([, config]) => config.queue === kind);
        return entry ? { tableId: entry[0], ...entry[1] } : null;
    }

    function clearManagedVectorRetry(kind) {
        window.clearTimeout(managedVectorRetryTimers[kind]);
        managedVectorRetryTimers[kind] = null;
        managedVectorRetryAttempts[kind] = 0;
    }

    function getManagedVectorPendingCount(result) {
        // 空书和仅同步目录无需补跑。批次失败的重试由 VectorStore 统一处理。
        if (!result?.success || !result.vectorized || result.removed || result.count === 0
            || !result.vectorizeResult?.success || result.vectorizeResult.errors > 0) return 0;
        const book = getVectorStore()?.getBook?.(result.bookId);
        if (book && Array.isArray(book.chunks)) {
            return book.chunks.reduce((count, _chunk, index) => count + (book.vectorized?.[index] === true ? 0 : 1), 0);
        }
        return 0;
    }

    function scheduleManagedVectorRetry(kind, pendingCount) {
        const table = getManagedVectorTableByQueue(kind);
        if (!table || !isTableAutoVectorizeEnabled(table.tableId)) {
            clearManagedVectorRetry(kind);
            return;
        }

        const attempt = managedVectorRetryAttempts[kind] || 0;
        if (attempt >= MANAGED_VECTOR_RETRY_DELAYS.length) {
            console.warn(`[yuzuki-Memory] ${table.label}自动向量化补充重试已暂停，后续表格更新或重新进入会话时会再次尝试。`);
            return;
        }

        const delay = MANAGED_VECTOR_RETRY_DELAYS[attempt];
        managedVectorRetryAttempts[kind] = attempt + 1;
        window.clearTimeout(managedVectorRetryTimers[kind]);
        managedVectorRetryTimers[kind] = window.setTimeout(() => {
            managedVectorRetryTimers[kind] = null;
            if (!isTableAutoVectorizeEnabled(table.tableId)) {
                clearManagedVectorRetry(kind);
                return;
            }
            queueManagedVectorSync(kind, { force: true, delay: 0, retry: true });
        }, delay);
        console.warn(`[yuzuki-Memory] ${table.label}自动向量化仍有 ${pendingCount} 个分段未完成，将在 ${delay}ms 后补充重试。`);
    }

    async function runManagedVectorSync(kind, options, syncAction) {
        const table = getManagedVectorTableByQueue(kind);
        try {
            const result = await syncAction({ vectorize: options.vectorize });
            const pendingCount = getManagedVectorPendingCount(result);
            if (!result?.success || result.vectorizeResult?.success === false || result.vectorizeResult?.errors > 0) {
                console.warn(`[yuzuki-Memory] ${table?.label || kind}向量书同步未全部完成。`, result?.error || result?.vectorizeResult?.error || '');
            }
            if (pendingCount > 0) {
                scheduleManagedVectorRetry(kind, pendingCount);
            } else {
                clearManagedVectorRetry(kind);
            }
            return result;
        } catch (error) {
            console.warn(`[yuzuki-Memory] ${table?.label || kind}向量书同步失败。`, error);
            clearManagedVectorRetry(kind);
            return null;
        }
    }

    async function flushManagedVectorSync() {
        if (managedVectorSyncRunning) return;
        const characterOptions = managedVectorSyncPending.character;
        const itemTrackingOptions = managedVectorSyncPending.itemTracking;
        const worldSettingOptions = managedVectorSyncPending.worldSetting;
        if (!characterOptions && !itemTrackingOptions && !worldSettingOptions) return;

        managedVectorSyncPending.character = null;
        managedVectorSyncPending.itemTracking = null;
        managedVectorSyncPending.worldSetting = null;
        managedVectorSyncRunning = true;
        try {
            if (characterOptions) {
                await runManagedVectorSync('character', characterOptions, syncCharacterProfilesToVectorBook);
            }
            if (worldSettingOptions) {
                await runManagedVectorSync('worldSetting', worldSettingOptions, syncWorldSettingsToVectorBook);
            }
            if (itemTrackingOptions) {
                await runManagedVectorSync('itemTracking', itemTrackingOptions, syncItemTrackingToVectorBook);
            }
            const root = document.getElementById(ROOT_ID);
            if (root && activeWorkspaceView === 'vector') renderVectorWorkspace(root);
        } finally {
            managedVectorSyncRunning = false;
            if (managedVectorSyncPending.character || managedVectorSyncPending.itemTracking || managedVectorSyncPending.worldSetting) {
                window.clearTimeout(managedVectorSyncTimer);
                managedVectorSyncTimer = window.setTimeout(flushManagedVectorSync, 0);
            }
        }
    }

    function queueManagedVectorSync(kind, options = {}) {
        if (options.retry !== true) clearManagedVectorRetry(kind);
        const previous = managedVectorSyncPending[kind];
        managedVectorSyncPending[kind] = {
            vectorize: previous ? previous.vectorize || options.vectorize !== false : options.vectorize !== false,
        };
        window.clearTimeout(managedVectorSyncTimer);
        managedVectorSyncTimer = window.setTimeout(
            flushManagedVectorSync,
            Number(options.delay) >= 0 ? Number(options.delay) : CHARACTER_VECTOR_SYNC_DELAY
        );
    }

    function scheduleCharacterVectorSync(options = {}) {
        if (!hasCharacterVectorRecords() && !hasManagedVectorBook('character_profile') && options.force !== true) {
            clearManagedVectorRetry('character');
            return;
        }
        queueManagedVectorSync('character', options);
    }

    function scheduleItemTrackingVectorSync(options = {}) {
        if (!hasItemTrackingVectorRecords() && !hasManagedVectorBook('item_tracking') && options.force !== true) {
            clearManagedVectorRetry('itemTracking');
            return;
        }
        queueManagedVectorSync('itemTracking', options);
    }

    function scheduleWorldSettingVectorSync(options = {}) {
        if (!hasWorldSettingVectorRecords() && !hasManagedVectorBook('world_setting') && options.force !== true) {
            clearManagedVectorRetry('worldSetting');
            return;
        }
        queueManagedVectorSync('worldSetting', options);
    }

    function scheduleManagedVectorTableSync(tableId, options = {}) {
        const queue = getManagedVectorTableConfig(tableId)?.queue;
        if (queue === 'character') scheduleCharacterVectorSync(options);
        if (queue === 'itemTracking') scheduleItemTrackingVectorSync(options);
        if (queue === 'worldSetting') scheduleWorldSettingVectorSync(options);
    }

    function scheduleAllManagedVectorSyncs(options = {}) {
        scheduleCharacterVectorSync(options);
        scheduleItemTrackingVectorSync(options);
        scheduleWorldSettingVectorSync(options);
    }

    function getCurrentChatVectorBookName() {
        const context = getContext() || {};
        const character = Array.isArray(context.characters) ? context.characters[context.characterId] : null;
        return String(
            context.chatMetadata?.file_name
            || window.chat_metadata?.file_name
            || context.chatId
            || context.chat?.file_name
            || context.group?.name
            || character?.name
            || context.name2
            || context.characterName
            || '当前会话总结'
        ).replace(/\.[^.]+$/, '').trim() || '当前会话总结';
    }

    async function syncCurrentManagedVectorBookNames(options = {}) {
        if (vectorBookNameSyncRunning || getStorage()?.isSessionSwitching?.()) return null;
        const store = await ensureVectorStoreReady();
        if (!store?.syncManagedBookNames) return null;

        const sessionId = getStorage()?.getCurrentSessionId?.() || 'default';
        const bookName = getCurrentChatVectorBookName();
        const syncKey = `${sessionId}\u0000${bookName}`;
        if (options.force !== true && syncKey === vectorBookNameSyncKey) return { success: true, unchanged: true };

        vectorBookNameSyncRunning = true;
        try {
            vectorBookNameSyncKey = syncKey;
            const result = await store.syncManagedBookNames(sessionId, bookName);
            if (result?.changed && options.render !== false && activeWorkspaceView === 'vector') {
                const root = document.getElementById(ROOT_ID);
                if (root) renderVectorWorkspace(root);
            }
            return result;
        } finally {
            vectorBookNameSyncRunning = false;
        }
    }

    function startManagedVectorBookNameSync() {
        window.clearInterval(vectorBookNameSyncTimer);
        const run = (options = {}) => {
            syncCurrentManagedVectorBookNames(options).catch((error) => {
                console.warn('[yuzuki-Memory] 向量书名称同步失败。', error);
            });
        };
        vectorBookNameSyncTimer = window.setInterval(run, 1600);
        run({ force: true });
    }

    async function saveVectorBookFromEditor(root, overlay, bookId = '') {
        const store = await ensureVectorStoreReady();
        if (!store) return;

        const nameInput = overlay.querySelector('[data-yzm-vector-book-name]');
        const contentInput = overlay.querySelector('[data-yzm-vector-book-content]');
        const name = String(nameInput?.value || '').trim();
        const content = String(contentInput?.value || '').trim();
        if (!name) {
            nameInput?.focus();
            return;
        }
        if (!content) {
            contentInput?.focus();
            return;
        }

        const chunks = await store.splitText(content, '===');
        if (!chunks.length) {
            contentInput?.focus();
            return;
        }

        const targetBookId = bookId && store.getBook(bookId) ? bookId : await store.createBook(name);
        if (targetBookId === bookId) {
            await store.renameBook(targetBookId, name);
        }
        await store.setBookChunks(targetBookId, chunks);
        store.selectBook(targetBookId);
        vectorUiState.segmentPage = 1;
        removePluginElement(overlay);
        refreshVectorAfterAction(root);
    }

    function openVectorBookEditor(root, bookId = '') {
        const store = getVectorStore();
        const book = store?.getBook?.(bookId);
        const isEditing = Boolean(book);
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-vector-book-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-vector-book-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-vector-book-dialog';
        dialog.setAttribute('aria-label', isEditing ? '编辑向量书' : '新建向量书');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = isEditing ? '编辑向量书' : '新建向量书';

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭新建向量书');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const fields = document.createElement('div');
        fields.className = 'yzm-record-fields yzm-vector-book-fields';

        const nameField = createRecordInput('书名', '', false);
        const nameInput = nameField.querySelector('.yzm-record-input');
        nameInput.dataset.yzmVectorBookName = 'true';
        nameInput.placeholder = '例如：新版向量化';
        nameInput.value = book?.name || '';

        const contentField = createRecordInput('正文内容', '', true);
        contentField.classList.add('yzm-vector-book-content-field');
        const contentInput = contentField.querySelector('.yzm-record-input');
        contentInput.dataset.yzmVectorBookContent = 'true';
        contentInput.placeholder = '每个分段之间用 === 分割';
        contentInput.value = (book?.chunks || []).join('\n===\n');

        fields.append(nameField, contentField);

        const hint = document.createElement('div');
        hint.className = 'yzm-vector-book-editor-hint';
        hint.textContent = '请使用=== 作为切分每个分段的符号';

        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions';
        const save = createButton('保存', 'yzm-add-table-confirm yzm-vector-book-save');
        actions.appendChild(save);

        header.append(title, close);
        dialog.append(header, fields, hint, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => {
            if (document.activeElement === contentInput) contentInput.blur();
            removePluginElement(overlay);
        };
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        save.addEventListener('click', () => saveVectorBookFromEditor(root, overlay, bookId));
        focusEditorControlOnDesktop(nameInput);
    }

    async function handleVectorAction(root, action) {
        const store = await ensureVectorStoreReady();
        if (!store) return;

        if (action === 'new-book') {
            openVectorBookEditor(root);
            return;
        }

        if (action === 'rename') {
            const book = store.getBook();
            if (!book) return;
            openVectorBookEditor(root, store.selectedBookId);
            return;
        }

        if (action === 'import-book') {
            root.querySelector('[data-yzm-vector-file="book"]')?.click();
            return;
        }

        if (action === 'import-backup') {
            root.querySelector('[data-yzm-vector-file="backup"]')?.click();
            return;
        }

        if (action === 'export-backup') {
            store.downloadBackup();
            refreshVectorAfterAction(root);
            return;
        }

        if (action === 'export-current-book') {
            const book = store.getBook();
            if (store.selectedBookId && book) store.downloadBackup([store.selectedBookId], book.name);
            return;
        }

        if (action === 'vectorize-current-book') {
            const book = store.getBook();
            if (!book) return;
            const bookId = store.selectedBookId;
            if (store.vectorizeQueues?.has(bookId)) return;
            try {
                const stats = store.getBookStats(book);
                const force = stats.total > 0 && stats.done >= stats.total;
                const result = await store.vectorizeBook(bookId, () => {
                    updateVectorProgressView(root);
                }, { force });
                updateVectorProgressView(root);
                const actionText = force ? '重新向量化完成' : '向量化完成';
                const errorDetail = result.error ? `\n原因：${result.error}` : '';
                const finalStats = store.getBookStats(store.getBook(bookId));
                window.alert(result.errors
                    ? `向量化已停止：当前完成 ${finalStats.done}/${finalStats.total} 段，本次写入 ${result.count} 条，仍有 ${result.errors} 条未完成。${errorDetail}`
                    : `${actionText}：当前完成 ${finalStats.done}/${finalStats.total} 段，本次写入 ${result.count} 条。`);
            } catch (error) {
                window.alert(String(error?.message || error || '向量化失败'));
                updateVectorProgressView(root);
            }
            return;
        }

        if (action === 'clear-all') {
            if (!window.confirm('确定要清空全部向量化书籍吗？')) return;
            await store.clearAllBooks();
            vectorUiState.segmentPage = 1;
            refreshVectorAfterAction(root);
        }
    }

    async function handleVectorFileImport(root, input) {
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;

        const store = await ensureVectorStoreReady();
        if (!store) return;

        try {
            if (input.dataset.yzmVectorFile === 'book') {
                const defaultName = file.name.replace(/\.[^.]+$/, '');
                const name = window.prompt('请输入书名（留空则使用文件名）：', defaultName);
                if (name === null) return;
                const result = await store.importBook(file, name || defaultName);
                window.alert(`导入完成：已分割为 ${result.count || 0} 段。`);
            } else {
                await store.importLibrary(file);
            }
            vectorUiState.segmentPage = 1;
            refreshVectorAfterAction(root);
        } catch (error) {
            window.alert(`导入失败：${error.message || error}`);
        }
    }

    function createCharacterPrimaryItem(table, record, isActive) {
        const item = createButton('', isActive ? 'yzm-primary-item yzm-primary-character-item yzm-primary-item-active' : 'yzm-primary-item yzm-primary-character-item');

        const avatar = document.createElement('div');
        avatar.className = 'yzm-primary-character-avatar';
        prepareLazyCharacterAvatarNode(avatar);

        const content = document.createElement('div');
        content.className = 'yzm-primary-character-info';

        const name = document.createElement('div');
        name.className = 'yzm-primary-character-name';
        name.textContent = getRecordTitle(table, record);

        const location = document.createElement('div');
        location.className = 'yzm-primary-character-location';
        const locationText = document.createElement('span');
        locationText.textContent = getRecordValue(record, '当前位置') || '';
        location.append(createIconNode('fa-solid fa-location-dot', ''), locationText);

        content.append(name, location);
        item.append(avatar, content);
        return item;
    }

    function createCharacterStatusPrimaryItem(table, record, isActive) {
        const item = createButton('', isActive ? 'yzm-primary-item yzm-primary-character-item yzm-primary-status-item yzm-primary-item-active' : 'yzm-primary-item yzm-primary-character-item yzm-primary-status-item');

        const avatar = document.createElement('div');
        avatar.className = 'yzm-primary-character-avatar';
        prepareLazyCharacterAvatarNode(avatar);

        const content = document.createElement('div');
        content.className = 'yzm-primary-character-info';

        const name = document.createElement('div');
        name.className = 'yzm-primary-character-name';
        name.textContent = getRecordTitle(table, record);

        const overview = CHARACTER_STATUS_OVERVIEW_FIELDS
            .map((field) => {
                const value = getRecordValue(record, field).trim();
                return value ? `${field.replace(/值$/, '')} ${value}` : '';
            })
            .filter(Boolean)
            .join(' · ');
        const meta = document.createElement('div');
        meta.className = 'yzm-primary-character-meta';
        meta.textContent = overview || '尚未记录状态';

        content.append(name, meta);
        item.append(avatar, content);
        return item;
    }

    function createItemPrimaryItem(table, record, isActive) {
        const item = createButton('', isActive ? 'yzm-primary-item yzm-primary-item-card yzm-primary-item-active' : 'yzm-primary-item yzm-primary-item-card');

        const avatar = document.createElement('div');
        avatar.className = 'yzm-primary-item-avatar';
        avatar.appendChild(createIconNode('fa-solid fa-box-open', ''));

        const content = document.createElement('div');
        content.className = 'yzm-primary-item-info';

        const name = document.createElement('div');
        name.className = 'yzm-primary-item-name';
        name.textContent = getRecordTitle(table, record);

        const statusText = getRecordValue(record, '状态') || '未标记';
        const status = document.createElement('div');
        status.className = `yzm-item-status ${getItemStatusClass(statusText)}`;
        const statusLabel = document.createElement('span');
        statusLabel.textContent = statusText;
        status.appendChild(statusLabel);

        const chevron = createIconNode('fa-solid fa-chevron-right', 'yzm-primary-item-chevron');

        content.append(name, status);
        item.append(avatar, content, chevron);
        return item;
    }

    function createWorldTypeTag(type = '') {
        const tag = document.createElement('div');
        tag.className = `yzm-world-type-tag ${getWorldTypeClass(type)}`;
        const label = document.createElement('span');
        label.textContent = type || '未分类';
        tag.appendChild(label);
        return tag;
    }

    function createWorldPrimaryItem(table, record, isActive) {
        const item = createButton('', isActive ? 'yzm-primary-item yzm-primary-world-item yzm-primary-item-active' : 'yzm-primary-item yzm-primary-world-item');

        const avatar = document.createElement('div');
        avatar.className = 'yzm-primary-world-avatar';
        avatar.appendChild(createIconNode('fa-solid fa-earth-asia', ''));

        const content = document.createElement('div');
        content.className = 'yzm-primary-world-info';

        const name = document.createElement('div');
        name.className = 'yzm-primary-world-name';
        name.textContent = getRecordTitle(table, record);

        content.append(name, createWorldTypeTag(getRecordValue(record, '类型')));
        item.append(avatar, content, createIconNode('fa-solid fa-chevron-right', 'yzm-primary-world-chevron'));
        return item;
    }

    function createSummaryPrimaryItem(table, record, isActive) {
        const kind = getSummaryKind(record);
        const item = createButton('', isActive ? 'yzm-primary-item yzm-primary-character-item yzm-primary-memory-summary-item yzm-primary-item-active' : 'yzm-primary-item yzm-primary-character-item yzm-primary-memory-summary-item');
        item.classList.add(kind === 'branch' ? 'yzm-primary-memory-summary-branch' : 'yzm-primary-memory-summary-main');

        const avatar = document.createElement('div');
        avatar.className = 'yzm-primary-character-avatar yzm-primary-memory-summary-avatar';
        avatar.appendChild(createIconNode(getSummarySectionIcon(table, kind), ''));

        const content = document.createElement('div');
        content.className = 'yzm-primary-character-info';

        const title = document.createElement('div');
        title.className = 'yzm-primary-character-name';
        title.textContent = getSummaryPrimaryTitle(table, record);

        const contentCount = getSummarySegments(record).length || getSummaryTimelineItems(getSummaryValue(record, ['总结内容'])).length;
        const floorText = getSummaryFloorText(record);
        const scopedFloorText = formatScopedFloorText(floorText, getRecordFloorScope(record));
        const coreCharacter = getSummaryValue(record, ['核心角色', '角色名', '主视角']);
        const meta = document.createElement('div');
        meta.className = 'yzm-primary-character-meta';
        meta.textContent = (kind === 'branch' ? [
            coreCharacter ? `核心 ${coreCharacter}` : '',
            `${contentCount} 段内容`,
        ] : [
            scopedFloorText ? `楼层 ${scopedFloorText}` : '',
            coreCharacter ? `核心 ${coreCharacter}` : '',
            `${contentCount} 条内容`,
        ]).filter(Boolean).join(' · ');

        content.append(title, meta);
        item.append(avatar, content);
        return item;
    }

    function getSummaryKind(record) {
        return /支[线線]/.test(getRecordValue(record, '总结标题')) ? 'branch' : 'main';
    }

    function getPlotSummaryKindKey(kind = activePlotSummaryKind) {
        return kind === 'branch' ? 'branch' : 'main';
    }

    function getPlotSummaryField(kind = activePlotSummaryKind) {
        return getPlotSummaryKindKey(kind) === 'branch' ? '支线' : '主线';
    }

    function getPlotSummaryLabel(kind = activePlotSummaryKind) {
        return getPlotSummaryKindKey(kind) === 'branch' ? '支线摘要' : '主线摘要';
    }

    function getPlotSourceFloorText(meta) {
        const range = meta?.sourceRange;
        if (!range || typeof range !== 'object') return '';
        const start = Math.max(0, Math.round(Number(range.start) || 0));
        const end = Math.max(start, Math.round(Number(range.end) || 0));
        if (end <= start) return '';
        const floorText = end === start + 1 ? String(start) : `${start}-${end - 1}`;
        return formatScopedFloorText(floorText, meta?.floorScope || range.floorScope);
    }

    function getPlotSummaryLines(record, kind = activePlotSummaryKind) {
        return String(getRecordValue(record, getPlotSummaryField(kind)) || '')
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean);
    }

    function normalizePlotItemHiddenStates(record, kind = activePlotSummaryKind, count = getPlotSummaryLines(record, kind).length) {
        if (!record) return [];
        const key = getPlotSummaryKindKey(kind);
        record.hiddenPlotItems = record.hiddenPlotItems && typeof record.hiddenPlotItems === 'object' ? record.hiddenPlotItems : {};
        let states = Array.isArray(record.hiddenPlotItems[key]) ? record.hiddenPlotItems[key].map(Boolean) : null;
        if (!states) {
            const legacyHidden = !!record.hiddenKinds?.[key];
            states = Array.from({ length: count }, () => legacyHidden);
        }
        if (states.length < count) {
            states = states.concat(Array.from({ length: count - states.length }, () => false));
        } else if (states.length > count) {
            states = states.slice(0, count);
        }
        record.hiddenPlotItems[key] = states;
        if (record.hiddenKinds && typeof record.hiddenKinds === 'object') record.hiddenKinds[key] = false;
        return states;
    }

    function createPlotLineId() {
        return `plot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function normalizePlotItemMeta(record, kind = activePlotSummaryKind, count = getPlotSummaryLines(record, kind).length) {
        if (!record) return [];
        const key = getPlotSummaryKindKey(kind);
        const lines = getPlotSummaryLines(record, key);
        record.plotItemMeta = record.plotItemMeta && typeof record.plotItemMeta === 'object' ? record.plotItemMeta : {};
        let metaList = Array.isArray(record.plotItemMeta[key]) ? record.plotItemMeta[key] : [];
        metaList = Array.from({ length: count }, (_item, index) => {
            const current = metaList[index] && typeof metaList[index] === 'object' ? metaList[index] : {};
            const hasSourceRange = current.sourceRange && typeof current.sourceRange === 'object'
                && (Number.isFinite(Number(current.sourceRange.start)) || Number.isFinite(Number(current.sourceRange.end)));
            const legacyUnanchored = current.legacyUnanchored === true || (!current.id && !hasSourceRange);
            const hasLegacyIndex = current.legacyIndex !== undefined
                && current.legacyIndex !== null
                && current.legacyIndex !== ''
                && Number.isInteger(Number(current.legacyIndex))
                && Number(current.legacyIndex) >= 0;
            return {
                ...current,
                id: String(current.id || createPlotLineId()),
                text: String(current.text || lines[index] || '').trim(),
                ...(legacyUnanchored ? {
                    legacyUnanchored: true,
                    legacyIndex: hasLegacyIndex
                        ? Number(current.legacyIndex)
                        : index,
                } : {}),
            };
        });
        record.plotItemMeta[key] = metaList;
        return metaList;
    }

    function setPlotItemMeta(record, kind, metaList) {
        if (!record) return;
        const key = getPlotSummaryKindKey(kind);
        record.plotItemMeta = record.plotItemMeta && typeof record.plotItemMeta === 'object' ? record.plotItemMeta : {};
        record.plotItemMeta[key] = Array.isArray(metaList) ? metaList : [];
    }

    function setPlotItemHiddenStates(record, kind, states) {
        if (!record) return;
        const key = getPlotSummaryKindKey(kind);
        record.hiddenPlotItems = record.hiddenPlotItems && typeof record.hiddenPlotItems === 'object' ? record.hiddenPlotItems : {};
        record.hiddenPlotItems[key] = (states || []).map(Boolean);
        if (record.hiddenKinds && typeof record.hiddenKinds === 'object') record.hiddenKinds[key] = false;
    }

    function isPlotSummaryKindHidden(record, kind) {
        const count = getPlotSummaryLines(record, kind).length;
        if (!record || !count) return false;
        return normalizePlotItemHiddenStates(record, kind, count).every(Boolean);
    }

    function setPlotSummaryKindHidden(record, kind, hidden) {
        const count = getPlotSummaryLines(record, kind).length;
        setPlotItemHiddenStates(record, kind, Array.from({ length: count }, () => !!hidden));
    }

    function getPlotSummaryItemEntries(record, kind = activePlotSummaryKind) {
        const normalizedKind = getPlotSummaryKindKey(kind);
        const lines = getPlotSummaryLines(record, normalizedKind);
        const sourceMeta = Array.isArray(record?.plotItemMeta?.[normalizedKind])
            ? record.plotItemMeta[normalizedKind]
            : [];
        const items = getPlotSummaryItems(lines.join('\n'), {
            metadata: sourceMeta,
            preserveDistinctMetadata: true,
        });
        const hiddenStates = normalizePlotItemHiddenStates(record, normalizedKind, lines.length);
        const metaList = normalizePlotItemMeta(record, normalizedKind, lines.length);
        const entries = items.map((item) => {
            const sourceIndex = Number.isInteger(item.metaIndex) ? item.metaIndex : item.index;
            return {
                ...item,
                id: `plot:${normalizedKind}:${sourceIndex}`,
                lineId: metaList[sourceIndex]?.id || '',
                meta: metaList[sourceIndex] || null,
                kind: normalizedKind,
                raw: lines[sourceIndex] || item.raw,
                hidden: !!hiddenStates[sourceIndex],
            };
        });
        if (typeof YuzukiMemory.PlotSummary?.applyDisplayStatuses === 'function') {
            return YuzukiMemory.PlotSummary.applyDisplayStatuses(entries);
        }
        return entries.map((item, index) => ({ ...item, status: index === entries.length - 1 ? 'running' : 'completed' }));
    }

    function getPlotOrganizerEntryIndex(id = '') {
        const match = String(id || '').match(/^plot:(main|branch):(\d+)$/);
        if (!match) return -1;
        return Number.parseInt(match[2], 10);
    }

    function getSummaryPrimaryTitle(table, record) {
        const kind = getSummaryKind(record);
        const coreCharacter = getSummaryValue(record, ['核心角色', '角色名', '主视角']);
        if (kind === 'branch' && coreCharacter) return coreCharacter;
        return getRecordTitle(table, record);
    }

    function splitSummaryLines(value) {
        return String(value || '')
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean);
    }

    function parseSummaryFloorRange(value) {
        const match = String(value || '').match(/(\d+)\s*(?:-|~|－|—|至|到)\s*(\d+)/);
        if (!match) return null;
        const start = Math.max(0, Math.round(Number(match[1]) || 0));
        const end = Math.max(start, Math.round(Number(match[2]) || 0));
        return end > start ? { start, end } : null;
    }

    function getSummarySegments(record) {
        const recordFloorScope = getRecordFloorScope(record);
        if (Array.isArray(record?.summarySegments) && record.summarySegments.length) {
            const segments = record.summarySegments
                .map((segment) => ({
                    floor: String(segment?.floor || '').trim(),
                    summary: String(segment?.summary || '').trim(),
                    unresolved: String(segment?.unresolved || '').trim(),
                    remark: String(segment?.remark || '').trim(),
                    range: segment?.range && typeof segment.range === 'object' ? segment.range : null,
                    floorScope: segment?.floorScope || recordFloorScope,
                    summaryType: segment?.summaryType || '',
                    createdAt: segment?.createdAt || 0,
                }))
                .filter((segment) => segment.floor || segment.summary);
            return typeof getStorage()?.sortSummarySegments === 'function'
                ? getStorage().sortSummarySegments(segments, recordFloorScope)
                : segments;
        }
        const floors = splitSummaryLines(getSummaryValue(record, ['楼层数', '楼层范围', '楼层']));
        const summaries = splitSummaryLines(getSummaryValue(record, ['总结内容']));
        const count = Math.max(floors.length, summaries.length);
        if (!count) return [];
        return Array.from({ length: count }, (_entry, index) => ({
            floor: floors[index] || '',
            summary: summaries[index] || '',
            floorScope: recordFloorScope,
        })).filter((segment) => segment.floor || segment.summary);
    }

    function getSummaryRecordTaskRange(record) {
        const range = record?.meta?.yzmMemoryTask?.range;
        if (!range || typeof range !== 'object') return null;
        const start = Math.max(0, Math.round(Number(range.start) || 0));
        const end = Math.max(start, Math.round(Number(range.end) || 0));
        return end > start ? { start, end } : null;
    }

    function getSummaryFloorText(record) {
        const explicit = getSummaryValue(record, ['楼层数', '楼层范围', '楼层']);
        if (explicit) return explicit;
        const range = getSummaryRecordTaskRange(record);
        return range ? `${range.start}-${range.end}` : '';
    }

    function normalizeSummarySegmentForMerge(segment = {}, index = 0) {
        const floor = String(segment?.floor || '').trim();
        const range = segment?.range && typeof segment.range === 'object'
            ? segment.range
            : parseSummaryFloorRange(floor);
        return {
            floor,
            summary: String(segment?.summary || '').trim(),
            unresolved: String(segment?.unresolved || '').trim(),
            remark: String(segment?.remark || '').trim(),
            range,
            floorScope: segment?.floorScope || getCurrentFloorScope(),
            summaryType: segment?.summaryType || 'manual',
            createdAt: Number(segment?.createdAt || 0) || Date.now(),
            _mergeIndex: index,
        };
    }

    function syncMergedBranchSummaryValues(record) {
        const segments = Array.isArray(record?.summarySegments) ? record.summarySegments : [];
        record.values = record.values && typeof record.values === 'object' ? record.values : {};
        record.values.楼层数 = segments.map((segment) => String(segment?.floor || '').trim()).filter(Boolean).join('\n');
        record.values.总结内容 = segments.map((segment) => String(segment?.summary || '').trim()).filter(Boolean).join('\n');
    }

    function appendUniqueMultilineValue(targetValues, field, value) {
        const next = String(value || '').trim();
        if (!next) return;
        const current = String(targetValues?.[field] || '').trim();
        if (!current) {
            targetValues[field] = next;
            return;
        }
        const existingLines = new Set(current.split(/\n+/).map((line) => line.trim()).filter(Boolean));
        const additions = next.split(/\n+/).map((line) => line.trim()).filter((line) => line && !existingLines.has(line));
        if (additions.length) targetValues[field] = `${current}\n${additions.join('\n')}`;
    }

    function mergeBranchSummaryIntoExisting(table, record) {
        if (!table || table.id !== 'memory_summary' || !record || getSummaryKind(record) !== 'branch') return null;
        const character = String(record.values?.核心角色 || getSummaryValue(record, ['核心角色', '角色名', '主视角']) || '').trim();
        if (!character) return null;
        const records = getRecords(table.id);
        const target = records.find((entry) => (
            entry
            && entry !== record
            && getSummaryKind(entry) === 'branch'
            && String(getSummaryValue(entry, ['核心角色', '角色名', '主视角']) || '').trim() === character
        ));
        if (!target) return null;

        target.values = target.values && typeof target.values === 'object' ? target.values : {};
        target.values.核心角色 = character;
        const mergeSourceSegments = [
            ...getSummarySegments(target),
            ...getSummarySegments(record),
        ];
        const scopeOrder = new Map();
        mergeSourceSegments.forEach((segment) => {
            const scopeId = String(segment?.floorScope?.id || '');
            if (!scopeOrder.has(scopeId)) scopeOrder.set(scopeId, scopeOrder.size);
        });
        const mergedSegments = mergeSourceSegments
            .map((segment, index) => normalizeSummarySegmentForMerge(segment, index))
            .filter((segment) => segment.floor || segment.summary)
            .sort((a, b) => {
                const aScopeOrder = scopeOrder.get(String(a.floorScope?.id || '')) || 0;
                const bScopeOrder = scopeOrder.get(String(b.floorScope?.id || '')) || 0;
                if (aScopeOrder !== bScopeOrder) return aScopeOrder - bScopeOrder;
                const aStart = Number.isFinite(Number(a.range?.start)) ? Number(a.range.start) : Number.MAX_SAFE_INTEGER;
                const bStart = Number.isFinite(Number(b.range?.start)) ? Number(b.range.start) : Number.MAX_SAFE_INTEGER;
                if (aStart !== bStart) return aStart - bStart;
                const aEnd = Number.isFinite(Number(a.range?.end)) ? Number(a.range.end) : Number.MAX_SAFE_INTEGER;
                const bEnd = Number.isFinite(Number(b.range?.end)) ? Number(b.range.end) : Number.MAX_SAFE_INTEGER;
                if (aEnd !== bEnd) return aEnd - bEnd;
                return a._mergeIndex - b._mergeIndex;
            })
            .map(({ _mergeIndex, ...segment }) => segment);
        target.summarySegments = mergedSegments;
        syncMergedBranchSummaryValues(target);
        appendUniqueMultilineValue(target.values, '未解决问题', record.values?.未解决问题);
        appendUniqueMultilineValue(target.values, '备注', record.values?.备注);

        const recordIndex = records.findIndex((entry) => entry === record || String(entry?.id || '') === String(record.id || ''));
        if (recordIndex > -1) records.splice(recordIndex, 1);
        return target;
    }

    function mergeAliasAwareRecordIntoExisting(table, record) {
        if (!isAliasAwareTable(table) || !record) return null;
        const primary = getPrimaryColumn(table);
        const entityName = String(record.values?.[primary] || '').trim();
        if (!entityName) return null;
        const records = getRecords(table.id);
        const candidates = records.filter((entry) => entry && entry !== record);
        const target = YuzukiMemory.CharacterNameMatcher?.findMatchingRecord
            ? YuzukiMemory.CharacterNameMatcher.findMatchingRecord(candidates, primary, entityName)
            : candidates.find((entry) => String(entry?.values?.[primary] || '').trim() === entityName);
        if (!target) return null;

        target.values = target.values && typeof target.values === 'object' ? target.values : {};
        target.values[primary] = YuzukiMemory.CharacterNameMatcher?.mergeNames
            ? YuzukiMemory.CharacterNameMatcher.mergeNames(target.values[primary], entityName)
            : entityName;
        if (table.id === 'character_profile' && (record.skipPersonality || target.skipPersonality)) {
            target.skipPersonality = true;
            target.values.性格 = '';
        }
        (table.columns || []).forEach((column) => {
            const name = cleanColumnName(column);
            if (name === primary) return;
            if (table.id === 'character_profile' && target.skipPersonality && name === '性格') return;
            const nextValue = String(record.values?.[name] || '').trim();
            if (!nextValue) return;
            const currentValue = String(target.values?.[name] || '').trim();
            if (!currentValue) {
                target.values[name] = nextValue;
                return;
            }
            if (currentValue === nextValue) return;
            if (isRecordEditorMultilineField(table, name)) {
                appendUniqueMultilineValue(target.values, name, nextValue);
            }
        });

        const recordIndex = records.findIndex((entry) => entry === record || String(entry?.id || '') === String(record.id || ''));
        if (recordIndex > -1) records.splice(recordIndex, 1);
        return target;
    }

    function createTableWorkspaceView(table) {
        if (table?.id === 'character_profile') {
            return createCharacterProfileView(table);
        }

        if (table?.id === 'character_status') {
            return createCharacterStatusView(table);
        }

        if (table?.id === 'item_tracking') {
            return createItemTrackingView(table);
        }

        if (table?.id === 'world_setting') {
            return createWorldSettingView(table);
        }

        if (table?.id === 'plot_summary') {
            return createPlotSummaryView(table);
        }

        if (table?.id === 'memory_summary') {
            return createMemorySummaryView(table);
        }

        return createGenericTableView(table);
    }

    function createConfigWorkspaceView() {
        const page = document.createElement('div');
        page.className = 'yzm-config-view';
        return page;
    }

    function createApiWorkspaceView() {
        const page = document.createElement('div');
        page.className = 'yzm-api-view';
        return page;
    }

    function createTraceWorkspaceView() {
        const page = document.createElement('div');
        page.className = 'yzm-trace-view';
        return page;
    }

    function createSummaryToolWorkspaceView() {
        const page = document.createElement('div');
        page.className = 'yzm-summary-tool-view';
        return page;
    }

    function createPromptSchemeWorkspaceView() {
        const page = document.createElement('div');
        page.className = 'yzm-scheme-view';
        return page;
    }

    function renderConfigWorkspace(root) {
        const page = root.querySelector('.yzm-config-view');
        if (!page) return;
        renderConfigWorkspaceContent(page);
        bindPanelInteractions(root);
    }

    function renderApiWorkspace(root) {
        const page = root.querySelector('.yzm-api-view');
        if (!page) return;
        renderApiWorkspaceContent(page);
        bindPanelInteractions(root);
        if (activeApiSectionId === 'llm') restoreActiveLlmApiPreset(root);
        if (activeApiSectionId === 'requestProbe' && requestProbeSearchQuery) {
            filterRequestProbeItems(root, requestProbeSearchQuery);
        }
    }

    function renderTraceWorkspace(root) {
        const page = root.querySelector('.yzm-trace-view');
        if (!page) return;
        renderTraceWorkspaceContent(page);
        bindPanelInteractions(root);
    }

    function renderSummaryToolWorkspace(root) {
        const page = root.querySelector('.yzm-summary-tool-view');
        if (!page) return;
        renderSummaryToolWorkspaceContent(page);
        bindPanelInteractions(root);
    }

    function renderPromptSchemeWorkspace(root) {
        const page = root.querySelector('.yzm-scheme-view');
        if (!page) return;
        renderPromptSchemeWorkspaceContent(page);
        bindPanelInteractions(root);
    }

    function renderConfigWorkspaceContent(page) {
        const content = document.createElement('div');
        content.className = 'yzm-config-content';

        if (activeConfigSectionId === 'plugin') {
            content.appendChild(createPluginConfigPanel());
            page.replaceChildren(content);
            return;
        }

        if (activeConfigSectionId === 'autoSummary') {
            content.appendChild(createAutoSummaryConfigPanel());
            page.replaceChildren(content);
            return;
        }

        if (activeConfigSectionId === 'logViewer') {
            content.appendChild(createLogViewerPanel());
            page.replaceChildren(content);
            return;
        }

        const filterLayout = document.createElement('div');
        filterLayout.className = 'yzm-config-filter-layout';
        filterLayout.append(createTagPresetPanel(), createTagFilterPanel());

        content.append(createFillModePanel(), filterLayout);
        page.replaceChildren(content);
    }

    function renderApiWorkspaceContent(page) {
        const content = document.createElement('div');
        content.className = 'yzm-api-content';

        if (activeApiSectionId === 'requestProbe') {
            content.appendChild(createRequestProbePanel());
            page.replaceChildren(content);
            return;
        }

        if (activeApiSectionId === 'embedding') {
            content.appendChild(createEmbeddingApiPanel());
        } else if (activeApiSectionId === 'rerank') {
            content.appendChild(createRerankApiPanel());
        } else {
            content.appendChild(createLlmApiPanel());
        }

        page.replaceChildren(content);
    }

    function renderTraceWorkspaceContent(page) {
        const content = document.createElement('div');
        content.className = 'yzm-trace-content';
        content.appendChild(activeTraceSectionId === 'optimize' ? createTraceOptimizePanel() : createManualTracePanel());
        page.replaceChildren(content);
    }

    function renderSummaryToolWorkspaceContent(page) {
        const content = document.createElement('div');
        content.className = 'yzm-summary-tool-content';
        content.appendChild(activeSummaryToolSectionId === 'optimize' ? createSummaryOptimizePanel() : createManualSummaryPanel());
        page.replaceChildren(content);
    }

    function createManualTracePanel() {
        const chatFloorCount = getApproximateChatFloorCount();
        const lastFloorNumber = getLastChatFloorNumber(chatFloorCount);
        const pointers = getManualPointerSettings();
        const tracePointer = clampPointerToFloorCount(pointers.trace, lastFloorNumber);
        const panel = document.createElement('section');
        panel.className = 'yzm-trace-panel';

        const topGrid = document.createElement('div');
        topGrid.className = 'yzm-trace-top-grid';
        topGrid.append(
            createTraceStatCard('当前末楼层', `${lastFloorNumber}`, '层', `共 ${chatFloorCount} 层`, 'fa-solid fa-layer-group'),
            createTraceStatCard('追溯指针位置', `${tracePointer}`, '层', '', 'fa-solid fa-crosshairs', 'tracePointer')
        );

        panel.append(
            topGrid,
            createTraceRangeCard(chatFloorCount, tracePointer),
            createTraceTargetCard(),
            createTraceExecutionCard({ taskKind: 'trace' }),
            createTraceStartButton('开始分析并生成', 'trace')
        );
        return panel;
    }

    function createTraceOptimizePanel() {
        const panel = document.createElement('section');
        panel.className = 'yzm-trace-panel';
        const targetSelect = createApiSelect('all', getTraceTargetOptions());
        targetSelect.querySelector('.yzm-api-select')?.setAttribute('data-yzm-trace-target-table', 'true');
        const note = createTraceTextarea('例如：重点关注角色关系变化；统一时间格式为 YYYY-MM-DD；合并相似地点名称...');
        note.dataset.yzmTaskNote = 'true';
        panel.append(
            createTraceHeaderCard('追溯优化', '对已有追溯结果进行整理、合并与冲突修正。', 'fa-solid fa-wand-magic-sparkles'),
            createApiCard('当前目标记忆', 'fa-solid fa-table-cells-large', [
                createApiField('', targetSelect),
                createTraceTextBlock('将对当前选定记忆中的追溯内容进行优化。'),
            ]),
            createTraceOptimizeContextCard(),
            createApiCard('重点优化建议（可选）', 'fa-regular fa-lightbulb', [
                note,
            ]),
            createTraceExecutionCard({
                taskKind: 'trace',
                includeBatch: false,
                confirmLabel: '弹窗确认（推荐）',
                confirmDesc: '优化前弹窗确认，便于检查目标记忆与改动',
                silentDesc: '自动完成当前表格优化，完成后仅显示最终结果',
            }),
            createTraceStartButton('开始优化', 'traceOptimize')
        );
        return panel;
    }

    function createTraceOptimizeContextCard() {
        const contextCountInput = createTraceNumberInput('10');
        const input = contextCountInput.querySelector('.yzm-api-input');
        if (input) {
            input.min = '1';
            input.max = '200';
            input.dataset.yzmOptimizeContextCount = 'true';
        }
        const switchButton = createConfigSwitch(false);
        switchButton.dataset.yzmOptimizeContextToggle = 'true';
        return createApiCard('最近聊天上下文', 'fa-regular fa-comments', [
            createTraceSwitchRow(switchButton, '注入最近聊天上下文'),
            createApiField('最近聊天条数', createTraceUnitInput(contextCountInput, '条')),
            createTraceTextBlock('开启后，优化请求会额外携带最近 N 条聊天内容；关闭时仅使用待优化表格和优化提示词。'),
        ]);
    }

    function createManualSummaryPanel() {
        const chatFloorCount = getApproximateChatFloorCount();
        const lastFloorNumber = getLastChatFloorNumber(chatFloorCount);
        const pointers = getManualPointerSettings();
        const summaryPointer = clampPointerToFloorCount(pointers.summary, lastFloorNumber);
        const historySummaryPointer = clampPointerToFloorCount(pointers.historySummary, lastFloorNumber);
        const panel = document.createElement('section');
        panel.className = 'yzm-trace-panel yzm-summary-tool-panel';

        const topGrid = document.createElement('div');
        topGrid.className = 'yzm-trace-top-grid';
        topGrid.append(
            createTraceStatCard('当前末楼层', `${lastFloorNumber}`, '层', `共 ${chatFloorCount} 层`, 'fa-solid fa-layer-group'),
            createTraceStatCard('小总结指针', `${summaryPointer}`, '层', '', 'fa-solid fa-crosshairs', 'summaryPointer'),
            createTraceStatCard('大总结指针', `${historySummaryPointer}`, '层', '', 'fa-solid fa-book-open', 'historySummaryPointer')
        );

        panel.append(
            topGrid,
            createSummaryRangeCard(chatFloorCount, summaryPointer),
            createTraceExecutionCard({
                taskKind: 'summary',
                radioName: 'yzm-summary-run-mode',
                confirmDesc: '每批总结后弹窗确认，便于检查结果与进度',
                silentDesc: '自动完成全部总结批次，完成后仅显示最终结果',
            }),
            createTraceStartButton('开始总结', 'summary')
        );
        return panel;
    }

    function createSummaryOptimizePanel() {
        const panel = document.createElement('section');
        panel.className = 'yzm-trace-panel yzm-summary-tool-panel';
        const note = createSummaryPromptCard('重点优化建议（可选）', '例如：压缩重复内容；补全内容脉络；统一称呼；保留未解决问题...');
        note.querySelector('.yzm-trace-textarea')?.setAttribute('data-yzm-task-note', 'true');
        const targetSelect = createApiSelect('all', [
            { label: '全部总结', value: 'all' },
            { label: '主线总结', value: 'main' },
            { label: '支线总结', value: 'branch' },
        ]);
        targetSelect.querySelector('.yzm-api-select')?.setAttribute('data-yzm-summary-optimize-target', 'true');
        panel.append(
            createTraceHeaderCard('总结优化', '对已有总结内容进行整理、合并与冲突修正。', 'fa-solid fa-wand-magic-sparkles'),
            createApiCard('当前目标总结', 'fa-solid fa-book-open', [
                createApiField('', targetSelect),
                createSummaryOptimizeTargetSummary('all'),
            ]),
            note,
            createTraceExecutionCard({
                taskKind: 'summary',
                includeBatch: false,
                forceConfirm: true,
                radioName: 'yzm-summary-run-mode',
                confirmLabel: '弹窗确认',
                confirmDesc: '优化完成后对比旧内容和新内容，确认后替换所选总结',
            }),
            createTraceStartButton('开始优化', 'summaryOptimize')
        );
        return panel;
    }

    function getSummaryOptimizeTargetLabel(target = 'all') {
        if (target === 'main') return '主线总结';
        if (target === 'branch') return '支线总结';
        return '全部总结';
    }

    function getSummaryOptimizeCandidateRecords(target = 'all') {
        const table = getTables().find((entry) => entry.id === FIXED_TABLE_ID);
        if (!table) return [];
        return getPrimaryDisplayRecords(table.id)
            .filter((record) => getSummaryValue(record, ['总结内容']).trim())
            .filter((record) => target === 'all' || getSummaryKind(record) === target)
            .map((record) => ({ table, record }));
    }

    function truncateSummaryOptimizeText(text = '', maxLength = 96) {
        const normalized = String(text || '').replace(/\s+/g, ' ').trim();
        return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}...` : normalized;
    }

    function createSummaryOptimizeTargetSummary(target = 'all', selectedIds = null) {
        const candidates = getSummaryOptimizeCandidateRecords(target);
        const ids = selectedIds instanceof Set
            ? selectedIds
            : new Set();
        const selectedCount = candidates.filter(({ record }) => ids.has(record.id)).length;
        const wrap = document.createElement('div');
        wrap.className = 'yzm-summary-optimize-target-summary';
        wrap.dataset.yzmSummaryOptimizeTargetList = 'true';
        wrap.dataset.yzmSummaryOptimizeTargetSummary = 'true';

        const hidden = document.createElement('div');
        hidden.className = 'yzm-summary-optimize-hidden-selection';
        candidates.forEach(({ record }) => {
            if (!ids.has(record.id)) return;
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = true;
            input.hidden = true;
            input.dataset.yzmSummaryOptimizeRecordId = record.id;
            hidden.appendChild(input);
        });

        const info = document.createElement('div');
        info.className = 'yzm-summary-optimize-summary-info';
        const title = document.createElement('strong');
        title.textContent = candidates.length
            ? `已选择 ${selectedCount} / ${candidates.length} 条`
            : '当前分类没有可优化的总结内容';
        const desc = document.createElement('span');
        desc.textContent = candidates.length
            ? `${getSummaryOptimizeTargetLabel(target)}，点击按钮打开列表选择目标内容。`
            : '请切换目标类型或先生成可优化的总结内容。';
        info.append(title, desc);

        const button = createIconButton('选择目标总结', 'fa-solid fa-list-check', 'yzm-api-button yzm-summary-optimize-open-picker');
        button.disabled = candidates.length === 0;
        wrap.append(hidden, info, button);
        return wrap;
    }

    function getSelectedSummaryOptimizeRecordIds(panel, target = 'all') {
        const checkedIds = Array.from(panel?.querySelectorAll('[data-yzm-summary-optimize-record-id]:checked') || [])
            .map((input) => input.dataset.yzmSummaryOptimizeRecordId)
            .filter(Boolean);
        if (checkedIds.length) return new Set(checkedIds);
        return new Set();
    }

    function refreshSummaryOptimizeTargets(panel) {
        const select = panel?.querySelector('[data-yzm-summary-optimize-target]');
        const oldList = panel?.querySelector('[data-yzm-summary-optimize-target-list]');
        if (!select || !oldList) return;
        oldList.replaceWith(createSummaryOptimizeTargetSummary(select.value || 'all'));
    }

    function applySummaryOptimizeSelection(panel, target, selectedIds) {
        const select = panel?.querySelector('[data-yzm-summary-optimize-target]');
        const oldList = panel?.querySelector('[data-yzm-summary-optimize-target-list]');
        if (!select || !oldList) return;
        select.value = target || 'all';
        oldList.replaceWith(createSummaryOptimizeTargetSummary(select.value || 'all', selectedIds));
    }

    function openSummaryOptimizeTargetDialog(root) {
        const panel = root.querySelector('.yzm-summary-tool-panel');
        const targetSelect = panel?.querySelector('[data-yzm-summary-optimize-target]');
        const initialTarget = String(targetSelect?.value || 'all');
        let dialogTarget = initialTarget;
        let selectedIds = getSelectedSummaryOptimizeRecordIds(panel, initialTarget);

        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-summary-optimize-target-modal');
        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-summary-optimize-target-modal';
        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-summary-optimize-target-dialog';
        dialog.setAttribute('aria-label', '选择目标内容');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('div');
        title.className = 'yzm-summary-optimize-dialog-title';
        title.append(createIconNode('fa-solid fa-wand-magic-sparkles', ''), document.createTextNode('选择目标内容'));
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const body = document.createElement('div');
        body.className = 'yzm-summary-optimize-dialog-body';
        const selectWrap = createApiSelect(dialogTarget, [
            { label: '全部总结', value: 'all' },
            { label: '主线总结', value: 'main' },
            { label: '支线总结', value: 'branch' },
        ]);
        const dialogSelect = selectWrap.querySelector('.yzm-api-select');
        dialogSelect.dataset.yzmSummaryOptimizeDialogTarget = 'true';
        const selectionBar = document.createElement('div');
        selectionBar.className = 'yzm-summary-optimize-selection-bar';
        const count = document.createElement('div');
        count.className = 'yzm-summary-optimize-count';
        const selectAll = document.createElement('label');
        selectAll.className = 'yzm-summary-optimize-select-all';
        const selectAllCheckbox = document.createElement('input');
        selectAllCheckbox.type = 'checkbox';
        selectAllCheckbox.dataset.yzmSummaryOptimizeSelectAll = 'true';
        const selectAllText = document.createElement('span');
        selectAllText.textContent = '全选';
        selectAll.append(selectAllCheckbox, selectAllText);
        selectionBar.append(count, selectAll);
        const list = document.createElement('div');
        list.className = 'yzm-summary-optimize-target-list yzm-summary-optimize-dialog-list';

        const syncSelectedCount = () => {
            const candidates = getSummaryOptimizeCandidateRecords(dialogTarget);
            const availableIds = new Set(candidates.map(({ record }) => record.id).filter(Boolean));
            selectedIds = new Set([...selectedIds].filter((id) => availableIds.has(id)));
            const selectedCount = [...selectedIds].filter((id) => availableIds.has(id)).length;
            count.textContent = candidates.length
                ? `已选择 ${selectedCount} / ${candidates.length} 条`
                : '当前分类没有可优化的总结内容';
            selectAllCheckbox.disabled = candidates.length === 0;
            selectAllCheckbox.checked = candidates.length > 0 && selectedCount === candidates.length;
            selectAllCheckbox.indeterminate = selectedCount > 0 && selectedCount < candidates.length;
            selectAllText.textContent = selectAllCheckbox.checked ? '取消全选' : '全选';
            selectAll.classList.toggle('yzm-summary-optimize-select-all-disabled', candidates.length === 0);
            return candidates;
        };

        const renderList = () => {
            const candidates = syncSelectedCount();
            list.replaceChildren();
            if (!candidates.length) {
                const empty = document.createElement('div');
                empty.className = 'yzm-summary-optimize-empty';
                empty.textContent = '当前分类没有可优化的总结内容。';
                list.appendChild(empty);
                return;
            }
            candidates.forEach(({ table, record }, index) => {
                list.appendChild(createSummaryOptimizeTargetDialogRow(table, record, index, selectedIds.has(record.id)));
            });
        };

        body.append(selectWrap, selectionBar, list);

        const actions = document.createElement('div');
        actions.className = 'yzm-structure-actions yzm-summary-optimize-dialog-actions';
        const cancel = createButton('取消', 'yzm-add-table-confirm');
        const confirm = createButton('确定', 'yzm-add-table-confirm');
        actions.append(cancel, confirm);

        const closeModal = () => {
            removePluginElement(overlay);
            document.removeEventListener('keydown', handleKeydown);
        };
        const confirmSelection = () => {
            applySummaryOptimizeSelection(panel, dialogTarget, selectedIds);
            closeModal();
        };
        const handleKeydown = (event) => {
            if (event.key === 'Escape') closeModal();
        };

        dialogSelect.addEventListener('change', () => {
            dialogTarget = dialogSelect.value || 'all';
            selectedIds = new Set();
            renderList();
        });
        selectAllCheckbox.addEventListener('change', () => {
            const candidates = getSummaryOptimizeCandidateRecords(dialogTarget);
            const shouldSelectAll = selectAllCheckbox.checked;
            candidates.forEach(({ record }) => {
                if (!record.id) return;
                if (shouldSelectAll) selectedIds.add(record.id);
                else selectedIds.delete(record.id);
            });
            list.querySelectorAll('[data-yzm-summary-optimize-dialog-record-id]').forEach((input) => {
                input.checked = shouldSelectAll;
                input.closest('.yzm-summary-optimize-target-row')
                    ?.classList.toggle('yzm-summary-optimize-target-row-active', shouldSelectAll);
            });
            syncSelectedCount();
        });
        list.addEventListener('change', (event) => {
            const input = event.target;
            if (!input?.matches?.('[data-yzm-summary-optimize-dialog-record-id]')) return;
            const id = input.dataset.yzmSummaryOptimizeDialogRecordId;
            if (!id) return;
            if (input.checked) selectedIds.add(id);
            else selectedIds.delete(id);
            input.closest('.yzm-summary-optimize-target-row')
                ?.classList.toggle('yzm-summary-optimize-target-row-active', input.checked);
            syncSelectedCount();
        });
        close.onclick = closeModal;
        cancel.onclick = closeModal;
        confirm.onclick = confirmSelection;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        document.addEventListener('keydown', handleKeydown);

        dialog.append(header, body, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);
        renderList();
        confirm.focus({ preventScroll: true });
    }

    function createSummaryOptimizeTargetDialogRow(table, record, index, checked) {
        const label = document.createElement('label');
        label.className = checked
            ? 'yzm-summary-optimize-target-row yzm-summary-optimize-target-row-active'
            : 'yzm-summary-optimize-target-row';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = checked;
        checkbox.dataset.yzmSummaryOptimizeDialogRecordId = record.id;
        const body = document.createElement('div');
        body.className = 'yzm-summary-optimize-target-body';
        const title = document.createElement('strong');
        title.textContent = `${index + 1}. ${getSummaryPrimaryTitle(table, record)}`;
        const meta = document.createElement('span');
        const floorText = getSummaryFloorText(record);
        const scopedFloorText = formatScopedFloorText(floorText, getRecordFloorScope(record));
        const core = getSummaryValue(record, ['核心角色', '角色名', '主视角']);
        meta.textContent = [
            getSummaryKind(record) === 'branch' ? '支线' : '主线',
            record.hidden ? '已隐藏' : '',
            record.vectorSynced === true ? '已同步向量化' : '',
            scopedFloorText ? `楼层 ${scopedFloorText}` : '',
            core ? `核心 ${core}` : '',
        ].filter(Boolean).join(' · ');
        const time = getSummaryValue(record, ['时间', '日期', '更新时间']);
        const timeNode = document.createElement('span');
        timeNode.textContent = time || '';
        const preview = document.createElement('small');
        preview.textContent = truncateSummaryOptimizeText(getSummaryValue(record, ['总结内容']), 108);
        const arrow = createIconNode('fa-solid fa-chevron-right', 'yzm-summary-optimize-target-arrow');
        body.append(title, meta, timeNode, preview);
        label.append(checkbox, body, arrow);
        return label;
    }

    function clampPointerToFloorCount(value, totalFloors) {
        const normalizedTotal = Math.max(0, Math.round(Number(totalFloors) || 0));
        return Math.min(Math.max(0, Math.round(Number(value) || 0)), normalizedTotal);
    }

    function createSummaryRangeCard(totalFloors, startFloor = 0) {
        const lastFloorNumber = getLastChatFloorNumber(totalFloors);
        const normalizedStart = clampPointerToFloorCount(startFloor, lastFloorNumber);
        const startInput = createTraceNumberInput(String(normalizedStart), 'start');
        const endInput = createTraceNumberInput(String(lastFloorNumber), 'end');
        return createApiCard('总结范围', 'fa-regular fa-calendar', [
            createTraceRangeRow(
                createApiField('起始楼层', createTraceUnitInput(startInput, '层')),
                createIconNode('fa-solid fa-arrow-right', 'yzm-trace-range-arrow'),
                createApiField('结束楼层', createTraceUnitInput(endInput, '层'))
            ),
            createTraceHint(`楼层范围采用左闭右开区间，包含起始楼层，不包含结束楼层。当前总楼层 ${totalFloors}，最高楼层号 ${lastFloorNumber}。`),
        ]);
    }

    function createSummaryPromptCard(title, placeholder) {
        return createApiCard(title, 'fa-regular fa-lightbulb', [
            createTraceTextarea(placeholder),
        ]);
    }

    function getApproximateChatFloorCount() {
        const context = getContext();
        return Array.isArray(context?.chat) ? context.chat.length : 0;
    }

    function getLastChatFloorNumber(totalFloors = getApproximateChatFloorCount()) {
        return Math.max(0, Math.round(Number(totalFloors) || 0) - 1);
    }

    function createTraceStatCard(title, value, unit, desc, iconClassName, action = '') {
        const card = document.createElement('section');
        card.className = 'yzm-trace-stat-card';
        const icon = document.createElement('div');
        icon.className = 'yzm-trace-stat-icon';
        icon.appendChild(createIconNode(iconClassName, ''));
        const body = document.createElement('div');
        body.className = 'yzm-trace-stat-body';
        const label = document.createElement('span');
        label.textContent = title;
        const number = document.createElement('strong');
        number.append(document.createTextNode(value), createTraceUnit(unit));
        if (action === 'tracePointer' || action === 'summaryPointer' || action === 'historySummaryPointer') {
            number.appendChild(createTracePointerButton(action));
        }
        body.append(label, number);
        if (desc) {
            const small = document.createElement('small');
            small.textContent = desc;
            body.appendChild(small);
        }
        card.append(icon, body);
        return card;
    }

    function createTracePointerButton(action = 'tracePointer') {
        const button = createIconButton('修正', 'fa-solid fa-pen', 'yzm-trace-pointer-edit');
        button.dataset.yzmTraceAction = action === 'historySummaryPointer'
            ? 'editHistorySummaryPointer'
            : (action === 'summaryPointer' ? 'editSummaryPointer' : 'editPointer');
        return button;
    }

    function createTraceRangeCard(totalFloors, startFloor = 0) {
        const lastFloorNumber = getLastChatFloorNumber(totalFloors);
        const normalizedStart = clampPointerToFloorCount(startFloor, lastFloorNumber);
        const startInput = createTraceNumberInput(String(normalizedStart), 'start');
        const endInput = createTraceNumberInput(String(lastFloorNumber), 'end');
        return createApiCard('追溯范围', 'fa-regular fa-calendar', [
            createTraceRangeRow(
                createApiField('起始楼层', createTraceUnitInput(startInput, '层')),
                createIconNode('fa-solid fa-arrow-right', 'yzm-trace-range-arrow'),
                createApiField('结束楼层', createTraceUnitInput(endInput, '层'))
            ),
            createTraceHint(`楼层范围采用左闭右开区间，包含起始楼层，不包含结束楼层。当前总楼层 ${totalFloors}，最高楼层号 ${lastFloorNumber}。`),
        ]);
    }

    function createTraceTargetCard() {
        const selectWrap = createApiSelect('all', getTraceTargetOptions());
        selectWrap.querySelector('.yzm-api-select')?.setAttribute('data-yzm-trace-target-table', 'true');
        return createApiCard('目标记忆', 'fa-solid fa-table-cells-large', [
            createApiField('', selectWrap),
            createTraceTextBlock('系统将尝试将提取的内容分配到所有可用记忆中'),
        ]);
    }

    function getTraceTargetOptions() {
        return [
            { label: '全部记忆', value: 'all' },
            ...getTables()
                .filter((table) => table.id !== FIXED_TABLE_ID && !table.hidden)
                .map((table) => ({ label: table.name, value: table.id })),
        ];
    }

    function createTraceExecutionCard(options = {}) {
        const includeBatch = options.includeBatch !== false;
        const content = includeBatch
            ? [createTraceExecutionGrid(createTraceBatchSettings(options.taskKind || 'trace'), createTraceRunModeSettings(options))]
            : [createTraceRunModeSettings(options)];
        const card = createApiCard('执行设置', 'fa-solid fa-gear', content);
        card.classList.add('yzm-trace-execution-card');
        if (!includeBatch) {
            card.classList.add('yzm-trace-execution-card-compact');
        }
        return card;
    }

    function createTraceSwitchRow(switchButton, labelText) {
        const row = document.createElement('div');
        row.className = 'yzm-trace-switch-row';
        row.append(switchButton, document.createTextNode(labelText));
        return row;
    }

    function createTraceBatchSettings(taskKind = 'trace') {
        const settings = getPluginSettings();
        const isSummary = taskKind === 'summary';
        const enabledKey = isSummary ? 'summaryBatchEnabled' : 'traceBatchEnabled';
        const sizeKey = isSummary ? 'summaryBatchSize' : 'traceBatchSize';
        const block = document.createElement('div');
        block.className = 'yzm-trace-setting-block';
        const row = document.createElement('div');
        row.className = 'yzm-trace-switch-row';
        const switchButton = createConfigSwitch(settings[enabledKey], enabledKey);
        switchButton.dataset.yzmTaskBatchEnabled = enabledKey;
        row.append(switchButton, document.createTextNode('分批执行（推荐范围 > 50 层）'));
        const batchInput = createTraceNumberInput(String(settings[sizeKey] || DEFAULT_PLUGIN_SETTINGS[sizeKey]));
        const input = batchInput.querySelector('.yzm-api-input');
        if (input) {
            input.dataset.yzmTaskBatchSize = sizeKey;
            input.disabled = !settings[enabledKey];
        }
        block.append(
            row,
            createApiField('每批处理楼层数', createTraceUnitInput(batchInput, '层')),
            createTraceTextBlock('建议值：30-50 层。批次间会自动冷却 5 秒，避免 API 限流。')
        );
        return block;
    }

    function createTraceRunModeSettings(options = {}) {
        const settings = getPluginSettings();
        const modeKey = options.taskKind === 'summary' ? 'summaryRunMode' : 'traceRunMode';
        const forceConfirm = options.forceConfirm === true;
        const mode = !forceConfirm && settings[modeKey] === 'silent' ? 'silent' : 'confirm';
        const block = document.createElement('div');
        block.className = 'yzm-trace-setting-block';
        const title = document.createElement('div');
        title.className = 'yzm-api-field-label';
        title.textContent = '执行方式';
        const confirmLabel = options.confirmLabel || '弹窗确认';
        const confirmDesc = options.confirmDesc || '每批处理后弹窗确认，便于检查结果与进度';
        const silentDesc = options.silentDesc || '自动执行全部批次，完成后仅显示最终结果';
        const choices = [createTraceRadioOption(confirmLabel, confirmDesc, mode !== 'silent', options.radioName)];
        if (!forceConfirm) {
            choices.push(createTraceRadioOption('静默执行（不弹窗，直接写入）', silentDesc, mode === 'silent', options.radioName));
        }
        block.append(title, ...choices);
        return block;
    }

    function createTraceHeaderCard(title, desc, iconClassName) {
        const card = document.createElement('section');
        card.className = 'yzm-config-card yzm-trace-header-card';
        const heading = document.createElement('div');
        heading.className = 'yzm-scheme-title';
        heading.append(createIconNode(iconClassName, ''), document.createTextNode(title));
        const text = document.createElement('div');
        text.className = 'yzm-scheme-desc';
        text.textContent = desc;
        card.append(heading, text);
        return card;
    }

    function createTraceRangeRow(left, arrow, right) {
        const row = document.createElement('div');
        row.className = 'yzm-trace-range-row';
        row.append(left, arrow, right);
        return row;
    }

    function createTraceExecutionGrid(left, right) {
        const grid = document.createElement('div');
        grid.className = 'yzm-trace-execution-grid';
        grid.append(left, right);
        return grid;
    }

    function createTraceNumberInput(value, rangeRole = '') {
        const wrap = createApiInput(value, 'number');
        wrap.classList.add('yzm-trace-number-input');
        const input = wrap.querySelector('.yzm-api-input');
        if (input) {
            input.value = value;
            input.min = '0';
            input.step = '1';
            if (rangeRole) input.dataset.yzmTraceRange = rangeRole;
        }
        return wrap;
    }

    function createTraceUnitInput(inputWrap, unit) {
        const wrap = document.createElement('div');
        wrap.className = 'yzm-trace-unit-input';
        wrap.append(inputWrap, createTraceUnit(unit));
        return wrap;
    }

    function createTraceUnit(unit) {
        const node = document.createElement('span');
        node.className = 'yzm-trace-unit';
        node.textContent = unit;
        return node;
    }

    function createTraceCardText(title, desc) {
        const text = document.createElement('div');
        text.className = 'yzm-trace-card-text';
        const strong = document.createElement('strong');
        strong.textContent = title;
        const small = document.createElement('small');
        small.textContent = desc;
        text.append(strong, small);
        return text;
    }

    function createTraceTextBlock(text) {
        const block = document.createElement('div');
        block.className = 'yzm-trace-text';
        block.textContent = text;
        return block;
    }

    function createTraceTextarea(placeholder) {
        const textarea = document.createElement('textarea');
        textarea.className = 'yzm-trace-textarea';
        textarea.placeholder = placeholder;
        textarea.maxLength = 500;
        preparePluginTextControl(textarea);
        return textarea;
    }

    function createTraceHint(text) {
        const hint = document.createElement('div');
        hint.className = 'yzm-trace-hint';
        hint.append(createIconNode('fa-regular fa-lightbulb', ''), document.createTextNode(text));
        return hint;
    }

    function createTraceRadioOption(title, desc, checked, name = 'yzm-trace-run-mode') {
        const option = document.createElement('label');
        option.className = checked ? 'yzm-trace-radio yzm-trace-radio-active' : 'yzm-trace-radio';
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = name;
        input.checked = checked;
        input.value = title.includes('静默') ? 'silent' : 'confirm';
        const text = createTraceCardText(title, desc);
        option.append(input, text);
        return option;
    }

    function createTraceStartButton(label, action = '') {
        const button = createIconButton(label, 'fa-solid fa-wand-magic-sparkles', 'yzm-trace-start-button');
        button.dataset.yzmTaskAction = action;
        syncTaskButtonRunningState(button);
        return button;
    }

    function getTaskPanelRange(panel) {
        const totalFloors = getApproximateChatFloorCount();
        const lastFloorNumber = getLastChatFloorNumber(totalFloors);
        const startFloor = Math.round(normalizeNumberSetting(panel?.querySelector('[data-yzm-trace-range="start"]')?.value, 0, lastFloorNumber, 0, 0));
        const endFloor = Math.round(normalizeNumberSetting(panel?.querySelector('[data-yzm-trace-range="end"]')?.value, 0, lastFloorNumber, lastFloorNumber, 0));
        const fromFloor = Math.min(startFloor, endFloor);
        const toFloorExclusive = Math.max(startFloor, endFloor);
        return {
            start: fromFloor,
            end: Math.min(toFloorExclusive, totalFloors),
        };
    }

    function formatTaskDisplayRange(start, end) {
        const from = Math.max(0, Math.round(Number(start) || 0));
        const exclusiveEnd = Math.max(from, Math.round(Number(end) || 0));
        return `${from}-${exclusiveEnd}`;
    }

    function getTaskPanelOptions(panel) {
        const targetTable = String(panel?.querySelector('[data-yzm-trace-target-table]')?.value || 'all');
        const summaryTarget = String(panel?.querySelector('[data-yzm-summary-optimize-target]')?.value || 'all');
        const summaryRecordIds = Array.from(panel?.querySelectorAll('[data-yzm-summary-optimize-record-id]:checked') || [])
            .map((input) => input.dataset.yzmSummaryOptimizeRecordId)
            .filter(Boolean);
        const note = String(panel?.querySelector('[data-yzm-task-note]')?.value || '').trim();
        const optimizeContextEnabled = panel?.querySelector('[data-yzm-optimize-context-toggle]')?.classList.contains('yzm-config-switch-on') === true;
        const optimizeContextCountInput = panel?.querySelector('[data-yzm-optimize-context-count]');
        const optimizeContextCount = Math.round(normalizeNumberSetting(optimizeContextCountInput?.value, 1, 200, 10, 0));
        if (optimizeContextCountInput) optimizeContextCountInput.value = String(optimizeContextCount);
        const silent = panel?.querySelector('.yzm-trace-radio-active input')?.value === 'silent';
        const batchSizeInput = panel?.querySelector('[data-yzm-task-batch-size]');
        const batchSizeKey = batchSizeInput?.dataset.yzmTaskBatchSize || '';
        const batchEnabledKey = batchSizeKey === 'summaryBatchSize' ? 'summaryBatchEnabled' : 'traceBatchEnabled';
        const settings = getPluginSettings();
        return {
            ...getTaskPanelRange(panel),
            tableId: targetTable === 'all' ? '' : targetTable,
            summaryTarget,
            summaryRecordIds,
            note,
            optimizeContextEnabled,
            optimizeContextCount,
            silent,
            batchEnabled: !!settings[batchEnabledKey],
            batchSize: Math.round(normalizeNumberSetting(batchSizeInput?.value, 1, 9999, settings[batchSizeKey] || 40, 0)),
        };
    }

    function updateTaskBatchEnabled(button) {
        const key = button?.dataset?.yzmTaskBatchEnabled;
        if (!key) return;
        const isOn = toggleConfigSwitch(button);
        updatePluginSetting(key, isOn);
        const input = button.closest('.yzm-trace-setting-block')?.querySelector('[data-yzm-task-batch-size]');
        if (input) input.disabled = !isOn;
    }

    function updateTaskBatchSize(input) {
        const key = input?.dataset?.yzmTaskBatchSize;
        if (!key) return;
        const value = Math.round(normalizeNumberSetting(input.value, 1, 9999, DEFAULT_PLUGIN_SETTINGS[key] || 40, 0));
        input.value = String(value);
        updatePluginSetting(key, value);
    }

    function setTaskButtonRunning(button, isRunning, label = '') {
        if (!button) return;
        if (isRunning) {
            if (!button.dataset.yzmOriginalText) button.dataset.yzmOriginalText = button.querySelector('span')?.textContent || '';
            button.disabled = false;
            const span = button.querySelector('span');
            if (span) span.textContent = label || '停止任务';
            button.dataset.yzmTaskStop = 'true';
            button.classList.add('yzm-api-button-loading');
            button.classList.add('yzm-trace-start-button-stop');
            return;
        }
        button.disabled = false;
        const span = button.querySelector('span');
        if (span && button.dataset.yzmOriginalText) span.textContent = button.dataset.yzmOriginalText;
        delete button.dataset.yzmTaskStop;
        button.classList.remove('yzm-api-button-loading');
        button.classList.remove('yzm-trace-start-button-stop');
    }

    function syncTaskButtonRunningState(button) {
        if (!button) return;
        const action = button.dataset.yzmTaskAction || '';
        if (taskRunnerBusy && action === taskRunnerActiveAction) {
            setTaskButtonRunning(button, true, taskRunnerProgressLabel || '停止任务');
            return;
        }
        if (button.dataset.yzmTaskStop === 'true') {
            setTaskButtonRunning(button, false);
        }
    }

    function syncVisibleTaskButtons(root = document.getElementById(ROOT_ID)) {
        root?.querySelectorAll?.('[data-yzm-task-action]').forEach((button) => {
            syncTaskButtonRunningState(button);
        });
    }

    function requestStopTaskRunner(root = document.getElementById(ROOT_ID)) {
        if (!taskRunnerBusy) return;
        taskRunnerStopRequested = true;
        taskRunnerAbortController?.abort?.();
        activeTaskResultDialogCloser?.(false);
        taskRunnerProgressLabel = '正在停止...';
        syncVisibleTaskButtons(root);
    }

    function getTaskActionLabel(action) {
        if (action === 'trace') return '手动追溯';
        if (action === 'summary') return '手动总结';
        if (action === 'traceOptimize') return '追溯优化';
        if (action === 'summaryOptimize') return '总结优化';
        return '记忆任务';
    }

    function formatTaskPreview(result) {
        const rawText = String(result?.text || '').trim();
        if (rawText) return rawText;
        const preview = String(result?.preview || '').trim();
        return preview || '模型返回了可写入结果。';
    }

    function formatSummaryOptimizeOldText(result) {
        return (Array.isArray(result?.targets) ? result.targets : [])
            .map((target, index) => {
                const payload = target.oldPayload || {};
                return [
                    `【原总结 ${index + 1}】${target.title ? ` ${target.title}` : ''}`,
                    target.floorText ? `楼层范围：${target.floorText}` : '',
                    payload.character ? `核心角色：${payload.character}` : '',
                    payload.summary ? `总结内容：\n${payload.summary}` : '',
                    payload.unresolved ? `未解决问题：\n${payload.unresolved}` : '',
                    payload.remark ? `备注：\n${payload.remark}` : '',
                ].filter(Boolean).join('\n');
            })
            .join('\n\n');
    }

    function openTaskResultConfirmDialog(root, options = {}) {
        return new Promise((resolve) => {
            const modalHost = getGlobalModalHost(root);
            removeGlobalModal(root, '.yzm-task-result-modal');

            const overlay = document.createElement('div');
            overlay.className = 'yzm-structure-modal yzm-task-result-modal';

            const dialog = document.createElement('section');
            dialog.className = 'yzm-structure-dialog yzm-task-result-dialog';
            dialog.setAttribute('aria-label', options.title || '任务结果确认');

            const header = document.createElement('div');
            header.className = 'yzm-structure-header';
            const title = document.createElement('strong');
            title.className = 'yzm-structure-title';
            title.textContent = options.title || '确认写入结果';
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'yzm-structure-close';
            close.setAttribute('aria-label', '关闭任务结果');
            close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            header.append(title, close);

            const meta = document.createElement('div');
            meta.className = 'yzm-task-result-meta';
            meta.textContent = options.description || '请确认模型结果是否写入插件记忆。';
            if (options.warning === true) meta.classList.add('yzm-task-result-meta-warning');

            const preview = document.createElement('textarea');
            preview.className = 'yzm-task-result-preview';
            preview.value = formatTaskPreview(options.result);
            preview.readOnly = options.readOnly === true;
            preparePluginTextControl(preview);

            let compare = null;
            let editableTextarea = preview;
            if (options.compare === true) {
                compare = document.createElement('div');
                compare.className = 'yzm-task-result-compare';
                const oldBlock = document.createElement('textarea');
                oldBlock.className = 'yzm-task-result-preview yzm-task-result-compare-text';
                oldBlock.value = formatSummaryOptimizeOldText(options.result) || '（没有旧内容）';
                oldBlock.readOnly = true;
                preparePluginTextControl(oldBlock);
                const newBlock = document.createElement('textarea');
                newBlock.className = 'yzm-task-result-preview yzm-task-result-compare-text';
                newBlock.value = formatTaskPreview(options.result);
                preparePluginTextControl(newBlock);
                editableTextarea = newBlock;
                const oldWrap = document.createElement('div');
                oldWrap.className = 'yzm-task-result-compare-pane';
                const oldTitle = document.createElement('strong');
                oldTitle.textContent = '旧内容';
                oldWrap.append(oldTitle, oldBlock);
                const newWrap = document.createElement('div');
                newWrap.className = 'yzm-task-result-compare-pane';
                const newTitle = document.createElement('strong');
                newTitle.textContent = '新内容';
                newWrap.append(newTitle, newBlock);
                compare.append(oldWrap, newWrap);
            }

            const actions = document.createElement('div');
            actions.className = 'yzm-structure-actions yzm-task-result-actions';
            const confirm = createButton(options.confirmLabel || '确认写入', 'yzm-add-table-confirm');
            const cancel = options.cancelLabel
                ? createButton(options.cancelLabel, 'yzm-api-button')
                : null;
            const retry = options.retryLabel
                ? createIconButton(options.retryLabel, 'fa-solid fa-rotate-right', 'yzm-api-button yzm-api-button-primary')
                : null;
            if (cancel) actions.append(cancel);
            if (retry) actions.append(retry);
            actions.append(confirm);

            const body = document.createElement('div');
            body.className = 'yzm-task-result-body';
            body.append(compare || preview);

            dialog.append(header, meta, body, actions);
            overlay.appendChild(dialog);
            modalHost.appendChild(overlay);

            let settled = false;
            const closeWith = (value) => {
                if (settled) return;
                settled = true;
                if (activeTaskResultDialogCloser === closeWith) activeTaskResultDialogCloser = null;
                removePluginElement(overlay);
                document.removeEventListener('keydown', handleKeydown, true);
                resolve(value);
            };
            activeTaskResultDialogCloser = closeWith;
            const handleKeydown = (event) => {
                if (event.key !== 'Escape') return;
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation?.();
            };
            close.onclick = () => closeWith({ action: 'cancel', cancelled: true });
            if (cancel) cancel.onclick = () => closeWith({ action: 'cancel', cancelled: true });
            if (retry) retry.onclick = () => closeWith({ action: 'retry', retry: true });
            confirm.onclick = () => closeWith(options.readOnly === true
                ? { action: 'confirm' }
                : { action: 'confirm', text: editableTextarea.value });
            dialog.addEventListener('click', (event) => event.stopPropagation());
            document.addEventListener('keydown', handleKeydown, true);
        });
    }

    function openCharacterGrowthTaskDialog(root, result) {
        return new Promise((resolve) => {
            const modalHost = getGlobalModalHost(root);
            removeGlobalModal(root, '.yzm-character-growth-modal');

            const overlay = document.createElement('div');
            overlay.className = 'yzm-structure-modal yzm-character-growth-modal';
            const dialog = document.createElement('section');
            dialog.className = 'yzm-structure-dialog yzm-character-growth-dialog';
            dialog.setAttribute('aria-label', '选择属性成长任务');

            const header = document.createElement('div');
            header.className = 'yzm-structure-header';
            const title = document.createElement('strong');
            title.className = 'yzm-structure-title';
            title.textContent = `${result.characterName || '角色'}的成长任务`;
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'yzm-structure-close';
            close.setAttribute('aria-label', '关闭成长任务');
            close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            header.append(title, close);

            const meta = document.createElement('div');
            meta.className = 'yzm-character-growth-meta';
            meta.textContent = result?.meta?.profileFound
                ? '已结合当前剧情、角色状态和角色档案生成。'
                : '已结合当前剧情和角色状态生成。';

            const selectAllLabel = document.createElement('label');
            selectAllLabel.className = 'yzm-character-growth-select-all';
            const selectAll = document.createElement('input');
            selectAll.type = 'checkbox';
            selectAll.className = 'yzm-character-growth-checkbox';
            const selectAllText = document.createElement('span');
            selectAllText.textContent = '全选';
            selectAllLabel.append(selectAll, selectAllText);

            const list = document.createElement('div');
            list.className = 'yzm-character-growth-list';
            (Array.isArray(result?.tasks) ? result.tasks : []).forEach((task) => {
                const item = document.createElement('label');
                item.className = 'yzm-character-growth-task';
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.className = 'yzm-character-growth-checkbox';
                checkbox.value = task.id;
                checkbox.dataset.yzmCharacterGrowthTask = 'true';

                const content = document.createElement('span');
                content.className = 'yzm-character-growth-task-content';
                const taskHeader = document.createElement('span');
                taskHeader.className = 'yzm-character-growth-task-header';
                const taskTitle = document.createElement('strong');
                taskTitle.className = 'yzm-character-growth-task-title';
                taskTitle.textContent = task.title;
                const target = document.createElement('span');
                target.className = 'yzm-character-growth-target';
                target.textContent = task.targetColumn;
                taskHeader.append(taskTitle, target);

                const description = document.createElement('span');
                description.className = 'yzm-character-growth-description';
                description.textContent = task.description;
                const footer = document.createElement('span');
                footer.className = 'yzm-character-growth-task-footer';
                const completion = document.createElement('span');
                completion.textContent = task.completion ? `完成条件：${task.completion}` : '完成条件：按剧情达成任务目标';
                const reward = document.createElement('strong');
                reward.className = 'yzm-character-growth-reward';
                reward.textContent = `${task.attribute} +${task.increase}`;
                footer.append(completion, reward);
                content.append(taskHeader, description, footer);
                item.append(checkbox, content);
                list.appendChild(item);
            });

            const actions = document.createElement('div');
            actions.className = 'yzm-structure-actions yzm-character-growth-actions';
            const confirm = createIconButton('接取所选任务', 'fa-solid fa-check', 'yzm-add-table-confirm yzm-character-growth-confirm');
            confirm.disabled = true;
            actions.appendChild(confirm);
            dialog.append(header, meta, selectAllLabel, list, actions);
            overlay.appendChild(dialog);
            modalHost.appendChild(overlay);

            let settled = false;
            const taskCheckboxes = () => [...list.querySelectorAll('[data-yzm-character-growth-task]')];
            const updateSelection = () => {
                const checkboxes = taskCheckboxes();
                const selectedCount = checkboxes.filter((checkbox) => checkbox.checked).length;
                confirm.disabled = selectedCount === 0;
                selectAll.checked = !!checkboxes.length && selectedCount === checkboxes.length;
                selectAll.indeterminate = selectedCount > 0 && selectedCount < checkboxes.length;
            };
            const closeWith = (value) => {
                if (settled) return;
                settled = true;
                removePluginElement(overlay);
                document.removeEventListener('keydown', handleKeydown, true);
                resolve(value);
            };
            const handleKeydown = (event) => {
                if (event.key !== 'Escape') return;
                event.preventDefault();
                closeWith({ cancelled: true, selectedTaskIds: [] });
            };
            selectAll.addEventListener('change', () => {
                taskCheckboxes().forEach((checkbox) => { checkbox.checked = selectAll.checked; });
                updateSelection();
            });
            list.addEventListener('change', updateSelection);
            close.onclick = () => closeWith({ cancelled: true, selectedTaskIds: [] });
            confirm.onclick = () => closeWith({
                cancelled: false,
                selectedTaskIds: taskCheckboxes().filter((checkbox) => checkbox.checked).map((checkbox) => checkbox.value),
            });
            dialog.addEventListener('click', (event) => event.stopPropagation());
            document.addEventListener('keydown', handleKeydown, true);
        });
    }

    async function runCharacterGrowthTaskFlow(root, table, record, button) {
        if (!YuzukiMemory.TaskRunner?.runCharacterGrowthTasks) {
            showTaskToast('属性成长任务模块尚未加载。', 'error');
            return;
        }
        if (taskRunnerBusy || window.yzmMemoryManualTaskRunning === true) {
            showTaskToast('当前已有记忆任务正在执行，请等待完成后再生成。', 'warning');
            return;
        }
        const icon = button?.querySelector('i');
        const originalIconClass = icon?.className || 'fa-solid fa-robot';
        if (button) button.disabled = true;
        if (icon) icon.className = 'fa-solid fa-spinner fa-spin';
        taskRunnerBusy = true;
        window.yzmMemoryManualTaskRunning = true;
        YuzukiMemory.TaskRunner.cancelPendingAutoTask?.();
        let result;
        try {
            result = await YuzukiMemory.TaskRunner.runCharacterGrowthTasks(getState(), {
                recordId: record?.id,
                llmSnapshot: YuzukiMemory.TaskRunner.createLlmRequestSnapshot?.('characterGrowth') || null,
            });
        } catch (error) {
            console.error('[yuzuki-Memory] Failed to generate character growth tasks.', error);
            result = { success: false, error: error?.message || String(error) };
        } finally {
            taskRunnerBusy = false;
            window.yzmMemoryManualTaskRunning = false;
            if (button?.isConnected) button.disabled = false;
            if (icon?.isConnected) icon.className = originalIconClass;
        }
        if (!result?.success) {
            showTaskToast(result?.error || '属性成长任务生成失败。', result?.toastOnly ? 'warning' : 'error');
            return;
        }

        const selection = await openCharacterGrowthTaskDialog(root, result);
        if (selection?.cancelled) return;
        const committed = YuzukiMemory.TaskRunner.commitCharacterGrowthTasks(
            getState(),
            result,
            selection?.selectedTaskIds || [],
        );
        if (!committed?.success) {
            showTaskToast(committed?.error || '成长任务写入失败。', 'error');
            return;
        }
        if (!persistStateOrReload(root, '当前会话尚未就绪，成长任务未保存。', {
            tableId: table.id,
            recordId: record.id,
            values: committed.record?.values || {},
        })) return;
        renderWorkspaceList(root);
        renderTableWorkspace(root);
        bindPanelInteractions(root);
        showTaskToast(`已接取 ${committed.count} 个属性成长任务。`, 'success');
    }

    function completeCharacterGrowthTaskFlow(root, table, record, column, taskText) {
        const characterStatus = YuzukiMemory.CharacterStatus;
        const reward = characterStatus?.parseGrowthTaskReward?.(table, taskText);
        if (!reward || !characterStatus?.completeGrowthTask) {
            showTaskToast('该任务没有可识别的基础属性奖励。', 'error');
            return;
        }
        const confirmed = window.confirm(
            `确认完成“${reward.title}”？\n\n基础属性“${reward.attribute}”将增加 ${reward.increase} 点，并从“${column}”中清除此任务。`,
        );
        if (!confirmed) return;

        const completed = characterStatus.completeGrowthTask(getState(), {
            tableId: table?.id,
            recordId: record?.id,
            column,
            taskText,
        });
        if (!completed?.success) {
            showTaskToast(completed?.error || '成长任务结算失败。', 'error');
            return;
        }
        if (!persistStateOrReload(root, '当前会话尚未就绪，任务奖励未保存。', {
            tableId: table.id,
            recordId: record.id,
            values: completed.record?.values || {},
        })) return;

        renderWorkspaceList(root);
        renderTableWorkspace(root);
        bindPanelInteractions(root);
        showTaskToast(
            `已完成“${completed.title}”：${completed.attribute} ${completed.previousValue} → ${completed.nextValue}，任务已清理。`,
            'success',
        );
    }

    function openAutoTaskConfirmDialog(root, task) {
        return new Promise((resolve) => {
            const modalHost = getGlobalModalHost(root);
            removeGlobalModal(root, '.yzm-auto-task-modal');

            const overlay = document.createElement('div');
            overlay.className = 'yzm-structure-modal yzm-auto-task-modal';

            const dialog = document.createElement('section');
            dialog.className = 'yzm-structure-dialog yzm-auto-task-dialog';
            dialog.setAttribute('aria-label', `${task.title}触发确认`);

            const header = document.createElement('div');
            header.className = 'yzm-structure-header';
            const title = document.createElement('strong');
            title.className = 'yzm-structure-title';
            title.textContent = `${task.title}触发`;
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'yzm-structure-close';
            close.setAttribute('aria-label', '关闭自动任务确认');
            close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            header.append(title, close);

            const info = document.createElement('div');
            info.className = 'yzm-auto-task-info';
            info.textContent = `当前 ${task.currentCount} 层，上次指针 ${task.lastIndex}，阈值 ${task.threshold} 层。本次处理楼层 ${formatTaskDisplayRange(task.start, task.end)}，延迟的 ${task.delay} 层保留给后续上下文。`;

            const postponeRow = document.createElement('label');
            postponeRow.className = 'yzm-auto-task-postpone';
            const postponeInput = document.createElement('input');
            postponeInput.className = 'yzm-config-number-input';
            postponeInput.type = 'number';
            postponeInput.min = '1';
            postponeInput.max = '9999';
            postponeInput.step = '1';
            postponeInput.value = '1';
            preparePluginTextControl(postponeInput);
            postponeRow.append(document.createTextNode('顺延'), postponeInput, document.createTextNode('层后再提醒'));

            const actions = document.createElement('div');
            actions.className = 'yzm-structure-actions yzm-auto-task-actions';
            const cancel = createButton('取消', 'yzm-api-button');
            const postpone = createButton('顺延', 'yzm-api-button');
            const confirm = createButton('执行', 'yzm-add-table-confirm');
            actions.append(cancel, postpone, confirm);

            dialog.append(header, info, postponeRow, actions);
            overlay.appendChild(dialog);
            modalHost.appendChild(overlay);

            const closeWith = (value) => {
                removePluginElement(overlay);
                document.removeEventListener('keydown', handleKeydown, true);
                resolve(value);
            };
            const readPostpone = () => Math.max(1, Math.round(Number(postponeInput.value) || 1));
            const handleKeydown = (event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    event.stopImmediatePropagation?.();
                    return;
                }
                if (event.key === 'Enter') closeWith({ action: 'confirm', postpone: 0 });
            };
            close.onclick = () => closeWith({ action: 'cancel', postpone: 0 });
            cancel.onclick = () => closeWith({ action: 'cancel', postpone: 0 });
            postpone.onclick = () => closeWith({ action: 'confirm', postpone: readPostpone() });
            confirm.onclick = () => closeWith({ action: 'confirm', postpone: 0 });
            dialog.addEventListener('click', (event) => event.stopPropagation());
            document.addEventListener('keydown', handleKeydown, true);
        });
    }

    function openBatchFailureDialog(root, options = {}) {
        return new Promise((resolve) => {
            const modalHost = getGlobalModalHost(root);
            removeGlobalModal(root, '.yzm-batch-failure-modal');

            const overlay = document.createElement('div');
            overlay.className = 'yzm-structure-modal yzm-batch-failure-modal';

            const dialog = document.createElement('section');
            dialog.className = 'yzm-structure-dialog yzm-batch-failure-dialog';
            dialog.setAttribute('aria-label', '批次异常处理');

            const header = document.createElement('div');
            header.className = 'yzm-structure-header';
            const title = document.createElement('strong');
            title.className = 'yzm-structure-title';
            title.textContent = `第 ${options.batchIndex || 1} 批执行失败`;
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'yzm-structure-close';
            close.setAttribute('aria-label', '停止后续批次');
            close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            header.append(title, close);

            const meta = document.createElement('div');
            meta.className = 'yzm-task-result-meta';
            meta.textContent = `当前批次 ${options.batchIndex || 1}/${options.batchTotal || 1}，楼层 ${formatTaskDisplayRange(options.start ?? 0, options.end ?? 0)}。`;

            const preview = document.createElement('textarea');
            preview.className = 'yzm-task-result-preview';
            preview.readOnly = true;
            preview.value = String(options.error || '未知错误');
            if (options.rawStreamResponse) {
                preview.value += '\n\n已接收的原始响应（可能含推理内容，分享前请检查）\n' + options.rawStreamResponse;
            }
            preparePluginTextControl(preview);

            const actions = document.createElement('div');
            actions.className = 'yzm-structure-actions yzm-task-result-actions';
            const stop = createButton('停止任务', 'yzm-api-button');
            const next = createButton('继续后续批次', 'yzm-api-button');
            const retry = createButton('重试本批', 'yzm-add-table-confirm');
            actions.append(stop, next, retry);

            dialog.append(header, meta, preview, actions);
            overlay.appendChild(dialog);
            modalHost.appendChild(overlay);

            let settled = false;
            const closeWith = (value) => {
                if (settled) return;
                settled = true;
                removePluginElement(overlay);
                document.removeEventListener('keydown', handleKeydown, true);
                resolve(value);
            };
            const handleKeydown = (event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    event.stopImmediatePropagation?.();
                    return;
                }
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) closeWith('retry');
            };
            close.onclick = () => closeWith('stop');
            stop.onclick = () => closeWith('stop');
            next.onclick = () => closeWith('continue');
            retry.onclick = () => closeWith('retry');
            dialog.addEventListener('click', (event) => event.stopPropagation());
            document.addEventListener('keydown', handleKeydown, true);
            retry.focus();
        });
    }

    function commitTaskResult(action, state, result) {
        if (action === 'trace' || action === 'traceOptimize') return YuzukiMemory.TaskRunner.commitTraceResult(state, result);
        if (action === 'summaryOptimize') return YuzukiMemory.TaskRunner.commitSummaryOptimizeResult(state, result);
        if (action === 'summary') return YuzukiMemory.TaskRunner.commitSummaryResult(state, result);
        return result;
    }

    function markTaskStateUpdated(action = '', result = {}) {
        const manualEditedAt = YuzukiMemory.BranchSnapshot?.markManualEdit?.() || Date.now();
        if (!saveState({ force: true, saveOrigin: 'manual' })) {
            throw new Error('任务结果保存失败，不能确认已写入。请保持当前聊天并备份结果后重试。');
        }
        YuzukiMemory.BranchSnapshot?.captureCurrentStateSnapshot?.(getState(), {
            sessionId: loadedSessionId,
            timestamp: manualEditedAt,
        });
        window.dispatchEvent(new CustomEvent('yzm-memory-state-updated', {
            detail: {
                source: 'task-runner',
                action,
                count: Number(result?.count) || 0,
            },
        }));
        if (action === 'traceOptimize') {
            (Array.isArray(result?.mergedTableIds) ? result.mergedTableIds : [])
                .forEach((tableId) => scheduleManagedVectorTableSync(tableId, { force: true, delay: 0 }));
        }
    }

    function refreshAfterTask(root, options = {}) {
        if (options.persist !== false) saveState();
        renderWorkspaceList(root);
        renderTableWorkspace(root);
        if (activeWorkspaceView === 'trace') renderTraceWorkspace(root);
        if (activeWorkspaceView === 'summaryTool') renderSummaryToolWorkspace(root);
        bindPanelInteractions(root);
        syncVisibleTaskButtons(root);
    }

    function buildTaskBatches(options) {
        const start = Math.max(0, Math.round(Number(options.start) || 0));
        const end = Math.max(start, Math.round(Number(options.end) || 0));
        const size = Math.max(1, Math.round(Number(options.batchSize) || 40));
        if (!options.batchEnabled || end - start <= size) return [{ start, end }];
        const batches = [];
        for (let cursor = start; cursor < end; cursor += size) {
            batches.push({ start: cursor, end: Math.min(cursor + size, end) });
        }
        return batches;
    }

    function waitForTaskCooldown(ms = 5000) {
        return new Promise((resolve) => window.setTimeout(resolve, ms));
    }

    async function waitForTaskBuffer(label = '等待数据完全写入', seconds = 6) {
        console.log(`[yuzuki-Memory Task] ${label} (${seconds}s)...`);
        for (let remaining = Math.max(1, Math.round(Number(seconds) || 1)); remaining > 0; remaining -= 1) {
            if (taskRunnerStopRequested) return false;
            taskRunnerProgressLabel = `停止任务 (${remaining}s)`;
            syncVisibleTaskButtons();
            await waitForTaskCooldown(1000);
        }
        taskRunnerProgressLabel = '停止任务';
        syncVisibleTaskButtons();
        return !taskRunnerStopRequested;
    }

    function mergeTaskResults(results, action) {
        const successful = results.filter((result) => result?.success);
        const last = successful[successful.length - 1] || null;
        const totalCount = successful.reduce((sum, result) => sum + (Number(result.count) || 0), 0);
        return {
            ...(last || { success: true }),
            success: true,
            kind: last?.kind || (action === 'summary' ? 'summary' : 'trace'),
            count: totalCount,
            batches: successful.length,
            range: successful.length
                ? { start: successful[0].range?.start ?? 0, end: last?.range?.end ?? 0 }
                : undefined,
        };
    }

    function showTaskToast(message, type = 'info') {
        if (typeof toastr !== 'undefined') {
            const fn = typeof toastr[type] === 'function' ? toastr[type] : toastr.info;
            fn.call(toastr, message, '柚月记忆', { timeOut: 3500 });
            return;
        }
        console.log(`[yuzuki-Memory] ${message}`);
    }

    async function runSingleTaskBatch(action, options) {
        const requiresConfirmation = action === 'summaryOptimize' || !options.silent;
        // Long streaming tasks may outlive the state object captured before the request.
        // Always commit explicitly against the latest state after generation finishes.
        const taskOptions = { ...options, previewOnly: true };
        let state = getState();
        let result;
        if (action === 'trace') result = await YuzukiMemory.TaskRunner.runTrace(state, taskOptions);
        else if (action === 'summary') result = await YuzukiMemory.TaskRunner.runSummary(state, taskOptions);
        else if (action === 'traceOptimize') result = await YuzukiMemory.TaskRunner.runTraceOptimize(state, taskOptions);
        else if (action === 'summaryOptimize') result = await YuzukiMemory.TaskRunner.runSummaryOptimize(state, taskOptions);
        else return { success: false, error: '未知任务类型。' };

        if (!result?.success && String(result?.text || result?.preview || '').trim()) {
            const needsClosureConfirmation = result?.requiresMemoryClosureConfirmation === true;
            const confirmation = await openTaskResultConfirmDialog(ensureRoot(), {
                title: needsClosureConfirmation
                    ? 'AI 返回缺少 </Memory> 闭合标签'
                    : `${getTaskActionLabel(action)}结果需要修正`,
                description: needsClosureConfirmation
                    ? '检测到 AI 已返回内容，但结尾缺少 </Memory> 闭合标签。请自行检查内容是被截断，还是仅遗漏闭合标签；可直接编辑后“强制写入”，也可点击“重试”重新请求。'
                    : (options.batchIndex
                        ? `第 ${options.batchIndex}/${options.batchTotal} 批，楼层 ${formatTaskDisplayRange(options.start, options.end)} 没有解析到有效写入。可直接修改模型返回内容后再次确认写入。`
                        : '模型返回内容没有解析到有效写入。可直接修改返回内容后再次确认写入。'),
                result,
                compare: false,
                warning: needsClosureConfirmation,
                confirmLabel: needsClosureConfirmation ? '强制写入' : '确认写入',
                cancelLabel: needsClosureConfirmation ? '取消写入' : '',
                retryLabel: needsClosureConfirmation ? '重试' : '',
            });
            if (confirmation?.action === 'retry') {
                return {
                    ...result,
                    success: false,
                    retryRequested: true,
                    error: '用户选择重新请求当前任务。',
                };
            }
            if (!confirmation || confirmation.cancelled || confirmation.action === 'cancel') {
                taskRunnerStopRequested = true;
                taskRunnerAbortController?.abort?.();
                return { ...result, cancelled: true, error: result.error || '用户取消写入。' };
            }
            if (confirmation && typeof confirmation === 'object' && 'text' in confirmation) {
                result = YuzukiMemory.TaskRunner.rebuildTaskResultFromText(action, result, confirmation.text, {
                    forceMemoryEnvelopeRepair: needsClosureConfirmation,
                });
                if (!result?.success) return result;
                state = getState();
                result = commitTaskResult(action, state, result);
                return result;
            }
        }
        if (!result?.success) return result;
        if (requiresConfirmation) {
            const confirmation = await openTaskResultConfirmDialog(ensureRoot(), {
                title: `${getTaskActionLabel(action)}结果确认`,
                description: options.batchIndex
                    ? `第 ${options.batchIndex}/${options.batchTotal} 批，楼层 ${formatTaskDisplayRange(options.start, options.end)}。确认后才会写入插件记忆。`
                    : (action === 'summaryOptimize'
                        ? `请对比旧内容和新内容。本次返回的全部总结将写入${result?.floorText ? `楼层 ${result.floorText}` : '所选总结对应楼层'}，确认后替换所选旧总结。`
                        : '非静默模式下，确认后才会写入插件记忆。'),
                result,
                compare: action === 'summaryOptimize',
            });
            if (!confirmation || confirmation.cancelled || confirmation.action === 'cancel') {
                taskRunnerStopRequested = true;
                taskRunnerAbortController?.abort?.();
                return { success: false, cancelled: true, error: '用户取消写入。' };
            }
            if (confirmation && typeof confirmation === 'object' && 'text' in confirmation) {
                result = YuzukiMemory.TaskRunner.rebuildTaskResultFromText(action, result, confirmation.text);
                if (!result?.success) return result;
            }
            state = getState();
            result = commitTaskResult(action, state, result);
        }
        if (!requiresConfirmation) {
            state = getState();
            result = commitTaskResult(action, state, result);
        }
        return result;
    }

    async function runTaskBatchWithRetry(action, options, retries = 1) {
        let lastResult = null;
        let lastError = null;
        for (let attempt = 0; attempt <= retries; attempt += 1) {
            if (taskRunnerStopRequested) return { success: false, cancelled: true, aborted: true, error: '任务已停止。' };
            taskRunnerAbortController = new AbortController();
            try {
                const result = await runSingleTaskBatch(action, {
                    ...options,
                    signal: taskRunnerAbortController.signal,
                });
                lastResult = result;
                if (result?.aborted || taskRunnerStopRequested) return { ...result, success: false, cancelled: true, aborted: true, error: '任务已停止。' };
                if (result?.retryRequested) {
                    attempt -= 1;
                    showTaskToast('正在重新请求当前批次。', 'info');
                    continue;
                }
                if (result?.success || result?.cancelled) return result;
                if (result?.retryable === false) return result;
                lastError = new Error(result?.error || '任务执行失败。');
            } catch (error) {
                if (taskRunnerAbortController.signal.aborted || taskRunnerStopRequested || error?.name === 'AbortError') {
                    return { success: false, cancelled: true, aborted: true, error: '任务已停止。' };
                }
                lastError = error;
            } finally {
                taskRunnerAbortController = null;
            }

            if (attempt < retries) {
                console.warn(`[yuzuki-Memory Task] 第 ${options.batchIndex || 1} 批失败，5 秒后重试。`, lastError);
                if (!await waitForTaskBuffer('连接不稳定，等待后重试', 5)) {
                    return { success: false, cancelled: true, aborted: true, error: '任务已停止。' };
                }
            }
        }
        return lastResult || { success: false, error: String(lastError?.message || lastError || '任务执行失败。') };
    }

    async function runTaskFromPanel(root, button, action) {
        if (!YuzukiMemory.TaskRunner) {
            window.alert('任务执行模块尚未加载。');
            return;
        }
        if (button?.dataset?.yzmTaskStop === 'true') {
            requestStopTaskRunner(root);
            return;
        }
        if (taskRunnerBusy) {
            window.alert('当前已有追溯/总结任务正在执行，请等待完成后再开始。');
            return;
        }
        const panel = button.closest('.yzm-trace-panel');
        const options = getTaskPanelOptions(panel);
        if ((action === 'trace' || action === 'traceOptimize') && getPluginSettings().enableFilling === false) {
            window.alert('填表功能已关闭。请先在「设置 - 填表模式」开启填表。');
            return;
        }
        if (options.end <= options.start && (action === 'trace' || action === 'summary')) {
            window.alert('请选择有效的楼层范围。');
            return;
        }
        if (action === 'summaryOptimize' && !options.summaryRecordIds.length) {
            window.alert('请至少勾选一条要优化的总结。');
            return;
        }
        if (action === 'trace' || action === 'summary') {
            const tagFilterWarning = YuzukiMemory.TaskRunner.validateTaskRangeTagFilter?.(options.start, options.end);
            if (tagFilterWarning?.toastOnly) {
                showTaskToast(tagFilterWarning.error || '标签过滤设置与实际正文不匹配。', 'warning');
                return;
            }
        }
        setTaskButtonRunning(button, true);
        taskRunnerBusy = true;
        window.yzmMemoryManualTaskRunning = true;
        YuzukiMemory.TaskRunner?.cancelPendingAutoTask?.();
        taskRunnerStopRequested = false;
        taskRunnerActiveAction = action;
        taskRunnerProgressLabel = '停止任务';
        try {
            const canBatch = action === 'trace' || action === 'summary';
            const batches = canBatch ? buildTaskBatches(options) : [{ start: options.start, end: options.end }];
            if (options.silent) {
                const firstBatch = batches[0] || { start: options.start, end: options.end };
                const lastBatch = batches[batches.length - 1] || firstBatch;
                const rangeText = (action === 'trace' || action === 'summary')
                    ? `楼层 ${formatTaskDisplayRange(firstBatch.start, lastBatch.end)}`
                    : '当前目标';
                const batchText = batches.length > 1 ? `，共 ${batches.length} 批` : '';
                showTaskToast(`${getTaskActionLabel(action)}已开始（${rangeText}${batchText}），正在请求 API。`, 'info');
            }
            const llmSnapshot = YuzukiMemory.TaskRunner?.createLlmRequestSnapshot?.(action) || null;
            const results = [];
            for (let index = 0; index < batches.length; index += 1) {
                if (taskRunnerStopRequested) break;
                const batch = batches[index];
                let result = null;
                while (!taskRunnerStopRequested) {
                    taskRunnerProgressLabel = batches.length > 1 ? `第 ${index + 1}/${batches.length} 批执行中` : '执行中';
                    syncVisibleTaskButtons(root);
                    result = await runTaskBatchWithRetry(action, {
                        ...options,
                        ...batch,
                        batchIndex: batches.length > 1 ? index + 1 : 0,
                        batchTotal: batches.length,
                        llmSnapshot,
                    }, action === 'trace' ? 1 : 0);
                    if (result?.success || result?.cancelled || result?.toastOnly || result?.retryable === false || batches.length <= 1) break;
                    refreshAfterTask(root);
                    const choice = await openBatchFailureDialog(root, {
                        batchIndex: index + 1,
                        batchTotal: batches.length,
                        start: batch.start,
                        end: batch.end,
                        error: result?.error,
                        rawStreamResponse: result?.rawStreamResponse,
                    });
                    if (choice === 'retry') {
                        if (!await waitForTaskBuffer('等待后重试当前批次', 5)) break;
                        continue;
                    }
                    if (choice === 'continue') {
                        showTaskToast(`第 ${index + 1}/${batches.length} 批失败，已按选择继续后续批次。`, 'warning');
                        result = { ...result, skipped: true };
                        break;
                    }
                    taskRunnerStopRequested = true;
                    break;
                }
                if (taskRunnerStopRequested) break;
                if (!result?.success) {
                    refreshAfterTask(root);
                    if (result?.toastOnly) {
                        taskRunnerStopRequested = true;
                        showTaskToast(result?.error || '标签过滤设置与实际正文不匹配。', 'warning');
                        return;
                    }
                    if (result?.cancelled) {
                        taskRunnerStopRequested = true;
                        showTaskToast(`第 ${index + 1} 批已取消，后续批次已停止。`, 'warning');
                        return;
                    }
                    if (result?.skipped) continue;
                    taskRunnerStopRequested = true;
                    window.alert(`第 ${index + 1} 批执行失败，后续批次已停止：\n${result?.error || '未知错误'}`);
                    return;
                }
                results.push(result);
                if (action === 'trace') updateManualPointerSetting('trace', result.range?.end ?? batch.end);
                if (action === 'summary') updateManualSummaryPointersFromBatchProgress(result, batch);
                markTaskStateUpdated(action, result);
                refreshAfterTask(root, { persist: false });
                if (action === 'summary' && getAutoSummarySettings().autoVectorizeAfterHistory === true) {
                    await syncSummaryToVectorBook({ vectorize: true });
                }
                taskRunnerProgressLabel = batches.length > 1 ? `第 ${index + 1}/${batches.length} 批已写入` : '已写入';
                syncVisibleTaskButtons(root);
                if (action === 'summary' && batches.length > 1) {
                    const rangeStart = result.range?.start ?? batch.start;
                    const rangeEnd = result.range?.end ?? batch.end;
                    showTaskToast(`手动总结第 ${index + 1}/${batches.length} 批完成（楼层 ${formatTaskDisplayRange(rangeStart, rangeEnd)}）：写入 ${result.count || 0} 条。`, 'success');
                }
                if (!await waitForTaskBuffer('等待数据完全写入', 6)) break;
                if (index < batches.length - 1 && !await waitForTaskBuffer('批次间冷却，避免触发限流', 5)) break;
            }

            if (taskRunnerStopRequested) {
                refreshAfterTask(root);
                window.alert(results.length ? `任务已停止，已完成 ${results.length} 批。` : '任务已停止。');
                return;
            }

            if (!results.length) {
                window.alert('任务结束，但没有任何批次成功写入。');
                return;
            }

            const result = mergeTaskResults(results, action);
            markTaskStateUpdated(action, result);
            refreshAfterTask(root, { persist: false });
            if (action === 'summary' && getAutoSummarySettings().autoSyncSummaryWorldbook === true) {
                const worldbookResult = await syncSummaryToWorldbook();
                if (!worldbookResult.success) showTaskToast(worldbookResult.error || '总结同步世界书失败。', 'warning');
            }
            if (action === 'summaryOptimize' && getAutoSummarySettings().autoSyncSummaryWorldbook === true) {
                const worldbookResult = await syncSummaryToWorldbook();
                if (!worldbookResult.success) showTaskToast(worldbookResult.error || '总结同步世界书失败。', 'warning');
            }
            if (action === 'summaryOptimize' && getAutoSummarySettings().autoVectorizeAfterHistory === true) {
                await syncSummaryToVectorBook({ vectorize: true, hideAfterSync: true });
            }
            await waitForTaskBuffer('最终缓冲，等待数据完全落盘', 2);
            showTaskToast(`${getTaskActionLabel(action)}完成：共 ${results.length} 批，写入 ${result.count || 0} 条。`, 'success');
        } catch (error) {
            console.error('[yuzuki-Memory] Task failed.', error);
            window.alert(`任务执行失败：${String(error?.message || error || '未知错误')}`);
        } finally {
            taskRunnerAbortController = null;
            taskRunnerBusy = false;
            window.yzmMemoryManualTaskRunning = false;
            setTaskButtonRunning(button, false);
            taskRunnerStopRequested = false;
            taskRunnerActiveAction = '';
            taskRunnerProgressLabel = '';
            refreshAfterTask(root);
            syncVisibleTaskButtons(root);
        }
    }

    function openTracePointerDialog(root) {
        const pointers = getManualPointerSettings();
        const totalFloors = getApproximateChatFloorCount();
        const lastFloorNumber = getLastChatFloorNumber(totalFloors);
        openPointerFloorDialog(root, {
            modalClassName: 'yzm-trace-pointer-modal',
            title: '修正追溯指针',
            ariaLabel: '修正追溯指针',
            value: clampPointerToFloorCount(pointers.trace, lastFloorNumber),
            max: lastFloorNumber,
            onApply(value) {
                updateManualPointerSetting('trace', value);
                renderTraceWorkspace(root);
            },
        });
    }

    function openSummaryPointerDialog(root) {
        const pointers = getManualPointerSettings();
        const totalFloors = getApproximateChatFloorCount();
        const lastFloorNumber = getLastChatFloorNumber(totalFloors);
        openPointerFloorDialog(root, {
            modalClassName: 'yzm-summary-pointer-modal',
            title: '修正小总结指针',
            ariaLabel: '修正小总结指针',
            value: clampPointerToFloorCount(pointers.summary, lastFloorNumber),
            max: lastFloorNumber,
            onApply(value) {
                updateManualPointerSetting('summary', value);
                renderSummaryToolWorkspace(root);
            },
        });
    }

    function openHistorySummaryPointerDialog(root) {
        const pointers = getManualPointerSettings();
        const totalFloors = getApproximateChatFloorCount();
        const lastFloorNumber = getLastChatFloorNumber(totalFloors);
        openPointerFloorDialog(root, {
            modalClassName: 'yzm-history-summary-pointer-modal',
            title: '修正大总结指针',
            ariaLabel: '修正大总结指针',
            value: clampPointerToFloorCount(pointers.historySummary, lastFloorNumber),
            max: lastFloorNumber,
            onApply(value) {
                updateManualPointerSetting('historySummary', value);
                renderSummaryToolWorkspace(root);
            },
        });
    }

    function openPointerFloorDialog(root, options) {
        const modalHost = getModalHost(root);
        removeModal(root, `.${options.modalClassName}`);

        const overlay = document.createElement('div');
        overlay.className = `yzm-structure-modal ${options.modalClassName}`;

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-trace-pointer-dialog';
        dialog.setAttribute('aria-label', options.ariaLabel);

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = options.title;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', `关闭${options.title}`);
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const input = document.createElement('input');
        input.className = 'yzm-structure-name-input yzm-trace-pointer-input';
        input.type = 'number';
        input.min = '0';
        if (Number.isFinite(Number(options.max))) input.max = String(Math.max(0, Math.round(Number(options.max) || 0)));
        input.step = '1';
        input.value = String(options.value);
        input.setAttribute('aria-label', `${options.title}楼层`);

        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions';
        const confirm = createButton('确定', 'yzm-add-table-confirm');
        actions.append(confirm);

        dialog.append(header, input, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => {
            if (overlay.contains(document.activeElement)) document.activeElement.blur?.();
            removePluginElement(overlay);
        };
        const applyValue = () => {
            const max = Number.isFinite(Number(options.max)) ? Math.max(0, Math.round(Number(options.max) || 0)) : Infinity;
            const value = Math.round(Number(input.value));
            if (!Number.isFinite(value) || value < 0 || value > max) {
                window.alert(`请输入 0 到 ${max} 之间的楼层。`);
                return;
            }
            options.onApply(value);
            closeModal();
        };
        close.onclick = closeModal;
        confirm.onclick = applyValue;
        input.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            applyValue();
        });
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        focusEditorControlOnDesktop(input, { select: true });
    }

    function renderPromptSchemeWorkspaceContent(page) {
        const content = document.createElement('div');
        content.className = 'yzm-scheme-content';
        content.appendChild(createPromptSchemePanel(getActivePromptSchemeSection()));
        page.replaceChildren(content);
    }

    function getActivePromptSchemeSection() {
        return PROMPT_SCHEME_SECTIONS.find((section) => section.id === activePromptSchemeSectionId) || PROMPT_SCHEME_SECTIONS[0];
    }

    function createPromptSchemePanel(section) {
        if (section.id === 'info') return createPromptSchemeInfoPanel(section);
        if (section.id === 'historian') return createHistorianPromptSchemePanel(section);
        if (section.id === 'characterStatus') return createCharacterStatusPromptPanel(section);
        if (section.id === 'storyDirector') return createStoryDirectorPromptPanel(section);
        if (section.id === 'timedPrompt') return createTimedPromptSchemePanel(section);

        const panel = document.createElement('section');
        panel.className = 'yzm-scheme-panel';

        const header = document.createElement('div');
        header.className = 'yzm-scheme-header';
        const title = document.createElement('div');
        title.className = 'yzm-scheme-title';
        title.append(createIconNode(section.icon, ''), document.createTextNode(section.label));
        const desc = document.createElement('div');
        desc.className = 'yzm-scheme-desc';
        desc.textContent = getPromptSchemeDescription(section.id);
        header.append(title, desc);

        const tracePromptField = getActiveFillMode() === 'batch' ? 'traceBatch' : 'traceRealtime';
        const fields = section.id === 'trace'
            ? [tracePromptField, 'traceOptimize']
            : ['summary', 'summaryOptimize'];
        panel.append(header, ...fields.map((fieldId) => createPromptSchemeEditorCard(fieldId)));
        return panel;
    }

    function createPromptSchemeEditorCard(fieldId) {
        const editorCard = document.createElement('section');
        editorCard.className = 'yzm-config-card yzm-scheme-editor-card';
        editorCard.dataset.yzmSchemeEditorCard = 'true';
        const cardHeader = document.createElement('div');
        cardHeader.className = 'yzm-scheme-card-header';
        const cardTitle = document.createElement('div');
        cardTitle.className = 'yzm-config-card-title yzm-scheme-card-title';
        cardTitle.append(createIconNode('fa-regular fa-pen-to-square', ''), document.createTextNode(getPromptSchemeFieldLabel(fieldId)));
        const expand = createSchemeExpandButton();
        const actions = document.createElement('div');
        actions.className = 'yzm-scheme-card-actions';
        const modeGroup = createPromptSchemeModeGroup(fieldId === 'traceRealtime' || fieldId === 'traceBatch' ? 'trace' : fieldId);
        if (modeGroup) actions.appendChild(modeGroup);
        actions.appendChild(expand);
        cardHeader.append(cardTitle, actions);
        const textarea = document.createElement('textarea');
        textarea.className = 'yzm-scheme-textarea';
        textarea.placeholder = getPromptSchemePlaceholder(fieldId);
        textarea.value = getPromptSchemeDraftValue(fieldId);
        textarea.spellcheck = false;
        textarea.dataset.yzmSchemeField = fieldId;
        textarea.dataset.yzmSchemeTitle = getPromptSchemeFieldLabel(fieldId);
        editorCard.append(cardHeader, textarea);
        return editorCard;
    }

    function createHistorianPromptSchemePanel(section) {
        const panel = document.createElement('section');
        panel.className = 'yzm-scheme-panel yzm-scheme-historian-panel';

        const header = document.createElement('div');
        header.className = 'yzm-scheme-header';
        const title = document.createElement('div');
        title.className = 'yzm-scheme-title';
        title.append(createIconNode(section.icon, ''), document.createTextNode(section.label));
        const desc = document.createElement('div');
        desc.className = 'yzm-scheme-desc';
        desc.textContent = getPromptSchemeDescription(section.id);
        header.append(title, desc);

        const prompts = getHistorianPrompts();
        const selectedId = getCurrentHistorianPromptId();
        const draft = getActiveHistorianPromptDraft();
        const options = [
            { label: prompts.length ? '不使用史官破限' : '暂无史官破限', value: '' },
            ...prompts.map((prompt) => ({ label: prompt.name, value: prompt.id })),
        ];
        const selectWrap = createApiSelect(selectedId, options, 'historianPrompt');
        const select = selectWrap.querySelector('.yzm-api-select');
        if (select) {
            select.dataset.yzmHistorianPromptSelect = 'true';
            select.setAttribute('aria-label', '当前全局史官破限');
        }

        const selectionHint = document.createElement('div');
        selectionHint.className = 'yzm-scheme-editor-hint';
        selectionHint.textContent = '破限列表和当前选择均为全局共享；切换聊天或记忆方案都不会改变这里的选择。';
        const selectionActions = createApiActions([
            ['新增', 'fa-solid fa-plus', 'yzm-api-button-primary', 'newHistorianPrompt'],
            ['保存', 'fa-regular fa-floppy-disk', '', 'saveHistorianPrompt'],
            ['删除', 'fa-regular fa-trash-can', 'yzm-api-button-danger', 'deleteHistorianPrompt'],
        ]);
        selectionActions.querySelectorAll('[data-yzm-api-action]').forEach((button) => {
            button.dataset.yzmHistorianPromptAction = button.dataset.yzmApiAction;
        });
        if (!draft || draft.builtin) {
            selectionActions.querySelector('[data-yzm-historian-prompt-action="saveHistorianPrompt"]')?.setAttribute('disabled', 'true');
            selectionActions.querySelector('[data-yzm-historian-prompt-action="deleteHistorianPrompt"]')?.setAttribute('disabled', 'true');
        }
        const selectionCard = createApiCard('当前全局选择', 'fa-solid fa-globe', [
            createApiField('史官破限', selectWrap),
            selectionHint,
            selectionActions,
        ]);

        panel.append(header, selectionCard);
        if (draft) {
            const editorCard = document.createElement('section');
            editorCard.className = 'yzm-config-card yzm-scheme-editor-card yzm-scheme-historian-card';
            editorCard.dataset.yzmSchemeEditorCard = 'true';
            const cardHeader = document.createElement('div');
            cardHeader.className = 'yzm-scheme-card-header';
            const cardTitle = document.createElement('div');
            cardTitle.className = 'yzm-config-card-title yzm-scheme-card-title';
            cardTitle.append(createIconNode('fa-regular fa-pen-to-square', ''), document.createTextNode('编辑史官破限（System Pre-Prompt）'));
            cardHeader.append(cardTitle, createSchemeExpandButton());

            const nameInputWrap = createApiInput('输入破限名称');
            const nameInput = nameInputWrap.querySelector('.yzm-api-input');
            if (nameInput) {
                nameInput.value = draft.name || '';
                nameInput.dataset.yzmHistorianPromptField = 'name';
                nameInput.readOnly = draft.builtin === true;
            }
            const textarea = document.createElement('textarea');
            textarea.className = 'yzm-scheme-textarea yzm-scheme-historian-textarea';
            textarea.placeholder = '填写史官破限提示词...';
            textarea.value = draft.prompt || '';
            textarea.spellcheck = false;
            textarea.readOnly = draft.builtin === true;
            textarea.dataset.yzmHistorianPromptField = 'prompt';
            textarea.dataset.yzmSchemeTitle = '编辑史官破限（System Pre-Prompt）';

            const counter = document.createElement('div');
            counter.className = 'yzm-scheme-counter';
            counter.dataset.yzmHistorianPromptCounter = 'true';
            counter.textContent = `字数统计：${textarea.value.length} / 50000`;
            editorCard.append(
                cardHeader,
                createApiField('破限名称', nameInputWrap),
                createApiField('破限内容', textarea),
                counter,
            );
            panel.appendChild(editorCard);
        }
        return panel;
    }

    function createStoryDirectorPromptPanel(section) {
        const panel = document.createElement('section');
        panel.className = 'yzm-scheme-panel yzm-story-director-prompt-panel';

        const header = document.createElement('div');
        header.className = 'yzm-scheme-header';
        const title = document.createElement('div');
        title.className = 'yzm-scheme-title';
        title.append(createIconNode(section.icon, ''), document.createTextNode(section.label));
        const desc = document.createElement('div');
        desc.className = 'yzm-scheme-desc';
        desc.textContent = getPromptSchemeDescription(section.id);
        header.append(title, desc);

        const prompts = getStoryDirectorPrompts();
        const selectedId = getCurrentStoryDirectorPromptId();
        const draft = getActiveStoryDirectorPromptDraft();
        const options = [
            { label: '不使用剧情导演 Agent', value: '' },
            ...prompts.map((prompt) => ({ label: prompt.name, value: prompt.id })),
        ];
        const selectWrap = createApiSelect(selectedId, options, 'storyDirectorPrompt');
        const select = selectWrap.querySelector('.yzm-api-select');
        if (select) {
            select.dataset.yzmStoryDirectorPromptSelect = 'true';
            select.setAttribute('aria-label', '当前全局剧情导演提示词');
        }

        const selectionHint = document.createElement('div');
        selectionHint.className = 'yzm-scheme-editor-hint';
        const runtimeState = getState().storyDirector || {};
        const statusText = runtimeState.status === 'ready'
            ? '导演卡已就绪'
            : (runtimeState.status === 'running' ? '导演正在后台运行' : '等待下一次助手正文');
        selectionHint.textContent = `提示词与当前选择全局共享，不跟随记忆方案。${statusText}。`;
        const selectionActions = createApiActions([
            ['新增', 'fa-solid fa-plus', 'yzm-api-button-primary', 'newStoryDirectorPrompt'],
            ['保存', 'fa-regular fa-floppy-disk', '', 'saveStoryDirectorPrompt'],
            ['删除', 'fa-regular fa-trash-can', 'yzm-api-button-danger', 'deleteStoryDirectorPrompt'],
        ]);
        selectionActions.querySelectorAll('[data-yzm-api-action]').forEach((button) => {
            button.dataset.yzmStoryDirectorPromptAction = button.dataset.yzmApiAction;
        });
        if (!draft || draft.builtin) {
            selectionActions.querySelector('[data-yzm-story-director-prompt-action="saveStoryDirectorPrompt"]')?.setAttribute('disabled', 'true');
            selectionActions.querySelector('[data-yzm-story-director-prompt-action="deleteStoryDirectorPrompt"]')?.setAttribute('disabled', 'true');
        }
        panel.append(
            header,
            createApiCard('当前全局选择', 'fa-solid fa-globe', [
                createApiField('剧情导演提示词', selectWrap),
                selectionHint,
                selectionActions,
            ]),
        );

        if (draft) {
            const editorCard = document.createElement('section');
            editorCard.className = 'yzm-config-card yzm-scheme-editor-card yzm-story-director-editor-card';
            editorCard.dataset.yzmSchemeEditorCard = 'true';
            const cardHeader = document.createElement('div');
            cardHeader.className = 'yzm-scheme-card-header';
            const cardTitle = document.createElement('div');
            cardTitle.className = 'yzm-config-card-title yzm-scheme-card-title';
            cardTitle.append(createIconNode('fa-regular fa-pen-to-square', ''), document.createTextNode('编辑剧情导演 System Prompt'));
            cardHeader.append(cardTitle, createSchemeExpandButton());

            const nameInputWrap = createApiInput('输入提示词名称');
            const nameInput = nameInputWrap.querySelector('.yzm-api-input');
            if (nameInput) {
                nameInput.value = draft.name || '';
                nameInput.dataset.yzmStoryDirectorPromptField = 'name';
                nameInput.readOnly = draft.builtin === true;
            }
            const textarea = document.createElement('textarea');
            textarea.className = 'yzm-scheme-textarea yzm-story-director-textarea';
            textarea.placeholder = '填写剧情导演 Agent 提示词...';
            textarea.value = draft.prompt || '';
            textarea.spellcheck = false;
            textarea.readOnly = draft.builtin === true;
            textarea.dataset.yzmStoryDirectorPromptField = 'prompt';
            textarea.dataset.yzmSchemeTitle = '编辑剧情导演 System Prompt';

            const counter = document.createElement('div');
            counter.className = 'yzm-scheme-counter';
            counter.dataset.yzmStoryDirectorPromptCounter = 'true';
            counter.textContent = `字数统计：${textarea.value.length} / 50000`;
            editorCard.append(
                cardHeader,
                createApiField('提示词名称', nameInputWrap),
                createApiField('提示词内容', textarea),
                counter,
            );
            panel.appendChild(editorCard);
        }
        return panel;
    }

    function createCharacterStatusPromptPanel(section) {
        const panel = document.createElement('section');
        panel.className = 'yzm-scheme-panel yzm-character-status-prompt-panel';

        const header = document.createElement('div');
        header.className = 'yzm-scheme-header';
        const title = document.createElement('div');
        title.className = 'yzm-scheme-title';
        title.append(createIconNode(section.icon, ''), document.createTextNode(section.label));
        const desc = document.createElement('div');
        desc.className = 'yzm-scheme-desc';
        desc.textContent = getPromptSchemeDescription(section.id);
        header.append(title, desc);

        const prompts = getCharacterStatusPrompts();
        const selectedId = getCurrentCharacterStatusPromptId();
        const draft = getActiveCharacterStatusPromptDraft();
        const options = selectedId
            ? prompts.map((prompt) => ({ label: prompt.name, value: prompt.id }))
            : [{ label: '不使用角色状态提示词', value: '' }];
        const selectWrap = createApiSelect(selectedId, options, 'characterStatusPrompt');
        const select = selectWrap.querySelector('.yzm-api-select');
        if (select) {
            select.dataset.yzmCharacterStatusPromptSelect = 'true';
            select.disabled = !selectedId;
            select.setAttribute('aria-label', '当前会话角色状态提示词');
        }

        const selectionHint = document.createElement('div');
        selectionHint.className = 'yzm-scheme-editor-hint';
        selectionHint.textContent = selectedId
            ? '提示词列表全局共享。当前聊天会记住你的选择，关闭角色状态表后暂停使用。'
            : '角色状态表已关闭。开启后会恢复本聊天上次的选择，若无可用选择则使用默认提示词。';
        const selectionActions = createApiActions([
            ['新增', 'fa-solid fa-plus', 'yzm-api-button-primary', 'newCharacterStatusPrompt'],
            ['保存', 'fa-regular fa-floppy-disk', '', 'saveCharacterStatusPrompt'],
            ['删除', 'fa-regular fa-trash-can', 'yzm-api-button-danger', 'deleteCharacterStatusPrompt'],
        ]);
        selectionActions.querySelectorAll('[data-yzm-api-action]').forEach((button) => {
            button.dataset.yzmCharacterStatusPromptAction = button.dataset.yzmApiAction;
            if (!selectedId) button.disabled = true;
        });
        if (!draft || draft.builtin) {
            selectionActions.querySelector('[data-yzm-character-status-prompt-action="saveCharacterStatusPrompt"]')?.setAttribute('disabled', 'true');
            selectionActions.querySelector('[data-yzm-character-status-prompt-action="deleteCharacterStatusPrompt"]')?.setAttribute('disabled', 'true');
        }
        const selectionCard = createApiCard('当前会话', 'fa-solid fa-comments', [
            createApiField('角色状态提示词', selectWrap),
            selectionHint,
            selectionActions,
        ]);

        panel.append(header, selectionCard);
        if (draft) {
            const editorCard = document.createElement('section');
            editorCard.className = 'yzm-config-card yzm-scheme-editor-card yzm-character-status-prompt-editor-card';
            editorCard.dataset.yzmSchemeEditorCard = 'true';
            const cardHeader = document.createElement('div');
            cardHeader.className = 'yzm-scheme-card-header';
            const cardTitle = document.createElement('div');
            cardTitle.className = 'yzm-config-card-title yzm-scheme-card-title';
            cardTitle.append(createIconNode('fa-regular fa-pen-to-square', ''), document.createTextNode('编辑角色状态提示词'));
            const expand = createSchemeExpandButton();
            cardHeader.append(cardTitle, expand);

            const nameInputWrap = createApiInput('输入提示词名称');
            const nameInput = nameInputWrap.querySelector('.yzm-api-input');
            if (nameInput) {
                nameInput.value = draft.name || '';
                nameInput.dataset.yzmCharacterStatusPromptField = 'name';
                nameInput.readOnly = draft.builtin === true;
            }
            const textarea = document.createElement('textarea');
            textarea.className = 'yzm-scheme-textarea yzm-character-status-prompt-textarea';
            textarea.placeholder = '填写角色状态提示词...';
            textarea.value = draft.prompt || '';
            textarea.spellcheck = false;
            textarea.readOnly = draft.builtin === true;
            textarea.dataset.yzmCharacterStatusPromptField = 'prompt';
            textarea.dataset.yzmSchemeTitle = '编辑角色状态提示词';
            editorCard.append(
                cardHeader,
                createApiField('提示词名称', nameInputWrap),
                createApiField('提示词内容', textarea),
            );
            panel.appendChild(editorCard);

            const growthEditorCard = document.createElement('section');
            growthEditorCard.className = 'yzm-config-card yzm-scheme-editor-card yzm-character-growth-prompt-editor-card';
            growthEditorCard.dataset.yzmSchemeEditorCard = 'true';
            const growthCardHeader = document.createElement('div');
            growthCardHeader.className = 'yzm-scheme-card-header';
            const growthCardTitle = document.createElement('div');
            growthCardTitle.className = 'yzm-config-card-title yzm-scheme-card-title';
            growthCardTitle.append(createIconNode('fa-solid fa-robot', ''), document.createTextNode('属性成长任务提示词'));
            growthCardHeader.append(growthCardTitle, createSchemeExpandButton());

            const growthTextarea = document.createElement('textarea');
            growthTextarea.className = 'yzm-scheme-textarea yzm-character-growth-prompt-textarea';
            growthTextarea.placeholder = '填写属性成长任务提示词...';
            growthTextarea.value = draft.growthPrompt || '';
            growthTextarea.spellcheck = false;
            growthTextarea.readOnly = draft.builtin === true;
            growthTextarea.dataset.yzmCharacterStatusPromptField = 'growthPrompt';
            growthTextarea.dataset.yzmSchemeTitle = '编辑属性成长任务提示词';
            growthEditorCard.append(
                growthCardHeader,
                createApiField('提示词内容', growthTextarea),
            );
            panel.appendChild(growthEditorCard);
        }
        return panel;
    }

    function createSchemeExpandButton() {
        const button = createIconButton('展开编辑', 'fa-solid fa-up-right-and-down-left-from-center', 'yzm-api-button yzm-scheme-expand-button');
        button.dataset.yzmSchemeExpand = 'true';
        return button;
    }

    function createPromptSchemeModeGroup(sectionId) {
        const options = PROMPT_SCHEME_MODE_OPTIONS[sectionId];
        if (!options) return null;
        const activeMode = sectionId === 'trace'
            ? getActiveFillMode()
            : (getActivePromptSchemeDraft().modes?.[sectionId] || options[0]?.id || '');
        const group = document.createElement('div');
        group.className = 'yzm-scheme-mode-group';
        group.dataset.yzmSchemeModeGroup = sectionId;
        options.forEach((option) => {
            const button = createButton(option.label, option.id === activeMode
                ? 'yzm-scheme-mode-button yzm-scheme-mode-button-active'
                : 'yzm-scheme-mode-button');
            button.dataset.yzmSchemeMode = option.id;
            button.dataset.yzmSchemeModeSection = sectionId;
            group.appendChild(button);
        });
        return group;
    }

    function createPromptSchemeInfoPanel(section) {
        const panel = document.createElement('section');
        panel.className = 'yzm-scheme-panel yzm-scheme-info-panel';

        const header = document.createElement('div');
        header.className = 'yzm-scheme-header';
        const title = document.createElement('div');
        title.className = 'yzm-scheme-title';
        title.append(createIconNode(section.icon, ''), document.createTextNode('记忆方案'));
        const desc = document.createElement('div');
        desc.className = 'yzm-scheme-desc';
        desc.textContent = '管理当前方案与导入导出设置，提示词内容在左侧其它项目中分别配置。';
        header.append(title, desc);

        const currentCard = createPromptSchemeCurrentCard();

        const autoCard = createApiCard('自动加载设置', 'fa-solid fa-wand-magic-sparkles', [
            createPromptSchemeAutoLoadRow(),
        ]);

        const transferActions = document.createElement('div');
        transferActions.className = 'yzm-api-actions';
        [
            ['import', '导入', 'fa-solid fa-upload'],
            ['export-current', '导出当前', 'fa-solid fa-download'],
            ['export-all', '导出全部', 'fa-solid fa-box-archive'],
        ].forEach(([action, label, iconClassName]) => {
            const button = createIconButton(label, iconClassName, 'yzm-api-button');
            button.dataset.yzmSchemeIoAction = action;
            transferActions.appendChild(button);
        });
        const importCard = createApiCard('导入与导出', 'fa-solid fa-download', [transferActions]);

        panel.append(header, currentCard, autoCard, importCard);
        return panel;
    }

    function createTimedPromptSchemePanel(section) {
        const panel = document.createElement('section');
        panel.className = 'yzm-scheme-panel yzm-timed-prompt-panel';
        const config = normalizeTimedPromptInjection(getTimedPromptInjectionDraft());

        const header = document.createElement('div');
        header.className = 'yzm-scheme-header';
        const title = document.createElement('div');
        title.className = 'yzm-scheme-title';
        title.append(createIconNode(section.icon, ''), document.createTextNode('定时注入提示词'));
        const desc = document.createElement('div');
        desc.className = 'yzm-scheme-desc';
        desc.textContent = getPromptSchemeDescription(section.id);
        header.append(title, desc);

        const switchButton = createConfigSwitch(config.enabled);
        switchButton.dataset.yzmTimedPromptToggle = 'global';
        const settingRow = document.createElement('div');
        settingRow.className = 'yzm-timed-prompt-setting-row';
        const settingText = document.createElement('div');
        settingText.className = 'yzm-timed-prompt-setting-text';
        const settingTitle = document.createElement('strong');
        settingTitle.textContent = '启用定时注入';
        const settingDesc = document.createElement('span');
        settingDesc.textContent = '开启后，达到设定楼层间隔时，会在用户本次真实消息后方临时插入对应提示词。';
        settingText.append(settingTitle, settingDesc);
        settingRow.append(settingText, switchButton);

        const addButton = createIconButton('新增提示词', 'fa-solid fa-plus', 'yzm-api-button yzm-api-button-primary');
        addButton.dataset.yzmTimedPromptAdd = 'true';
        const configCard = createApiCard('功能设置', 'fa-solid fa-gear', [
            settingRow,
            createApiActions([]),
        ]);
        configCard.querySelector('.yzm-api-actions')?.appendChild(addButton);

        const listCard = document.createElement('section');
        listCard.className = 'yzm-config-card yzm-api-card yzm-timed-prompt-list-card';
        const listHeader = document.createElement('div');
        listHeader.className = 'yzm-config-card-title yzm-api-card-title yzm-timed-prompt-list-header';
        const listTitle = document.createElement('span');
        listTitle.append(createIconNode('fa-solid fa-list', ''), document.createTextNode('提示词列表'));
        const listCount = document.createElement('small');
        listCount.textContent = `共 ${config.rules.length} 条提示词`;
        listHeader.append(listTitle, listCount);

        const list = document.createElement('div');
        list.className = 'yzm-timed-prompt-list';
        if (config.rules.length) {
            list.append(...config.rules.map((rule, index) => createTimedPromptRuleRow(rule, index)));
        } else {
            const empty = document.createElement('div');
            empty.className = 'yzm-timed-prompt-empty';
            empty.textContent = '暂无定时注入提示词。';
            list.appendChild(empty);
        }
        listCard.append(listHeader, list);

        const footer = createApiActions([
            ['保存设置', 'fa-regular fa-floppy-disk', 'yzm-api-button-primary', 'saveTimedPrompt'],
        ]);
        footer.querySelector('[data-yzm-api-action="saveTimedPrompt"]')?.setAttribute('data-yzm-timed-prompt-save', 'true');

        panel.append(header, configCard, listCard, footer);
        return panel;
    }

    function createTimedPromptRuleRow(rule, index) {
        const row = document.createElement('section');
        row.className = 'yzm-timed-prompt-rule';
        row.dataset.yzmTimedPromptRuleId = rule.id;

        const main = document.createElement('div');
        main.className = 'yzm-timed-prompt-rule-main';
        const top = document.createElement('div');
        top.className = 'yzm-timed-prompt-rule-top';
        const toggleWrap = document.createElement('label');
        toggleWrap.className = 'yzm-timed-prompt-toggle-wrap';
        const toggle = createConfigSwitch(rule.enabled);
        toggle.dataset.yzmTimedPromptToggle = 'rule';
        toggle.dataset.yzmTimedPromptRuleId = rule.id;
        toggle.setAttribute('aria-label', `${rule.name || '提示词'}启用状态`);
        toggleWrap.append(toggle);
        const title = document.createElement('div');
        title.className = 'yzm-timed-prompt-rule-title';
        const titleText = document.createElement('span');
        titleText.textContent = rule.name || `提示词 ${String(index + 1).padStart(2, '0')}`;
        title.append(titleText);
        top.append(toggleWrap, title);
        const meta = document.createElement('div');
        meta.className = 'yzm-timed-prompt-rule-meta';
        meta.textContent = `每隔 ${rule.interval || 8} 楼触发`;
        const preview = document.createElement('div');
        preview.className = 'yzm-timed-prompt-rule-preview';
        const content = String(rule.content || '').replace(/\s+/g, ' ').trim();
        preview.textContent = content ? content.slice(0, 86) : '未填写注入内容';
        main.append(top, meta, preview);

        const actions = document.createElement('div');
        actions.className = 'yzm-timed-prompt-rule-actions';
        const editButton = createIconButton('编辑', 'fa-regular fa-pen-to-square', 'yzm-api-button yzm-timed-prompt-edit');
        editButton.dataset.yzmTimedPromptEdit = rule.id;
        const deleteButton = createIconButton('删除', 'fa-regular fa-trash-can', 'yzm-api-button yzm-api-button-danger yzm-timed-prompt-delete');
        deleteButton.dataset.yzmTimedPromptDelete = rule.id;
        actions.append(editButton, deleteButton);

        row.append(main, actions);
        return row;
    }

    function createTimedPromptInput(value, field, ruleId = '', type = 'text') {
        const input = document.createElement('input');
        input.className = 'yzm-api-input yzm-timed-prompt-input';
        input.type = type;
        input.value = String(value || '');
        input.dataset.yzmTimedPromptField = field;
        if (ruleId) input.dataset.yzmTimedPromptRuleId = ruleId;
        if (type === 'number') input.inputMode = 'numeric';
        return input;
    }

    function createTimedPromptUnitInput(input, unit) {
        const wrap = document.createElement('div');
        wrap.className = 'yzm-timed-prompt-unit-input';
        const suffix = document.createElement('span');
        suffix.textContent = unit;
        wrap.append(input, suffix);
        return wrap;
    }

    function openTimedPromptRuleDialog(root, ruleId = '') {
        const config = normalizeTimedPromptInjection(getTimedPromptInjectionDraft());
        const target = String(ruleId || '');
        const sourceRule = config.rules.find((rule) => rule.id === target) || null;
        const isEdit = !!sourceRule;
        const draftRule = normalizeTimedPromptRule(sourceRule || {
            id: createTimedPromptRuleId(),
            name: `提示词 ${String(config.rules.length + 1).padStart(2, '0')}`,
            interval: 8,
            content: '',
            enabled: true,
        }, config.rules.length);

        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-timed-prompt-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-timed-prompt-modal';
        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-timed-prompt-dialog';
        dialog.setAttribute('aria-label', isEdit ? '编辑定时注入提示词' : '新增定时注入提示词');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = isEdit ? '编辑提示词' : '新增提示词';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const nameInput = createTimedPromptInput(draftRule.name, 'name', '', 'text');
        nameInput.placeholder = '例如：剧情推进提醒';
        const intervalInput = createTimedPromptInput(String(draftRule.interval), 'interval', '', 'number');
        intervalInput.min = '1';
        intervalInput.max = '9999';
        intervalInput.step = '1';
        const contentTextarea = document.createElement('textarea');
        contentTextarea.className = 'yzm-timed-prompt-textarea yzm-timed-prompt-modal-textarea';
        contentTextarea.placeholder = '填写达到楼层间隔后要临时注入到用户消息末尾的提示词...';
        contentTextarea.value = draftRule.content;
        contentTextarea.spellcheck = false;

        const form = document.createElement('div');
        form.className = 'yzm-timed-prompt-form';
        form.append(
            createApiField('名称', nameInput),
            createApiField('每隔多少楼触发', createTimedPromptUnitInput(intervalInput, '楼')),
            createApiField('注入内容', contentTextarea, 'yzm-timed-prompt-content-field'),
        );

        const footer = document.createElement('div');
        footer.className = 'yzm-scheme-modal-footer';
        const hint = document.createElement('span');
        hint.className = 'yzm-scheme-modal-counter';
        hint.textContent = '与当前记忆方案独立保存。';
        const cancelButton = createIconButton('取消', 'fa-solid fa-xmark', 'yzm-api-button');
        const saveButton = createIconButton('保存', 'fa-regular fa-floppy-disk', 'yzm-api-button yzm-api-button-primary');
        footer.append(hint, cancelButton, saveButton);

        dialog.append(header, form, footer);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);
        window.setTimeout(() => focusEditorControlOnDesktop(nameInput), 0);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        cancelButton.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        saveButton.addEventListener('click', () => {
            const nextRule = normalizeTimedPromptRule({
                ...draftRule,
                name: nameInput.value,
                interval: intervalInput.value,
                content: contentTextarea.value,
                enabled: draftRule.enabled,
            }, config.rules.length);
            if (!String(nextRule.name || '').trim()) {
                window.alert('请填写提示词名称。');
                return;
            }
            if (!String(nextRule.content || '').trim()) {
                window.alert('请填写注入内容。');
                return;
            }
            upsertTimedPromptRule(nextRule);
            closeModal();
            renderPromptSchemeWorkspace(root);
        });
    }

    function createPromptSchemeCurrentCard() {
        const card = document.createElement('section');
        card.className = 'yzm-config-card yzm-api-card yzm-scheme-current-card';
        const draft = getActivePromptSchemeDraft();

        const header = document.createElement('div');
        header.className = 'yzm-config-card-title yzm-api-card-title yzm-scheme-current-header';
        const title = document.createElement('span');
        title.append(createIconNode('fa-regular fa-folder-open', ''), document.createTextNode('当前方案'));
        header.appendChild(title);
        if (activePromptSchemeSectionId === 'info') {
            const menuWrap = document.createElement('div');
            menuWrap.className = 'yzm-scheme-current-menu';
            const menuButton = createIconButton('方案操作', 'fa-solid fa-ellipsis-vertical', 'yzm-api-button yzm-scheme-current-menu-button');
            menuButton.dataset.yzmSchemeMenu = 'true';
            menuButton.setAttribute('aria-expanded', 'false');
            const menu = document.createElement('div');
            menu.className = 'yzm-scheme-current-menu-list';
            menu.hidden = true;
            [
                ['new', '新建', 'fa-solid fa-plus'],
                ['rename', '重命名', 'fa-solid fa-pen'],
                ['delete', '删除', 'fa-regular fa-trash-can', 'yzm-scheme-menu-danger'],
            ].forEach(([action, label, iconClassName, extraClassName = '']) => {
                const item = createIconButton(label, iconClassName, `yzm-scheme-current-menu-item ${extraClassName}`.trim());
                item.dataset.yzmSchemeAction = action;
                menu.appendChild(item);
            });
            menuWrap.append(menuButton, menu);
            header.appendChild(menuWrap);
        }

        const schemeOptions = getPromptSchemes().map((scheme) => ({ label: scheme.name, value: scheme.id }));
        if (draft.id && !schemeOptions.some((option) => option.value === draft.id)) {
            schemeOptions.push({ label: `${draft.name || '未保存方案'}（未保存）`, value: draft.id });
        } else if (!schemeOptions.length && draft.name) {
            schemeOptions.push({ label: draft.name, value: draft.id });
        }
        const select = createApiSelect(draft.id || '', schemeOptions.length ? schemeOptions : [{ label: draft.name || '未保存方案', value: draft.id || '' }], 'schemeName');
        select.querySelector('.yzm-api-select')?.setAttribute('data-yzm-scheme-select', 'true');
        card.append(header, createApiGrid([
            createApiField('方案名称', select),
        ]));
        if (draft.builtin) {
            card.appendChild(createApiInlineWarning('内置默认方案会跟随插件更新，编辑或重命名会自动另存为你的自定义方案。'));
        }
        if (activePromptSchemeSectionId === 'info') {
            card.appendChild(createApiActions([
                [draft.builtin ? '另存为我的方案' : '保存整套方案', 'fa-regular fa-floppy-disk', 'yzm-api-button-primary', 'saveScheme'],
            ]));
            card.querySelector('[data-yzm-api-action="saveScheme"]')?.setAttribute('data-yzm-scheme-action', 'save');
        }
        return card;
    }

    function createPromptSchemeAutoLoadRow() {
        const row = document.createElement('div');
        row.className = 'yzm-scheme-autoload-row';
        const text = document.createElement('div');
        text.className = 'yzm-scheme-autoload-text';
        const title = document.createElement('strong');
        title.textContent = '角色专用自动加载';
        const desc = document.createElement('span');
        desc.textContent = `开启后，${getCurrentCharacterPromptLabel()} 会自动使用当前方案；关闭后恢复普通当前方案。`;
        text.append(title, desc);
        const toggle = createConfigSwitch(isCharacterPromptSchemeAutoloadEnabled());
        toggle.dataset.yzmSchemeAutoloadToggle = 'true';
        row.append(text, toggle);
        return row;
    }

    function togglePromptSchemeAutoLoad(root, isOn) {
        const currentScheme = getActivePromptSchemeDraft();
        if (isOn) {
            const schemeId = currentScheme.id || getFallbackPromptSchemeId();
            if (!schemeId || !bindPromptSchemeToCurrentCharacter(schemeId)) {
                window.alert('当前未识别到可绑定的角色卡。');
                return;
            }
            getState().promptPresetId = schemeId;
        } else {
            unbindPromptSchemeFromCurrentCharacter();
            const fallbackId = getUnboundPromptSchemeId();
            getState().promptPresetId = fallbackId;
        }
        syncPromptSchemeTableVisibility(getState().promptPresetId);
        activePromptSchemeDraft = null;
        saveState();
        renderPromptSchemeWorkspace(root);
        renderPrimaryList(root);
    }

    function startNewPromptScheme(root) {
        const name = window.prompt('请输入新方案名称：', '');
        const normalizedName = String(name || '').trim();
        if (!normalizedName) return;
        setActivePromptSchemeDraft({
            ...createEmptyPromptScheme(normalizedName),
            id: createPromptSchemeId(),
        });
        activePromptSchemeSectionId = 'info';
        renderPromptSchemeWorkspace(root);
        refreshPromptSchemeNav(root);
    }

    function renameActivePromptScheme(root) {
        const draft = getActivePromptSchemeDraft();
        const name = window.prompt('请输入方案名称：', draft.name || '');
        const normalizedName = String(name || '').trim();
        if (!normalizedName) return;
        if (draft.builtin) {
            forkBuiltinPromptSchemeDraft(normalizedName);
        } else {
            draft.name = normalizedName;
        }
        renderPromptSchemeWorkspace(root);
    }

    function saveActivePromptScheme(root) {
        let draft = getActivePromptSchemeDraft();
        const name = String(draft.name || '').trim() || String(window.prompt('请输入方案名称：', '') || '').trim();
        if (!name) return;
        if (draft.builtin) {
            draft = forkBuiltinPromptSchemeDraft(`${name}（自定义）`);
        } else {
            draft.name = name;
            draft.id = draft.id || createPromptSchemeId();
        }
        draft.tableVisibility = captureCurrentTableVisibility();
        const schemes = getPromptSchemes();
        const index = schemes.findIndex((scheme) => scheme.id === draft.id);
        if (index >= 0) {
            schemes[index] = draft;
        } else {
            schemes.push(draft);
        }
        setActivePromptSchemeDraft(savePromptSchemes(schemes).find((scheme) => scheme.id === draft.id) || draft);
        getState().promptPresetId = draft.id;
        syncPromptSchemeTableVisibility(draft);
        if (isCharacterPromptSchemeAutoloadEnabled()) bindPromptSchemeToCurrentCharacter(draft.id);
        else saveGlobalPromptSchemeId(draft.id);
        saveState();
        renderPromptSchemeWorkspace(root);
        renderPrimaryList(root);
        showPromptSchemeSaveFeedback(root);
    }

    function mergeImportedPromptSchemes(rawSchemes) {
        const io = YuzukiMemory.PromptSchemeIO;
        if (!io?.mergeSchemes) {
            throw new Error('记忆方案合并模块尚未加载。');
        }
        const result = io.mergeSchemes(getPromptSchemes(), rawSchemes, {
            normalizeScheme: normalizePromptScheme,
            createId: createPromptSchemeId,
        });
        result.historianMigration = migrateLegacyHistorianPromptsFromSchemes(result.schemes);
        savePromptSchemes(result.schemes);
        return result;
    }

    function exportPromptSchemes(scope) {
        const io = YuzukiMemory.PromptSchemeIO;
        if (!io) {
            window.alert('记忆方案导入导出模块尚未加载。');
            return;
        }
        try {
            if (scope === 'all') {
                const payload = io.downloadAll(getPromptSchemes());
                showTaskToast(`已导出 ${payload.schemes.length} 套记忆方案。`, 'success');
                return;
            }
            io.downloadCurrent(getActivePromptSchemeDraft());
            showTaskToast('当前记忆方案已导出。', 'success');
        } catch (error) {
            window.alert(`导出失败：${error?.message || error}`);
        }
    }

    function choosePromptSchemeImportFile(root) {
        const io = YuzukiMemory.PromptSchemeIO;
        if (!io?.parseFile) {
            window.alert('记忆方案导入导出模块尚未加载。');
            return;
        }
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.hidden = true;
        root.appendChild(input);
        input.addEventListener('change', async () => {
            const file = input.files?.[0];
            if (!file) {
                input.remove();
                return;
            }
            try {
                const imported = await io.parseFile(file);
                const result = mergeImportedPromptSchemes(imported.schemes);
                const schemes = getPromptSchemes();
                if (imported.kind === 'single' && result.selectedId) {
                    const selected = schemes.find((scheme) => scheme.id === result.selectedId);
                    if (selected) {
                        setActivePromptSchemeDraft(selected);
                        getState().promptPresetId = selected.id;
                        syncPromptSchemeTableVisibility(selected);
                        if (isCharacterPromptSchemeAutoloadEnabled()) bindPromptSchemeToCurrentCharacter(selected.id);
                        else saveGlobalPromptSchemeId(selected.id);
                        saveState();
                    }
                } else {
                    activePromptSchemeDraft = null;
                }
                renderPromptSchemeWorkspace(root);
                refreshPromptSchemeNav(root);
                renderPrimaryList(root);
                const summary = [
                    result.added ? `新增 ${result.added} 套` : '',
                    result.updated ? `更新 ${result.updated} 套` : '',
                    result.skippedBuiltin ? `跳过 ${result.skippedBuiltin} 套未修改的内置方案` : '',
                    result.historianMigration?.migratedCount ? `迁移 ${result.historianMigration.migratedCount} 套独立破限` : '',
                ].filter(Boolean).join('，') || '没有需要变更的方案';
                showTaskToast(`导入完成：${summary}。`, 'success');
            } catch (error) {
                window.alert(`导入失败：${error?.message || error}`);
            } finally {
                input.remove();
            }
        }, { once: true });
        input.click();
    }

    function showPromptSchemeSaveFeedback(root) {
        showTaskToast('记忆方案已保存。', 'success');
        const button = root.querySelector('.yzm-scheme-view [data-yzm-scheme-action="save"]');
        if (!button) return;
        const icon = button.querySelector('i');
        const label = button.querySelector('span');
        const originalIcon = icon?.className || '';
        const originalText = label?.textContent || button.textContent || '';
        button.classList.add('yzm-api-button-saved');
        if (icon) icon.className = 'fa-solid fa-check';
        if (label) label.textContent = '已保存';
        button.disabled = true;
        window.setTimeout(() => {
            if (!button.isConnected) return;
            button.classList.remove('yzm-api-button-saved');
            if (icon) icon.className = originalIcon;
            if (label) label.textContent = originalText;
            button.disabled = false;
        }, 1200);
    }

    function showTimedPromptSaveFeedback(root) {
        showTaskToast('定时注入提示词已保存。', 'success');
        const button = root.querySelector('.yzm-scheme-view [data-yzm-timed-prompt-save]');
        if (!button) return;
        const icon = button.querySelector('i');
        const label = button.querySelector('span');
        const originalIcon = icon?.className || '';
        const originalText = label?.textContent || button.textContent || '';
        button.classList.add('yzm-api-button-saved');
        if (icon) icon.className = 'fa-solid fa-check';
        if (label) label.textContent = '已保存';
        button.disabled = true;
        window.setTimeout(() => {
            if (!button.isConnected) return;
            button.classList.remove('yzm-api-button-saved');
            if (icon) icon.className = originalIcon;
            if (label) label.textContent = originalText;
            button.disabled = false;
        }, 1200);
    }

    function applyHistorianPromptSelection(root, promptId) {
        const selectedId = String(promptId || '').trim();
        const prompt = getHistorianPrompts().find((entry) => entry.id === selectedId);
        saveGlobalHistorianPromptId(prompt ? prompt.id : '');
        activeHistorianPromptDraft = prompt ? { ...prompt, legacySchemeIds: [...(prompt.legacySchemeIds || [])] } : null;
        renderPromptSchemeWorkspace(root);
    }

    function startNewHistorianPrompt(root) {
        const name = String(window.prompt('请输入史官破限名称：', '') || '').trim();
        if (!name) return;
        const prompt = {
            id: createHistorianPromptId(),
            name,
            prompt: '',
            legacySchemeIds: [],
        };
        const prompts = saveHistorianPrompts([...getHistorianPrompts(), prompt]);
        const saved = prompts.find((entry) => entry.id === prompt.id) || prompt;
        saveGlobalHistorianPromptId(saved.id);
        activeHistorianPromptDraft = { ...saved, legacySchemeIds: [...(saved.legacySchemeIds || [])] };
        renderPromptSchemeWorkspace(root);
    }

    function saveActiveHistorianPrompt(root) {
        const draft = getActiveHistorianPromptDraft();
        if (!draft) {
            window.alert('请先新增或选择一套史官破限。');
            return;
        }
        if (draft.builtin) {
            window.alert('内置默认史官破限不能修改。');
            return;
        }
        const name = String(draft.name || '').trim();
        if (!name) {
            window.alert('请填写史官破限名称。');
            return;
        }
        const prompts = getHistorianPrompts();
        const index = prompts.findIndex((entry) => entry.id === draft.id);
        const nextPrompt = {
            id: draft.id || createHistorianPromptId(),
            name,
            prompt: String(draft.prompt || ''),
            legacySchemeIds: [...(draft.legacySchemeIds || [])],
        };
        if (index >= 0) prompts[index] = nextPrompt;
        else prompts.push(nextPrompt);
        const saved = saveHistorianPrompts(prompts).find((entry) => entry.id === nextPrompt.id) || nextPrompt;
        saveGlobalHistorianPromptId(saved.id);
        activeHistorianPromptDraft = { ...saved, legacySchemeIds: [...(saved.legacySchemeIds || [])] };
        renderPromptSchemeWorkspace(root);
        showTaskToast('史官破限已保存。', 'success');
    }

    function deleteActiveHistorianPrompt(root) {
        const draft = getActiveHistorianPromptDraft();
        if (!draft) return;
        if (draft.builtin) {
            window.alert('内置默认史官破限不能删除。');
            return;
        }
        if (!window.confirm(`确定删除史官破限「${draft.name}」吗？`)) return;
        saveHistorianPrompts(getHistorianPrompts().filter((entry) => entry.id !== draft.id));
        saveGlobalHistorianPromptId('');
        activeHistorianPromptDraft = null;
        renderPromptSchemeWorkspace(root);
        showTaskToast('史官破限已删除。', 'success');
    }

    function reportStoryDirectorPromptSaveError(error) {
        console.error('[yuzuki-Memory] 剧情导演提示词保存失败。', error);
        const message = String(error?.message || error || '未知错误');
        showTaskToast(`剧情导演提示词未能写入酒馆设置：${message}`, 'error');
    }

    async function applyStoryDirectorPromptSelection(root, promptId) {
        try {
            YuzukiMemory.StoryDirectorSettings?.setActivePromptId?.(promptId);
            await YuzukiMemory.StoryDirectorSettings?.flushPersistence?.();
        } catch (error) {
            reportStoryDirectorPromptSaveError(error);
            renderPromptSchemeWorkspace(root);
            return;
        }
        activeStoryDirectorPromptDraft = YuzukiMemory.StoryDirectorSettings?.getActivePrompt?.();
        YuzukiMemory.StoryDirectorRuntime?.cancelActiveRun?.('prompt selection changed');
        YuzukiMemory.StoryDirectorRuntime?.clearPendingCard?.(promptId ? 'idle' : 'disabled');
        renderPromptSchemeWorkspace(root);
    }

    async function startNewStoryDirectorPrompt(root) {
        const name = String(window.prompt('请输入剧情导演提示词名称：', '') || '').trim();
        if (!name) return;
        const settings = YuzukiMemory.StoryDirectorSettings;
        const prompt = {
            id: settings?.createPromptId?.() || `story_director_prompt_${Date.now()}`,
            name,
            prompt: '',
            builtin: false,
        };
        try {
            settings?.savePrompts?.([...getStoryDirectorPrompts(), prompt]);
            settings?.setActivePromptId?.(prompt.id);
            await settings?.flushPersistence?.();
        } catch (error) {
            reportStoryDirectorPromptSaveError(error);
            return;
        }
        activeStoryDirectorPromptDraft = { ...prompt };
        renderPromptSchemeWorkspace(root);
    }

    async function saveActiveStoryDirectorPrompt(root) {
        const draft = getActiveStoryDirectorPromptDraft();
        if (!draft) {
            window.alert('请先新增或选择一套剧情导演提示词。');
            return;
        }
        if (draft.builtin) {
            window.alert('内置默认剧情导演提示词不能修改。');
            return;
        }
        const name = String(draft.name || '').trim();
        if (!name) {
            window.alert('请填写剧情导演提示词名称。');
            return;
        }
        const settings = YuzukiMemory.StoryDirectorSettings;
        const prompts = getStoryDirectorPrompts();
        const index = prompts.findIndex((entry) => entry.id === draft.id);
        const nextPrompt = { id: draft.id, name, prompt: String(draft.prompt || ''), builtin: false };
        if (index >= 0) prompts[index] = nextPrompt;
        else prompts.push(nextPrompt);
        try {
            settings?.savePrompts?.(prompts);
            settings?.setActivePromptId?.(nextPrompt.id);
            await settings?.flushPersistence?.();
        } catch (error) {
            reportStoryDirectorPromptSaveError(error);
            return;
        }
        activeStoryDirectorPromptDraft = { ...nextPrompt };
        YuzukiMemory.StoryDirectorRuntime?.cancelActiveRun?.('prompt saved');
        YuzukiMemory.StoryDirectorRuntime?.clearPendingCard?.('idle');
        renderPromptSchemeWorkspace(root);
        showTaskToast('剧情导演提示词已保存。', 'success');
    }

    async function deleteActiveStoryDirectorPrompt(root) {
        const draft = getActiveStoryDirectorPromptDraft();
        if (!draft) return;
        if (draft.builtin) {
            window.alert('内置默认剧情导演提示词不能删除。');
            return;
        }
        if (!window.confirm(`确定删除剧情导演提示词「${draft.name}」吗？`)) return;
        const settings = YuzukiMemory.StoryDirectorSettings;
        try {
            settings?.savePrompts?.(getStoryDirectorPrompts().filter((entry) => entry.id !== draft.id));
            settings?.setActivePromptId?.('');
            await settings?.flushPersistence?.();
        } catch (error) {
            reportStoryDirectorPromptSaveError(error);
            return;
        }
        activeStoryDirectorPromptDraft = null;
        YuzukiMemory.StoryDirectorRuntime?.cancelActiveRun?.('prompt deleted');
        YuzukiMemory.StoryDirectorRuntime?.clearPendingCard?.('disabled');
        renderPromptSchemeWorkspace(root);
        showTaskToast('剧情导演提示词已删除。', 'success');
    }

    function applyCharacterStatusPromptSelection(root, promptId) {
        const selectedId = String(promptId || '').trim();
        const prompt = getCharacterStatusPrompts().find((entry) => entry.id === selectedId);
        getState().characterStatusPromptId = prompt ? prompt.id : '';
        activeCharacterStatusPromptDraft = prompt ? { ...prompt } : null;
        saveState();
        renderPromptSchemeWorkspace(root);
    }

    function startNewCharacterStatusPrompt(root) {
        const name = String(window.prompt('请输入角色状态提示词名称：', '') || '').trim();
        if (!name) return;
        const prompt = {
            id: createCharacterStatusPromptId(),
            name,
            prompt: '',
            growthPrompt: '',
        };
        const prompts = saveCharacterStatusPrompts([...getCharacterStatusPrompts(), prompt]);
        const saved = prompts.find((entry) => entry.id === prompt.id) || prompt;
        getState().characterStatusPromptId = saved.id;
        activeCharacterStatusPromptDraft = { ...saved };
        saveState();
        renderPromptSchemeWorkspace(root);
    }

    function saveActiveCharacterStatusPrompt(root) {
        const draft = getActiveCharacterStatusPromptDraft();
        if (!draft) {
            window.alert('请先新增或选择一套角色状态提示词。');
            return;
        }
        if (draft.builtin) {
            window.alert('内置默认角色状态提示词不能修改。');
            return;
        }
        const name = String(draft.name || '').trim();
        if (!name) {
            window.alert('请填写角色状态提示词名称。');
            return;
        }
        const prompts = getCharacterStatusPrompts();
        const index = prompts.findIndex((entry) => entry.id === draft.id);
        const nextPrompt = {
            id: draft.id || createCharacterStatusPromptId(),
            name,
            prompt: String(draft.prompt || ''),
            growthPrompt: String(draft.growthPrompt || ''),
        };
        if (index >= 0) prompts[index] = nextPrompt;
        else prompts.push(nextPrompt);
        const saved = saveCharacterStatusPrompts(prompts).find((entry) => entry.id === nextPrompt.id) || nextPrompt;
        getState().characterStatusPromptId = saved.id;
        activeCharacterStatusPromptDraft = { ...saved };
        saveState();
        renderPromptSchemeWorkspace(root);
        showTaskToast('角色状态提示词已保存。', 'success');
    }

    function deleteActiveCharacterStatusPrompt(root) {
        const draft = getActiveCharacterStatusPromptDraft();
        if (!draft) return;
        if (draft.builtin) {
            window.alert('内置默认角色状态提示词不能删除。');
            return;
        }
        if (!window.confirm(`确定删除角色状态提示词「${draft.name}」吗？`)) return;
        saveCharacterStatusPrompts(getCharacterStatusPrompts().filter((entry) => entry.id !== draft.id));
        getState().characterStatusPromptId = '';
        activeCharacterStatusPromptDraft = null;
        saveState();
        renderPromptSchemeWorkspace(root);
        showTaskToast('角色状态提示词已删除。', 'success');
    }

    function deleteActivePromptScheme(root) {
        const draft = getActivePromptSchemeDraft();
        if (draft.builtin) {
            window.alert('内置默认方案不能删除。');
            return;
        }
        if (!draft.id) {
            setActivePromptSchemeDraft(createEmptyPromptScheme(''));
            renderPromptSchemeWorkspace(root);
            return;
        }
        cleanupPromptSchemeBindings(draft.id);
        savePromptSchemes(getPromptSchemes().filter((scheme) => scheme.id !== draft.id));
        const nextScheme = getPromptSchemes()[0] || null;
        setActivePromptSchemeDraft(nextScheme || createEmptyPromptScheme(''));
        getState().promptPresetId = activePromptSchemeDraft?.id || '';
        syncPromptSchemeTableVisibility(getState().promptPresetId);
        saveGlobalPromptSchemeId(getState().promptPresetId);
        saveState();
        activePromptSchemeSectionId = 'info';
        renderPromptSchemeWorkspace(root);
        refreshPromptSchemeNav(root);
        renderPrimaryList(root);
    }

    function deletePromptSchemeById(root, schemeId) {
        const scheme = getPromptSchemes().find((entry) => entry.id === schemeId);
        if (!scheme || scheme.builtin) return false;
        if (!window.confirm(`确定删除整套方案「${scheme.name}」吗？`)) return false;
        const wasActive = getActivePromptSchemeDraft().id === scheme.id || getState().promptPresetId === scheme.id;
        cleanupPromptSchemeBindings(scheme.id);
        const schemes = savePromptSchemes(getPromptSchemes().filter((entry) => entry.id !== scheme.id));
        if (wasActive) {
            const nextScheme = schemes[0] || getPromptSchemes()[0] || null;
            setActivePromptSchemeDraft(nextScheme || createEmptyPromptScheme(''));
            getState().promptPresetId = activePromptSchemeDraft?.id || '';
            syncPromptSchemeTableVisibility(getState().promptPresetId);
            saveGlobalPromptSchemeId(getState().promptPresetId);
            saveState();
        }
        renderPromptSchemeWorkspace(root);
        refreshPromptSchemeNav(root);
        renderPrimaryList(root);
        return true;
    }

    function addTimedPromptRule(root) {
        openTimedPromptRuleDialog(root);
    }

    function editTimedPromptRule(root, ruleId) {
        openTimedPromptRuleDialog(root, ruleId);
    }

    function upsertTimedPromptRule(rule) {
        const nextRule = normalizeTimedPromptRule(rule);
        updateTimedPromptInjectionDraft((config) => {
            const index = config.rules.findIndex((entry) => entry.id === nextRule.id);
            if (index < 0) {
                return {
                    ...config,
                    rules: [...config.rules, nextRule],
                };
            }
            const rules = [...config.rules];
            rules[index] = {
                ...rules[index],
                ...nextRule,
            };
            return {
                ...config,
                rules,
            };
        });
    }

    function deleteTimedPromptRule(root, ruleId) {
        const target = String(ruleId || '');
        if (!target) return;
        updateTimedPromptInjectionDraft((config) => ({
            ...config,
            rules: config.rules.filter((rule) => rule.id !== target),
        }));
        renderPromptSchemeWorkspace(root);
    }

    function setTimedPromptGlobalEnabled(isEnabled) {
        updateTimedPromptInjectionDraft((config) => ({
            ...config,
            enabled: isEnabled === true,
        }));
    }

    function setTimedPromptRuleEnabled(ruleId, isEnabled) {
        const target = String(ruleId || '');
        updateTimedPromptInjectionDraft((config) => ({
            ...config,
            rules: config.rules.map((rule) => rule.id === target ? { ...rule, enabled: isEnabled === true } : rule),
        }));
    }

    function updateTimedPromptRuleField(ruleId, field, value) {
        const target = String(ruleId || '');
        const key = String(field || '');
        if (!target || !['name', 'interval', 'content'].includes(key)) return;
        updateTimedPromptInjectionDraft((config) => ({
            ...config,
            rules: config.rules.map((rule) => {
                if (rule.id !== target) return rule;
                if (key === 'interval') {
                    return { ...rule, interval: Math.round(normalizeNumberSetting(value, 1, 9999, rule.interval || 8, 0)) };
                }
                return { ...rule, [key]: String(value || '') };
            }),
        }));
    }

    function createPromptSchemeOrganizerRow(scheme, index) {
        const row = document.createElement('div');
        row.className = 'yzm-scheme-organizer-row';
        row.dataset.yzmSchemeOrganizerId = scheme.id;

        const text = document.createElement('div');
        text.className = 'yzm-scheme-organizer-name';
        text.textContent = scheme.name || '未命名方案';

        const deleteButton = createIconButton('删除', 'fa-solid fa-trash-can', 'yzm-organizer-action yzm-organizer-danger');
        deleteButton.dataset.yzmSchemeOrganizerDelete = scheme.id;
        deleteButton.hidden = scheme.builtin === true;

        row.append(text, deleteButton);
        return row;
    }

    function openPromptSchemeOrganizer(root) {
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-scheme-organizer-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-scheme-organizer-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-record-organizer-dialog';
        dialog.setAttribute('aria-label', '方案整理');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = '记忆方案 · 整理';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭方案整理');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const list = document.createElement('div');
        list.className = 'yzm-organizer-list';
        const renderList = () => {
            list.replaceChildren(...getPromptSchemes().map((scheme, index) => createPromptSchemeOrganizerRow(scheme, index)));
            if (!list.children.length) {
                const empty = document.createElement('div');
                empty.className = 'yzm-organizer-empty';
                empty.textContent = '暂无方案。';
                list.appendChild(empty);
            }
        };
        renderList();

        const hint = document.createElement('div');
        hint.className = 'yzm-structure-hint';
        hint.textContent = '内置默认方案不能删除，用户方案可整套删除。';

        dialog.append(header, list, hint);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => {
            event.stopPropagation();
            const target = event.target instanceof Element ? event.target : null;
            const deleteButton = target?.closest('[data-yzm-scheme-organizer-delete]');
            if (!deleteButton) return;
            if (deletePromptSchemeById(root, deleteButton.dataset.yzmSchemeOrganizerDelete || '')) {
                renderList();
            }
        });
    }

    function applyPromptSchemeSelection(root, schemeId) {
        const scheme = getPromptSchemes().find((entry) => entry.id === schemeId);
        if (!scheme) return;
        setActivePromptSchemeDraft(scheme);
        getState().promptPresetId = scheme.id;
        syncPromptSchemeTableVisibility(scheme);
        if (isCharacterPromptSchemeAutoloadEnabled()) bindPromptSchemeToCurrentCharacter(scheme.id);
        else saveGlobalPromptSchemeId(scheme.id);
        saveState();
        renderPromptSchemeWorkspace(root);
        renderPrimaryList(root);
    }

    function refreshPromptSchemeNav(root) {
        root.querySelectorAll('.yzm-scheme-nav-item').forEach((item) => {
            const isActive = item.dataset.yzmSchemeSectionId === activePromptSchemeSectionId;
            item.classList.toggle('yzm-scheme-nav-item-active', isActive);
        });
    }

    function getPromptSchemeDescription(sectionId) {
        if (sectionId === 'info') return '管理记忆方案的基础信息、自动加载与导入导出。';
        if (sectionId === 'historian') return '独立管理全局史官系统前置提示词；所有聊天使用同一个当前选择。';
        if (sectionId === 'timedPrompt') return '按设定楼层间隔，在用户发送消息时自动隐式注入修正提示词。';
        if (sectionId === 'trace') return '控制实时/批量填表与填表优化的提示词。';
        if (sectionId === 'characterStatus') return '管理角色状态更新与属性成长任务提示词；当前会话只使用当前选择。';
        if (sectionId === 'storyDirector') return '独立管理后台剧情导演 Agent；正文完成后生成下一轮导演卡。';
        return '控制手动/自动总结与总结优化的提示词。';
    }

    function getPromptSchemeFieldLabel(fieldId) {
        if (fieldId === 'traceRealtime') return '实时填表提示词';
        if (fieldId === 'traceBatch') return '批量填表提示词';
        if (fieldId === 'trace') return '填表提示词';
        if (fieldId === 'traceOptimize') return '填表优化提示词';
        if (fieldId === 'summary') return '总结提示词';
        return '总结优化提示词';
    }

    function getPromptSchemePlaceholder(sectionId) {
        if (sectionId === 'traceRealtime') return '填写实时填表提示词...';
        if (sectionId === 'traceBatch') return '填写批量填表提示词...';
        if (sectionId === 'trace') return '填写填表提示词...';
        if (sectionId === 'traceOptimize') return '填写填表优化提示词...';
        if (sectionId === 'summary') return '填写总结提示词...';
        return '填写总结优化提示词...';
    }

    function getPromptSchemeDraftValue(sectionId) {
        if (sectionId === 'traceRealtime') {
            const prompts = getActivePromptSchemeDraft().prompts || {};
            return prompts.traceRealtime || prompts.trace || '';
        }
        if (sectionId === 'traceBatch') return getActivePromptSchemeDraft().prompts?.traceBatch || '';
        return getActivePromptSchemeDraft().prompts?.[sectionId] || '';
    }

    function createApiPagePanel(title, description, iconClassName, children) {
        const panel = document.createElement('section');
        panel.className = 'yzm-api-panel';

        const header = document.createElement('div');
        header.className = 'yzm-api-page-header';
        const titleWrap = document.createElement('div');
        titleWrap.className = 'yzm-api-page-title';
        titleWrap.append(createIconNode(iconClassName, ''), document.createTextNode(title));
        const desc = document.createElement('div');
        desc.className = 'yzm-api-page-desc';
        desc.textContent = description;
        header.append(titleWrap, desc);

        panel.append(header, ...children);
        return panel;
    }

    function createLlmApiPanel() {
        const mode = getGlobalLlmApiMode();
        const fetchModelButton = createApiMiniButton('拉取模型列表', 'fa-solid fa-cloud-arrow-down');
        fetchModelButton.dataset.yzmApiAction = 'fetchLlmModels';
        const openCodeWarning = createApiInlineWarning('OpenCode Go 主要面向编码代理；记忆任务仅适配 /chat/completions 模型，其他协议模型暂不支持。');
        openCodeWarning.dataset.yzmOpenCodeWarning = 'true';
        openCodeWarning.hidden = true;
        const customHeadersField = createApiField('自定义请求头（JSON）', createApiTextarea('{"Header-Name":"value"}', 'customHeaders'), 'yzm-api-field-wide');
        customHeadersField.dataset.yzmOpenCodeHeadersField = 'true';
        customHeadersField.hidden = true;
        const deepseekThinkingSwitch = createConfigSwitch(true);
        deepseekThinkingSwitch.dataset.yzmDeepseekThinking = 'true';
        deepseekThinkingSwitch.setAttribute('aria-label', 'DeepSeek 思考模式');
        const deepseekThinkingField = createApiField('DeepSeek 思考模式（关闭更适合结构化填表）', deepseekThinkingSwitch, 'yzm-api-field-inline');
        deepseekThinkingField.dataset.yzmDeepseekThinkingField = 'true';
        deepseekThinkingField.title = '打开时使用思考模式；关闭时使用非思考模式，适合需要稳定 JSON 或结构化填表的任务。';
        deepseekThinkingField.hidden = true;
        const streamSwitch = createConfigSwitch(false);
        streamSwitch.dataset.yzmLlmStream = 'true';
        streamSwitch.setAttribute('aria-label', '任务流式响应');
        const panel = document.createElement('section');
        panel.className = 'yzm-api-panel yzm-llm-api-panel';
        const modeCard = createApiCard('API 模式', 'fa-solid fa-route', [
                createApiChoiceGroup([
                    { label: '使用酒馆 API', description: '沿用 SillyTavern 当前模型配置', value: 'tavern', active: mode !== 'custom' },
                    { label: '使用独立 API', description: '为记忆插件单独配置模型与密钥', value: 'custom', active: mode === 'custom' },
                ], 'llmMode'),
            ], '', createApiTitleNote('配置记忆生成、总结与结构化填表所使用的大语言模型。'));
        const renamePresetButton = createButton('', 'yzm-api-preset-rename');
        renamePresetButton.appendChild(createIconNode('fa-solid fa-pencil', ''));
        renamePresetButton.dataset.yzmApiAction = 'renameLlmPreset';
        renamePresetButton.title = '修改当前 API 配置名称';
        renamePresetButton.setAttribute('aria-label', '修改当前 API 配置名称');
        renamePresetButton.disabled = true;
        const presetCard = createApiCard('选择配置', 'fa-regular fa-bookmark', [
                createLlmApiPresetSelect(),
                createApiActions([
                    ['新增', 'fa-solid fa-plus', '', 'newLlmPreset'],
                    ['保存', 'fa-regular fa-floppy-disk', 'yzm-api-button-primary', 'saveLlmPreset'],
                    ['删除', 'fa-regular fa-trash-can', 'yzm-api-button-danger', 'deleteLlmPreset'],
                ]),
            ], '', renamePresetButton);
        const taskRouteCard = createApiCard('任务 API 绑定', 'fa-solid fa-link', [
                createApiGrid([
                    createApiField('填表', createLlmApiTaskRouteSelect('trace')),
                    createApiField('总结', createLlmApiTaskRouteSelect('summary')),
                    createApiField('剧情导演', createLlmApiTaskRouteSelect('storyDirector')),
                ]),
            ], '', createApiTitleNote('绑定后，该用途的手动、自动与优化任务统一使用所选预设；未绑定时跟随当前预设。'));
        const connectionCard = createApiCard('连接配置', 'fa-solid fa-link', [
                createApiGrid([
                    createApiField('服务商', createApiSelect('', [{ label: '选择服务商', value: '' }, ...getLlmProviderOptions()], 'provider')),
                    createApiField('Base URL', createApiInput('输入 Base URL', 'text', false, '', 'baseUrl')),
                    createApiField('API Key', createApiInput('sk-...', 'password', true, '', 'apiKey')),
                    createApiField('模型名称', createApiInlineControl(createApiInput('输入模型名称', 'text', false, '', 'model'), fetchModelButton)),
                    createApiField('Max Tokens', createApiInput('输入 Max Tokens', 'number', false, '', 'maxTokens')),
                    deepseekThinkingField,
                    customHeadersField,
                ]),
                openCodeWarning,
                createApiConnectionFooter(createApiField('任务流式响应（填表/总结/优化/剧情导演）', streamSwitch, 'yzm-api-field-inline'), createApiActions([
                    ['测试连接', 'fa-solid fa-plug-circle-check', '', 'testLlmConnection'],
                ])),
            ]);
        [presetCard, taskRouteCard, connectionCard].forEach((card) => {
            card.dataset.yzmLlmCustomOnly = 'true';
        });

        const tavernTestActions = createApiActions([
            ['测试连接', 'fa-solid fa-plug-circle-check', '', 'testLlmConnection'],
        ]);
        tavernTestActions.classList.add('yzm-llm-tavern-test-actions');
        tavernTestActions.dataset.yzmLlmTavernOnly = 'true';

        modeCard.appendChild(tavernTestActions);
        panel.append(modeCard, taskRouteCard, presetCard, connectionCard);
        syncLlmApiModeVisibility(panel, mode);
        return panel;
    }

    function syncLlmApiModeVisibility(root, mode = getGlobalLlmApiMode()) {
        const isCustom = mode === 'custom';
        root.querySelectorAll('[data-yzm-llm-custom-only]').forEach((node) => {
            node.hidden = !isCustom;
        });
        root.querySelectorAll('[data-yzm-llm-tavern-only]').forEach((node) => {
            node.hidden = isCustom;
        });
    }

    function getLlmProviderOptions() {
        const options = YuzukiMemory.LlmClient?.getProviderOptions?.();
        if (Array.isArray(options) && options.length) return options.map(({ label, value }) => ({ label, value }));
        return [
            { label: '自定义（兼容 OpenAI）', value: 'proxy_only' },
            { label: 'OpenCode Go', value: 'opencode_go' },
            { label: 'OpenAI', value: 'openai' },
            { label: 'Google Gemini', value: 'gemini' },
            { label: 'Claude', value: 'claude' },
            { label: 'DeepSeek', value: 'deepseek' },
            { label: 'SiliconFlow', value: 'siliconflow' },
            { label: '本地反代（内网）', value: 'local' },
            { label: '兼容中转/代理', value: 'compatible' },
        ];
    }

    function getEmbeddingProviderOptions() {
        const options = YuzukiMemory.EmbeddingClient?.getProviderOptions?.();
        if (Array.isArray(options) && options.length) return options.map(({ label, value }) => ({ label, value }));
        return [
            { label: '兼容 OpenAI', value: 'compatible' },
            { label: 'OpenAI', value: 'openai' },
            { label: 'SiliconFlow', value: 'siliconflow' },
            { label: 'Google Gemini', value: 'gemini' },
            { label: '本地反代（内网）', value: 'local' },
        ];
    }

    function getEmbeddingSettingsForForm() {
        const clientSettings = YuzukiMemory.EmbeddingClient?.loadSettings?.();
        if (clientSettings) return clientSettings;
        return {
            enabled: false,
            provider: 'siliconflow',
            baseUrl: '',
            apiKey: '',
            model: 'BAAI/bge-m3',
            ...getVectorSearchSettings(),
        };
    }

    function createApiBoundInput(placeholder, value, type = 'text', hasSecretToggle = false, fieldKey = '') {
        const wrap = createApiInput(placeholder, type, hasSecretToggle, '', fieldKey);
        const input = wrap.querySelector('.yzm-api-input');
        if (input) input.value = value || '';
        return wrap;
    }

    function createEmbeddingApiPanel() {
        const searchSettings = getEmbeddingSettingsForForm();
        const meta = YuzukiMemory.EmbeddingClient?.getProviderMeta?.(searchSettings.provider) || {};
        const fetchModelButton = createApiMiniButton('拉取模型', 'fa-solid fa-cloud-arrow-down');
        fetchModelButton.dataset.yzmApiAction = 'fetchEmbeddingModels';
        return createApiPagePanel('向量化 API 配置', '配置书籍分段向量化与相似度检索所使用的 Embedding 模型。', 'fa-solid fa-diagram-project', [
            createApiCard('连接配置', 'fa-solid fa-link', [
                createApiGrid([
                    createApiField('服务商', createApiSelect(searchSettings.provider, getEmbeddingProviderOptions(), 'embeddingProvider')),
                    createApiField('Base URL', createApiBoundInput(meta.placeholderUrl || '输入 Base URL', searchSettings.baseUrl, 'text', false, 'embeddingBaseUrl')),
                    createApiField('API Key', createApiBoundInput(searchSettings.provider === 'gemini' ? '输入 Gemini API Key' : '输入 API Key', searchSettings.apiKey, 'password', true, 'embeddingApiKey')),
                    createApiField('模型名称', createApiInlineControl(createApiBoundInput(meta.placeholderModel || '输入模型名称', searchSettings.model, 'text', false, 'embeddingModel'), fetchModelButton)),
                ]),
                createApiConnectionFooter(createApiInlineWarning('是否注入向量召回由「插件配置 - 注入向量记忆」统一控制。'), createApiActions([
                    ['测试连接', 'fa-solid fa-plug-circle-check', '', 'testEmbeddingConnection'],
                ])),
            ], '', createApiInlineWarning('此为向量化（Embedding）模型，不支持 LLM 模型')),
            createApiCard('检索参数', 'fa-solid fa-sliders', [
                createApiRangeField('相似度阈值', searchSettings.threshold),
                createApiGrid([
                    createApiField('普通书籍召回条数', createVectorSearchNumberInput('recallLimit', searchSettings.recallLimit, 1, 999)),
                    createApiField('总结召回条数', createVectorSearchNumberInput('summaryRecallLimit', searchSettings.summaryRecallLimit, 1, 999)),
                    createApiField('检索上下文深度', createVectorSearchNumberInput('contextDepth', searchSettings.contextDepth, 0, 99)),
                ]),
                createApiTitleNote('总结与普通书籍分别按条数上限召回，相关内容不足时不会补足。'),
                createApiActions([
                    ['保存设置', 'fa-regular fa-floppy-disk', 'yzm-api-button-primary', 'saveEmbeddingSettings'],
                ]),
            ]),
        ]);
    }

    function createRerankApiPanel() {
        const settings = YuzukiMemory.RerankClient?.loadSettings?.() || {
            enabled: false,
            baseUrl: 'https://api.siliconflow.cn/v1/rerank',
            apiKey: '',
            model: 'BAAI/bge-reranker-v2-m3',
        };
        const fetchModelButton = createApiMiniButton('拉取模型', 'fa-solid fa-cloud-arrow-down');
        fetchModelButton.dataset.yzmApiAction = 'fetchRerankModels';
        const enabledSwitch = createConfigSwitch(settings.enabled === true);
        enabledSwitch.classList.add('yzm-rerank-enabled-switch');
        return createApiPagePanel('Rerank API 配置', '对向量召回结果进行二次排序，提升注入内容的相关性。', 'fa-solid fa-arrow-down-wide-short', [
            createApiCard('', '', [
                createPluginConfigRow('启用 Rerank（重排序）', '开启后会在向量召回后调用 Rerank 模型重新排序结果。', '', enabledSwitch),
            ], 'yzm-api-card-plain'),
            createApiCard('连接配置', 'fa-solid fa-link', [
                createApiGrid([
                    createApiField('Rerank API URL', createApiBoundInput('https://api.siliconflow.cn/v1/rerank', settings.baseUrl, 'text', false, 'rerankBaseUrl')),
                    createApiField('Rerank API Key', createApiBoundInput('rk-...', settings.apiKey, 'password', true, 'rerankApiKey')),
                    createApiField('Rerank Model', createApiInlineControl(createApiBoundInput('BAAI/bge-reranker-v2-m3', settings.model, 'text', false, 'rerankModel'), fetchModelButton)),
                ]),
                createApiActions([
                    ['保存配置', 'fa-regular fa-floppy-disk', 'yzm-api-button-primary', 'saveRerankSettings'],
                    ['测试连接', 'fa-solid fa-plug-circle-check', '', 'testRerankConnection'],
                ]),
            ]),
        ]);
    }

    function createApiCard(title, iconClassName, children, extraClassName = '', titleExtra = null) {
        const card = document.createElement('section');
        card.className = `yzm-config-card yzm-api-card ${extraClassName}`.trim();

        const nodes = [];
        if (title) {
            const titleNode = document.createElement('div');
            titleNode.className = 'yzm-config-card-title yzm-api-card-title';
            if (iconClassName) titleNode.appendChild(createIconNode(iconClassName, ''));
            titleNode.appendChild(document.createTextNode(title));
            if (titleExtra) titleNode.appendChild(titleExtra);
            nodes.push(titleNode);
        }

        card.append(...nodes, ...children);
        return card;
    }

    function createApiTitleNote(text) {
        const note = document.createElement('span');
        note.className = 'yzm-api-title-note';
        note.textContent = text;
        return note;
    }

    function createApiChoiceGroup(choices, fieldKey = '') {
        const group = document.createElement('div');
        group.className = 'yzm-api-choice-group';
        choices.forEach((choice) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = choice.active ? 'yzm-api-choice yzm-api-choice-active' : 'yzm-api-choice';
            if (fieldKey) {
                button.dataset.yzmApiField = fieldKey;
                button.dataset.yzmApiValue = choice.value || '';
            }
            button.append(createIconNode(choice.active ? 'fa-solid fa-circle-dot' : 'fa-regular fa-circle', ''), createApiChoiceText(choice.label, choice.description));
            group.appendChild(button);
        });
        return group;
    }

    function createApiChoiceText(label, description) {
        const wrap = document.createElement('span');
        wrap.className = 'yzm-api-choice-text';
        const title = document.createElement('strong');
        title.textContent = label;
        const desc = document.createElement('small');
        desc.textContent = description;
        wrap.append(title, desc);
        return wrap;
    }

    function createApiGrid(children) {
        const grid = document.createElement('div');
        grid.className = 'yzm-api-grid';
        grid.append(...children);
        return grid;
    }

    function createApiField(labelText, control, className = '') {
        const field = document.createElement(className.includes('yzm-api-field-inline') ? 'div' : 'label');
        field.className = `yzm-api-field ${className}`.trim();
        const label = document.createElement('span');
        label.className = 'yzm-api-field-label';
        label.textContent = labelText;
        field.append(label, control);
        return field;
    }

    function createApiInput(placeholder, type = 'text', hasSecretToggle = false, settingKey = '', fieldKey = '') {
        const wrap = document.createElement('div');
        wrap.className = hasSecretToggle ? 'yzm-api-input-wrap yzm-api-secret-wrap' : 'yzm-api-input-wrap';
        const input = document.createElement('input');
        input.className = 'yzm-api-input';
        input.type = hasSecretToggle ? 'text' : type;
        preparePluginTextControl(input);
        if (hasSecretToggle) {
            input.classList.add('yzm-api-secret-masked');
            input.inputMode = 'text';
        }
        input.placeholder = placeholder;
        if (fieldKey) input.dataset.yzmApiField = fieldKey;
        if (settingKey) {
            input.value = placeholder;
            input.dataset.yzmVectorSearchSetting = settingKey;
        }
        if (type === 'number') input.inputMode = 'numeric';
        wrap.appendChild(input);
        if (hasSecretToggle) wrap.appendChild(createIconButton('显示', 'fa-regular fa-eye', 'yzm-api-icon-button'));
        return wrap;
    }

    function createApiTextarea(placeholder, fieldKey = '') {
        const textarea = document.createElement('textarea');
        textarea.className = 'yzm-api-input yzm-api-textarea';
        textarea.placeholder = placeholder;
        textarea.spellcheck = false;
        if (fieldKey) textarea.dataset.yzmApiField = fieldKey;
        preparePluginTextControl(textarea);
        return textarea;
    }

    function createVectorSearchNumberInput(settingKey, value, min, max) {
        const fallback = DEFAULT_VECTOR_SEARCH_SETTINGS[settingKey] ?? min;
        const normalizedValue = Math.round(normalizeNumberSetting(value, min, max, fallback, 0));
        const wrap = createApiInput(String(normalizedValue), 'number', false, settingKey);
        const input = wrap.querySelector('.yzm-api-input');
        if (input) {
            input.min = String(min);
            input.max = String(max);
            input.step = '1';
        }
        return wrap;
    }

    function createLlmApiPresetSelect() {
        const presets = getLlmApiPresets();
        const wrap = createApiSelect('', [{ label: presets.length ? '请选择配置' : '暂无配置', value: '' }, ...presets.map((preset) => ({ label: preset.name, value: preset.id }))]);
        wrap.classList.add('yzm-llm-preset-select-wrap');
        wrap.querySelector('.yzm-api-select')?.setAttribute('data-yzm-llm-preset-select', 'true');
        wrap.querySelector('.yzm-api-select')?.setAttribute('aria-label', '选择 API 配置');
        return wrap;
    }

    function createLlmApiTaskRouteSelect(routeKind) {
        const presets = getLlmApiPresets();
        const routes = getLlmApiTaskRoutes();
        const wrap = createApiSelect(routes[routeKind] || '', [
            { label: '跟随当前预设', value: '' },
            ...presets.map((preset) => ({ label: preset.name, value: preset.id })),
        ]);
        const select = wrap.querySelector('.yzm-api-select');
        if (select) {
            select.dataset.yzmLlmTaskRoute = routeKind;
            const labels = {
                trace: '填表 API 预设',
                summary: '总结 API 预设',
                storyDirector: '剧情导演 API 预设',
            };
            select.setAttribute('aria-label', labels[routeKind] || '任务 API 预设');
        }
        return wrap;
    }

    function createApiSelect(value, options, fieldKey = '') {
        const wrap = document.createElement('div');
        wrap.className = 'yzm-api-select-wrap';
        const select = document.createElement('select');
        select.className = 'yzm-api-select';
        if (fieldKey) select.dataset.yzmApiField = fieldKey;
        options.forEach((optionEntry) => {
            const optionText = typeof optionEntry === 'object' ? optionEntry.label : optionEntry;
            const optionValue = typeof optionEntry === 'object' ? optionEntry.value : optionText;
            const option = document.createElement('option');
            option.textContent = optionText;
            option.value = optionValue;
            select.appendChild(option);
        });
        select.value = value;
        wrap.append(select, createIconNode('fa-solid fa-caret-down', ''));
        return wrap;
    }

    function createApiInlineControl(control, action) {
        const wrap = document.createElement('div');
        wrap.className = 'yzm-api-inline-control';
        wrap.append(control, action);
        return wrap;
    }

    function createApiConnectionFooter(settingControl, actions) {
        const footer = document.createElement('div');
        footer.className = 'yzm-api-connection-footer';
        footer.append(settingControl, actions);
        return footer;
    }

    function createApiMiniButton(label, iconClassName) {
        return createIconButton(label, iconClassName, 'yzm-api-mini-button');
    }

    function createApiActions(actions) {
        const row = document.createElement('div');
        row.className = 'yzm-api-actions';
        actions.forEach(([label, iconClassName, className = '', action = '']) => {
            const button = createIconButton(label, iconClassName, `yzm-api-button ${className}`.trim());
            if (action) button.dataset.yzmApiAction = action;
            row.appendChild(button);
        });
        return row;
    }

    function createApiWarning(text) {
        const warning = document.createElement('div');
        warning.className = 'yzm-api-warning';
        warning.append(createIconNode('fa-solid fa-triangle-exclamation', ''), document.createTextNode(text));
        return warning;
    }

    function createApiInlineWarning(text) {
        const warning = createApiWarning(text);
        warning.classList.add('yzm-api-warning-inline');
        return warning;
    }

    function createApiRangeField(labelText, value) {
        const normalizedValue = clampNumber(value, 0, 1, DEFAULT_VECTOR_SEARCH_SETTINGS.threshold).toFixed(2);
        const field = document.createElement('label');
        field.className = 'yzm-api-range-field';
        const top = document.createElement('div');
        top.className = 'yzm-api-range-top';
        const label = document.createElement('span');
        label.textContent = labelText;
        const numberWrap = createApiInput(normalizedValue, 'number', false, 'threshold');
        numberWrap.classList.add('yzm-api-range-number-wrap');
        const numberInput = numberWrap.querySelector('.yzm-api-input');
        if (numberInput) {
            numberInput.classList.add('yzm-api-range-number');
            numberInput.min = '0';
            numberInput.max = '1';
            numberInput.step = '0.01';
        }
        const range = document.createElement('input');
        range.className = 'yzm-api-range';
        range.dataset.yzmVectorSearchSetting = 'threshold';
        range.type = 'range';
        range.min = '0';
        range.max = '1';
        range.step = '0.01';
        range.value = normalizedValue;
        top.append(label, numberWrap);
        field.append(top, range);
        return field;
    }

    function syncVectorSearchSettingInput(input) {
        const key = input?.dataset?.yzmVectorSearchSetting;
        if (!key) return;
        if (input.value === '') return;

        if (key === 'threshold') {
            if (input.classList.contains('yzm-api-range-number') && /^(0|1)?\.?$/.test(input.value)) return;
            const value = clampNumber(input.value, 0, 1, DEFAULT_VECTOR_SEARCH_SETTINGS.threshold);
            const rangeField = input.closest('.yzm-api-range-field');
            rangeField?.querySelectorAll('[data-yzm-vector-search-setting="threshold"]').forEach((node) => {
                if (node === input) return;
                node.value = input.classList.contains('yzm-api-range') ? value.toFixed(2) : String(value);
            });
            if (input.classList.contains('yzm-api-range')) {
                const numberInput = rangeField?.querySelector('.yzm-api-range-number');
                if (numberInput) numberInput.value = value.toFixed(2);
            }
        }
    }

    function normalizeVectorSearchInput(input) {
        const key = input?.dataset?.yzmVectorSearchSetting;
        if (key !== 'threshold') return;
        const value = clampNumber(input.value, 0, 1, DEFAULT_VECTOR_SEARCH_SETTINGS.threshold);
        input.value = value.toFixed(2);
        input.closest('.yzm-api-range-field')?.querySelectorAll('.yzm-api-range').forEach((range) => {
            range.value = value.toFixed(2);
        });
    }

    function saveVectorSearchSettingsFromForm(root) {
        const thresholdInput = root.querySelector('.yzm-api-view .yzm-api-range-number');
        const recallInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="recallLimit"]');
        const summaryRecallInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="summaryRecallLimit"]');
        const depthInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="contextDepth"]');
        const threshold = Number(clampNumber(thresholdInput?.value, 0, 1, DEFAULT_VECTOR_SEARCH_SETTINGS.threshold).toFixed(2));
        const recallLimit = Math.round(clampNumber(recallInput?.value, 1, 999, DEFAULT_VECTOR_SEARCH_SETTINGS.recallLimit));
        const contextDepth = Math.round(clampNumber(depthInput?.value, 0, 99, DEFAULT_VECTOR_SEARCH_SETTINGS.contextDepth));
        const summaryRecallLimit = Math.round(normalizeNumberSetting(summaryRecallInput?.value, 1, 999, DEFAULT_VECTOR_SEARCH_SETTINGS.summaryRecallLimit));
        updateVectorSearchSettings({ threshold, recallLimit, summaryRecallLimit, contextDepth });
        if (thresholdInput) thresholdInput.value = threshold.toFixed(2);
        root.querySelectorAll('.yzm-api-view .yzm-api-range').forEach((range) => {
            range.value = threshold.toFixed(2);
        });
        if (recallInput) recallInput.value = String(recallLimit);
        if (summaryRecallInput) summaryRecallInput.value = String(summaryRecallLimit);
        if (depthInput) depthInput.value = String(contextDepth);
    }

    function readEmbeddingApiForm(root) {
        const thresholdInput = root.querySelector('.yzm-api-view .yzm-api-range-number');
        const recallInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="recallLimit"]');
        const summaryRecallInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="summaryRecallLimit"]');
        const depthInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="contextDepth"]');
        return {
            enabled: true,
            provider: getApiFieldValue(root, 'embeddingProvider'),
            baseUrl: getApiFieldValue(root, 'embeddingBaseUrl'),
            apiKey: getApiFieldValue(root, 'embeddingApiKey'),
            model: getApiFieldValue(root, 'embeddingModel'),
            threshold: Number(clampNumber(thresholdInput?.value, 0, 1, DEFAULT_VECTOR_SEARCH_SETTINGS.threshold).toFixed(2)),
            recallLimit: Math.round(clampNumber(recallInput?.value, 1, 999, DEFAULT_VECTOR_SEARCH_SETTINGS.recallLimit)),
            summaryRecallLimit: Math.round(normalizeNumberSetting(summaryRecallInput?.value, 1, 999, DEFAULT_VECTOR_SEARCH_SETTINGS.summaryRecallLimit)),
            contextDepth: Math.round(clampNumber(depthInput?.value, 0, 99, DEFAULT_VECTOR_SEARCH_SETTINGS.contextDepth)),
        };
    }

    function applyEmbeddingApiForm(root, settings) {
        const normalized = YuzukiMemory.EmbeddingClient?.normalizeSettings?.(settings) || settings;
        setApiFieldValue(root, 'embeddingProvider', normalized.provider);
        setApiFieldValue(root, 'embeddingBaseUrl', normalized.baseUrl);
        setApiFieldValue(root, 'embeddingApiKey', normalized.apiKey);
        setApiFieldValue(root, 'embeddingModel', normalized.model);
        const thresholdInput = root.querySelector('.yzm-api-view .yzm-api-range-number');
        const threshold = Number(clampNumber(normalized.threshold, 0, 1, DEFAULT_VECTOR_SEARCH_SETTINGS.threshold).toFixed(2));
        if (thresholdInput) thresholdInput.value = threshold.toFixed(2);
        root.querySelectorAll('.yzm-api-view .yzm-api-range').forEach((range) => {
            range.value = threshold.toFixed(2);
        });
        const recallInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="recallLimit"]');
        const summaryRecallInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="summaryRecallLimit"]');
        const depthInput = root.querySelector('.yzm-api-view [data-yzm-vector-search-setting="contextDepth"]');
        if (recallInput) recallInput.value = String(Math.round(normalized.recallLimit));
        if (summaryRecallInput) summaryRecallInput.value = String(Math.round(normalized.summaryRecallLimit));
        if (depthInput) depthInput.value = String(Math.round(normalized.contextDepth));
        syncEmbeddingProviderPlaceholders(root);
    }

    function saveEmbeddingSettingsFromForm(root, showResult = true) {
        const settings = readEmbeddingApiForm(root);
        updateVectorSearchSettings({
            threshold: settings.threshold,
            recallLimit: settings.recallLimit,
            summaryRecallLimit: settings.summaryRecallLimit,
            contextDepth: settings.contextDepth,
        });
        const saved = YuzukiMemory.EmbeddingClient?.saveSettings?.(settings);
        applyEmbeddingApiForm(root, saved || settings);
        if (showResult) showLlmApiResultDialog(root, '保存成功', '', 'success');
        return saved || settings;
    }

    function readRerankApiForm(root) {
        return {
            enabled: root.querySelector('.yzm-api-view .yzm-rerank-enabled-switch')?.classList.contains('yzm-config-switch-on') === true,
            baseUrl: getApiFieldValue(root, 'rerankBaseUrl'),
            apiKey: getApiFieldValue(root, 'rerankApiKey'),
            model: getApiFieldValue(root, 'rerankModel'),
        };
    }

    function applyRerankApiForm(root, settings) {
        const normalized = YuzukiMemory.RerankClient?.normalizeSettings?.(settings) || settings;
        setApiFieldValue(root, 'rerankBaseUrl', normalized.baseUrl);
        setApiFieldValue(root, 'rerankApiKey', normalized.apiKey);
        setApiFieldValue(root, 'rerankModel', normalized.model);
        const enabledSwitch = root.querySelector('.yzm-api-view .yzm-rerank-enabled-switch');
        if (enabledSwitch) {
            enabledSwitch.classList.toggle('yzm-config-switch-on', normalized.enabled === true);
            enabledSwitch.setAttribute('aria-pressed', String(normalized.enabled === true));
        }
    }

    function saveRerankSettingsFromForm(root, showResult = true) {
        const settings = readRerankApiForm(root);
        const saved = YuzukiMemory.RerankClient?.saveSettings?.(settings);
        applyRerankApiForm(root, saved || settings);
        if (showResult) showLlmApiResultDialog(root, '保存成功', '', 'success');
        return saved || settings;
    }

    function getApiField(root, fieldKey) {
        return root.querySelector(`.yzm-api-view [data-yzm-api-field="${escapeSelectorValue(fieldKey)}"]`);
    }

    function getApiFieldValue(root, fieldKey) {
        const field = getApiField(root, fieldKey);
        if (!field) return '';
        if (field.classList.contains('yzm-api-choice')) return field.dataset.yzmApiValue || '';
        return String(field.value || '').trim();
    }

    function setApiFieldValue(root, fieldKey, value) {
        const fields = root.querySelectorAll(`.yzm-api-view [data-yzm-api-field="${escapeSelectorValue(fieldKey)}"]`);
        fields.forEach((field) => {
            if (field.classList.contains('yzm-api-choice')) {
                const isActive = field.dataset.yzmApiValue === value;
                field.classList.toggle('yzm-api-choice-active', isActive);
                field.querySelector('i')?.classList.toggle('fa-solid', isActive);
                field.querySelector('i')?.classList.toggle('fa-regular', !isActive);
                field.querySelector('i')?.classList.toggle('fa-circle-dot', isActive);
                field.querySelector('i')?.classList.toggle('fa-circle', !isActive);
                return;
            }
            field.value = value || '';
        });
    }

    function getApiFieldInput(root, fieldKey) {
        return root.querySelector(`.yzm-api-view [data-yzm-api-field="${escapeSelectorValue(fieldKey)}"]`);
    }

    function syncLlmProviderPlaceholders(root) {
        const provider = getApiFieldValue(root, 'provider');
        const isOpenCodeGo = provider === 'opencode_go';
        const meta = YuzukiMemory.LlmClient?.getProviderMeta?.(provider);
        const baseUrlInput = getApiFieldInput(root, 'baseUrl');
        const modelInput = getApiFieldInput(root, 'model');
        if (baseUrlInput) baseUrlInput.placeholder = meta?.placeholderUrl || '输入 Base URL';
        if (modelInput) modelInput.placeholder = meta?.placeholderModel || '输入模型名称';
        const openCodeWarning = root.querySelector('.yzm-api-view [data-yzm-open-code-warning]');
        if (openCodeWarning) openCodeWarning.hidden = !isOpenCodeGo;
        const customHeadersField = root.querySelector('.yzm-api-view [data-yzm-open-code-headers-field]');
        if (customHeadersField) customHeadersField.hidden = !isOpenCodeGo;
        const deepseekThinkingField = root.querySelector('.yzm-api-view [data-yzm-deepseek-thinking-field]');
        if (deepseekThinkingField) deepseekThinkingField.hidden = provider !== 'deepseek';
        if (!isOpenCodeGo) setApiFieldValue(root, 'customHeaders', '');
    }

    function syncLlmProviderDefaults(root, options = {}) {
        syncLlmProviderPlaceholders(root);
        const provider = getApiFieldValue(root, 'provider');
        const meta = YuzukiMemory.LlmClient?.getProviderMeta?.(provider);
        const baseUrlInput = getApiFieldInput(root, 'baseUrl');
        const maxTokensInput = getApiFieldInput(root, 'maxTokens');
        if (!provider) return;
        if (baseUrlInput && meta?.defaultUrl && (options.force || !String(baseUrlInput.value || '').trim())) {
            baseUrlInput.value = meta.defaultUrl;
        }
        if (!maxTokensInput) return;
        const currentValue = String(maxTokensInput.value || '').trim();
        if (options.force || !currentValue) {
            maxTokensInput.value = getDefaultLlmMaxTokens(provider);
        }
    }

    function syncEmbeddingProviderPlaceholders(root) {
        const provider = getApiFieldValue(root, 'embeddingProvider');
        const meta = YuzukiMemory.EmbeddingClient?.getProviderMeta?.(provider);
        const baseUrlInput = getApiFieldInput(root, 'embeddingBaseUrl');
        const apiKeyInput = getApiFieldInput(root, 'embeddingApiKey');
        const modelInput = getApiFieldInput(root, 'embeddingModel');
        if (baseUrlInput) baseUrlInput.placeholder = meta?.placeholderUrl || '输入 Base URL';
        if (apiKeyInput) apiKeyInput.placeholder = provider === 'gemini' ? '输入 Gemini API Key' : '输入 API Key';
        if (modelInput) modelInput.placeholder = meta?.placeholderModel || '输入模型名称';
    }

    function syncEmbeddingProviderDefaults(root, options = {}) {
        syncEmbeddingProviderPlaceholders(root);
        const provider = getApiFieldValue(root, 'embeddingProvider');
        const meta = YuzukiMemory.EmbeddingClient?.getProviderMeta?.(provider);
        if (!provider || !meta) return;
        const baseUrlInput = getApiFieldInput(root, 'embeddingBaseUrl');
        const apiKeyInput = getApiFieldInput(root, 'embeddingApiKey');
        const modelInput = getApiFieldInput(root, 'embeddingModel');
        if (baseUrlInput && (options.force || !String(baseUrlInput.value || '').trim())) {
            baseUrlInput.value = meta.defaultUrl || '';
        }
        if (apiKeyInput && options.clearApiKey === true) {
            apiKeyInput.value = '';
        }
        if (modelInput && (options.force || !String(modelInput.value || '').trim())) {
            modelInput.value = meta.defaultModel || '';
        }
    }

    function getLlmApiPresetSelect(root) {
        return root.querySelector('.yzm-api-view [data-yzm-llm-preset-select]');
    }

    function escapeSelectorValue(value) {
        return window.CSS?.escape ? window.CSS.escape(String(value)) : String(value).replace(/"/g, '\\"');
    }

    function readLlmApiForm(root) {
        const select = getLlmApiPresetSelect(root);
        const selectedPreset = getLlmApiPresets().find((entry) => entry.id === (select?.value || ''));
        const provider = getApiFieldValue(root, 'provider');
        return {
            id: select?.value || '',
            name: selectedPreset?.name || '',
            mode: getGlobalLlmApiMode(),
            provider,
            baseUrl: getApiFieldValue(root, 'baseUrl'),
            apiKey: getApiFieldValue(root, 'apiKey'),
            model: getApiFieldValue(root, 'model'),
            maxTokens: getApiFieldValue(root, 'maxTokens'),
            stream: root.querySelector('.yzm-api-view [data-yzm-llm-stream]')?.classList.contains('yzm-config-switch-on'),
            thinkingEnabled: root.querySelector('.yzm-api-view [data-yzm-deepseek-thinking]')?.classList.contains('yzm-config-switch-on') !== false,
            customHeaders: provider === 'opencode_go' ? getApiFieldValue(root, 'customHeaders') : '',
        };
    }

    function applyLlmApiPreset(root, preset) {
        const nextPreset = preset || createEmptyLlmApiPreset();
        const renameButton = root.querySelector('[data-yzm-api-action="renameLlmPreset"]');
        if (renameButton) renameButton.disabled = !nextPreset.id;
        setApiFieldValue(root, 'llmMode', getGlobalLlmApiMode());
        setApiFieldValue(root, 'provider', nextPreset.provider);
        setApiFieldValue(root, 'baseUrl', nextPreset.baseUrl);
        setApiFieldValue(root, 'apiKey', nextPreset.apiKey);
        setApiFieldValue(root, 'model', nextPreset.model);
        setApiFieldValue(root, 'maxTokens', nextPreset.maxTokens || (nextPreset.provider ? getDefaultLlmMaxTokens(nextPreset.provider) : ''));
        setApiFieldValue(root, 'customHeaders', nextPreset.provider === 'opencode_go' ? nextPreset.customHeaders : '');
        const thinkingSwitch = root.querySelector('.yzm-api-view [data-yzm-deepseek-thinking]');
        setConfigSwitchState(thinkingSwitch, nextPreset.thinkingEnabled !== false);
        const streamSwitch = root.querySelector('.yzm-api-view [data-yzm-llm-stream]');
        if (streamSwitch) {
            streamSwitch.classList.toggle('yzm-config-switch-on', !!nextPreset.stream);
            streamSwitch.setAttribute('aria-pressed', String(!!nextPreset.stream));
        }
        syncLlmProviderDefaults(root);
    }

    function restoreActiveLlmApiPreset(root) {
        const preset = getResolvedActiveLlmApiPreset();
        const activePresetId = preset?.id || '';
        refreshLlmApiPresetSelect(root, activePresetId);
        applyLlmApiPreset(root, preset || createEmptyLlmApiPreset());
        saveActiveLlmApiPresetId(activePresetId);
    }

    function refreshLlmApiPresetSelect(root, activePresetId = '') {
        const select = getLlmApiPresetSelect(root);
        if (!select) return;
        const presets = getLlmApiPresets();
        const placeholder = document.createElement('option');
        placeholder.textContent = presets.length ? '请选择配置' : '暂无配置';
        placeholder.value = '';
        select.replaceChildren(placeholder);
        presets.forEach((preset) => {
            const option = document.createElement('option');
            option.textContent = preset.name;
            option.value = preset.id;
            select.appendChild(option);
        });
        select.value = presets.some((preset) => preset.id === activePresetId) ? activePresetId : '';
        refreshLlmApiTaskRouteSelects(root);
    }

    function refreshLlmApiTaskRouteSelects(root) {
        const presets = getLlmApiPresets();
        const presetIds = new Set(presets.map((preset) => preset.id));
        const routes = getLlmApiTaskRoutes();
        root.querySelectorAll('.yzm-api-view [data-yzm-llm-task-route]').forEach((select) => {
            const routeKind = select.dataset.yzmLlmTaskRoute;
            const placeholder = document.createElement('option');
            placeholder.textContent = '跟随当前预设';
            placeholder.value = '';
            select.replaceChildren(placeholder);
            presets.forEach((preset) => {
                const option = document.createElement('option');
                option.textContent = preset.name;
                option.value = preset.id;
                select.appendChild(option);
            });
            select.value = presetIds.has(routes[routeKind]) ? routes[routeKind] : '';
        });
    }

    function startNewLlmApiPreset(root) {
        openLlmPresetNameDialog(root);
    }

    function createBlankLlmApiPreset(name) {
        return {
            ...createEmptyLlmApiPreset(),
            id: createLlmApiPresetId(),
            name,
        };
    }

    function renameCurrentLlmApiPreset(root) {
        const presetId = getLlmApiPresetSelect(root)?.value || '';
        const preset = getLlmApiPresets().find((entry) => entry.id === presetId);
        if (preset) openLlmPresetNameDialog(root, preset);
    }

    function openLlmPresetNameDialog(root, renamedPreset = null) {
        const select = getLlmApiPresetSelect(root);
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-api-preset-name-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-api-preset-name-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-api-preset-name-dialog';
        dialog.setAttribute('aria-label', renamedPreset ? '修改 API 配置名称' : '新增 API 预设');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = renamedPreset ? '修改配置名称' : '新增预设';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', renamedPreset ? '关闭修改配置名称' : '关闭新增预设');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const input = document.createElement('input');
        input.className = 'yzm-structure-name-input yzm-api-preset-name-input';
        input.type = 'text';
        input.placeholder = '输入预设名称';
        input.maxLength = 80;
        input.value = renamedPreset?.name || '';

        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions';
        const confirm = createButton('确定', 'yzm-add-table-confirm');
        actions.append(confirm);

        dialog.append(header, input, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        const createPreset = () => {
            const name = String(input.value || '').trim();
            if (!name) {
                input.focus();
                return;
            }
            const presets = getLlmApiPresets();
            if (renamedPreset) {
                const index = presets.findIndex((entry) => entry.id === renamedPreset.id);
                if (index < 0) {
                    closeModal();
                    return;
                }
                presets[index] = { ...presets[index], name };
                saveLlmApiPresets(presets);
                refreshLlmApiPresetSelect(root, select?.value || '');
                closeModal();
                return;
            }
            const nextPreset = createBlankLlmApiPreset(name);
            saveLlmApiPresets([...presets, nextPreset]);
            refreshLlmApiPresetSelect(root, nextPreset.id);
            saveActiveLlmApiPresetId(nextPreset.id);
            if (select) select.value = nextPreset.id;
            applyLlmApiPreset(root, nextPreset);
            closeModal();
        };

        close.onclick = closeModal;
        confirm.onclick = createPreset;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        input.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            createPreset();
        });
        window.setTimeout(() => focusEditorControlOnDesktop(input), 0);
    }

    function saveCurrentLlmApiPreset(root) {
        const preset = readLlmApiForm(root);
        if (!preset?.name) {
            showLlmApiResultDialog(root, '保存失败', '请先新增或选择一个预设。', 'error');
            return;
        }
        const customHeadersResult = YuzukiMemory.LlmClient?.validateCustomHeaders?.(preset.customHeaders);
        if (customHeadersResult && !customHeadersResult.success) {
            showLlmApiResultDialog(root, '保存失败', customHeadersResult.error || '自定义请求头无效。', 'error');
            return;
        }
        if (customHeadersResult?.success) preset.customHeaders = customHeadersResult.normalized;

        const presets = getLlmApiPresets();
        const nextPreset = {
            ...preset,
            id: preset.id || createLlmApiPresetId(),
        };
        const existingIndex = presets.findIndex((entry) => entry.id === nextPreset.id);
        if (existingIndex >= 0) {
            presets[existingIndex] = nextPreset;
        } else {
            presets.push(nextPreset);
        }
        saveLlmApiPresets(presets);
        refreshLlmApiPresetSelect(root, nextPreset.id);
        saveActiveLlmApiPresetId(nextPreset.id);
        applyLlmApiPreset(root, nextPreset);
        showLlmApiResultDialog(root, '保存成功', '', 'success');
    }

    function deleteCurrentLlmApiPreset(root) {
        const select = getLlmApiPresetSelect(root);
        const presetId = select?.value || '';
        if (!presetId) return;
        const presets = saveLlmApiPresets(getLlmApiPresets().filter((preset) => preset.id !== presetId));
        saveLlmApiTaskRoutes(getLlmApiTaskRoutes());
        const nextPreset = presets[0] || createEmptyLlmApiPreset();
        refreshLlmApiPresetSelect(root, nextPreset.id || '');
        saveActiveLlmApiPresetId(nextPreset.id || '');
        applyLlmApiPreset(root, nextPreset);
    }

    function showLlmApiResultDialog(root, titleText, messageText = '', tone = 'success') {
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-api-result-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-api-result-modal';

        const dialog = document.createElement('section');
        dialog.className = `yzm-structure-dialog yzm-api-result-dialog yzm-api-result-${tone} ${messageText ? '' : 'yzm-api-result-compact'}`.trim();
        dialog.setAttribute('aria-label', titleText);

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title yzm-api-result-title';
        title.append(createIconNode(tone === 'success' ? 'fa-regular fa-circle-check' : 'fa-solid fa-triangle-exclamation', ''), document.createTextNode(titleText));

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭测试结果');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const confirm = createButton('确定', 'yzm-add-table-confirm');

        header.append(title, close);
        dialog.append(header);
        if (messageText) {
            const body = document.createElement('pre');
            body.className = 'yzm-api-result-message';
            body.textContent = messageText;
            dialog.appendChild(body);
        }
        dialog.appendChild(confirm);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        confirm.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
    }

    async function testLlmConnection(root, button) {
        const preset = readLlmApiForm(root);
        if (!YuzukiMemory.LlmClient) {
            showLlmApiResultDialog(root, '测试失败', 'LLM 客户端模块尚未加载。', 'error');
            return;
        }

        const label = button?.querySelector?.('span');
        const previousLabel = label?.textContent || '';
        if (button) {
            button.disabled = true;
            button.classList.add('yzm-api-button-loading');
        }
        if (label) label.textContent = '测试中...';
        try {
            const result = preset.mode === 'custom'
                ? await YuzukiMemory.LlmClient.testCustomConnection(preset)
                : await YuzukiMemory.LlmClient.testTavernConnection();
            if (!result?.success) {
                const errorText = result?.error || '测试失败';
                showLlmApiResultDialog(root, '测试失败', errorText, 'error');
                return;
            }
            showLlmApiResultDialog(root, '测试成功', '', 'success');
        } catch (error) {
            const errorText = String(error?.message || error || '测试失败');
            showLlmApiResultDialog(root, '测试失败', errorText, 'error');
        } finally {
            if (button) {
                button.disabled = false;
                button.classList.remove('yzm-api-button-loading');
            }
            if (label) label.textContent = previousLabel || '测试连接';
        }
    }

    async function fetchLlmModels(root, button) {
        const preset = readLlmApiForm(root);
        if (preset.mode !== 'custom') {
            showLlmApiResultDialog(root, '拉取失败', '模型列表仅用于独立 API。使用酒馆 API 时请在酒馆设置里管理模型。', 'error');
            return;
        }
        if (!YuzukiMemory.LlmClient?.fetchCustomModels) {
            showLlmApiResultDialog(root, '拉取失败', 'LLM 客户端模块尚未加载。', 'error');
            return;
        }

        const label = button?.querySelector?.('span');
        const previousLabel = label?.textContent || '';
        if (button) {
            button.disabled = true;
            button.classList.add('yzm-api-button-loading');
        }
        if (label) label.textContent = '拉取中...';
        try {
            const result = await YuzukiMemory.LlmClient.fetchCustomModels(preset);
            if (!result?.success) {
                showLlmApiResultDialog(root, '拉取失败', result?.error || '无法获取模型列表。', 'error');
                return;
            }
            showLlmModelSelectDialog(root, result.models || []);
        } catch (error) {
            showLlmApiResultDialog(root, '拉取失败', String(error?.message || error || '无法获取模型列表。'), 'error');
        } finally {
            if (button) {
                button.disabled = false;
                button.classList.remove('yzm-api-button-loading');
            }
            if (label) label.textContent = previousLabel || '拉取模型列表';
        }
    }

    function showLlmModelSelectDialog(root, models, targetField = 'model') {
        const modelList = Array.isArray(models) ? models.filter((model) => model?.id) : [];
        if (!modelList.length) {
            showLlmApiResultDialog(root, '拉取失败', '未找到可用模型。', 'error');
            return;
        }

        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-api-model-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-api-model-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-api-model-dialog';
        dialog.setAttribute('aria-label', '选择模型');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = `选择模型（${modelList.length}）`;

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭模型列表');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const list = document.createElement('div');
        list.className = 'yzm-api-model-list';
        modelList.forEach((model) => {
            const button = createButton('', 'yzm-api-model-item');
            button.dataset.yzmModelId = model.id;
            const displayName = String(model.name || model.id || '').trim();
            const modelId = String(model.id || '').trim();
            const name = document.createElement('strong');
            name.textContent = displayName;
            button.appendChild(name);
            if (modelId && modelId !== displayName) {
                const id = document.createElement('small');
                id.textContent = modelId;
                button.appendChild(id);
            }
            list.appendChild(button);
        });

        header.append(title, close);
        dialog.append(header, list);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => {
            event.stopPropagation();
            const target = event.target instanceof Element ? event.target : null;
            const item = target?.closest?.('[data-yzm-model-id]');
            if (!item) return;
            setApiFieldValue(root, targetField, item.dataset.yzmModelId || '');
            if (targetField === 'embeddingModel') saveEmbeddingSettingsFromForm(root, false);
            closeModal();
        });
    }

    async function testEmbeddingConnection(root, button) {
        if (!YuzukiMemory.EmbeddingClient?.testConnection) {
            showLlmApiResultDialog(root, '测试失败', '向量化客户端模块尚未加载。', 'error');
            return;
        }

        const settings = readEmbeddingApiForm(root);
        const label = button?.querySelector?.('span');
        const previousLabel = label?.textContent || '';
        if (button) {
            button.disabled = true;
            button.classList.add('yzm-api-button-loading');
        }
        if (label) label.textContent = '测试中...';
        try {
            const result = await YuzukiMemory.EmbeddingClient.testConnection(settings);
            if (!result?.success) {
                showLlmApiResultDialog(root, '测试失败', result?.error || '测试失败', 'error');
                return;
            }
            saveEmbeddingSettingsFromForm(root, false);
            const dimension = Math.max(0, Math.round(Number(result.dimension) || 0));
            showLlmApiResultDialog(root, '测试成功', dimension ? `向量维度：${dimension} 维` : '连接成功，但未解析到向量维度。', 'success');
        } catch (error) {
            showLlmApiResultDialog(root, '测试失败', String(error?.message || error || '测试失败'), 'error');
        } finally {
            if (button) {
                button.disabled = false;
                button.classList.remove('yzm-api-button-loading');
            }
            if (label) label.textContent = previousLabel || '测试连接';
        }
    }

    async function fetchEmbeddingModels(root, button) {
        if (!YuzukiMemory.EmbeddingClient?.fetchModels) {
            showLlmApiResultDialog(root, '拉取失败', '向量化客户端模块尚未加载。', 'error');
            return;
        }

        const settings = readEmbeddingApiForm(root);
        const label = button?.querySelector?.('span');
        const previousLabel = label?.textContent || '';
        if (button) {
            button.disabled = true;
            button.classList.add('yzm-api-button-loading');
        }
        if (label) label.textContent = '拉取中...';
        try {
            const result = await YuzukiMemory.EmbeddingClient.fetchModels(settings);
            if (!result?.success) {
                showLlmApiResultDialog(root, '拉取失败', result?.error || '无法获取模型列表。', 'error');
                return;
            }
            showLlmModelSelectDialog(root, result.models || [], 'embeddingModel');
        } catch (error) {
            showLlmApiResultDialog(root, '拉取失败', String(error?.message || error || '无法获取模型列表。'), 'error');
        } finally {
            if (button) {
                button.disabled = false;
                button.classList.remove('yzm-api-button-loading');
            }
            if (label) label.textContent = previousLabel || '拉取模型';
        }
    }

    async function testRerankConnection(root, button) {
        if (!YuzukiMemory.RerankClient?.testConnection) {
            showLlmApiResultDialog(root, '测试失败', 'Rerank 客户端模块尚未加载。', 'error');
            return;
        }

        const settings = readRerankApiForm(root);
        const label = button?.querySelector?.('span');
        const previousLabel = label?.textContent || '';
        if (button) {
            button.disabled = true;
            button.classList.add('yzm-api-button-loading');
        }
        if (label) label.textContent = '测试中...';
        try {
            const result = await YuzukiMemory.RerankClient.testConnection(settings);
            if (!result?.success) {
                showLlmApiResultDialog(root, '测试失败', result?.error || '测试失败', 'error');
                return;
            }
            saveRerankSettingsFromForm(root, false);
            showLlmApiResultDialog(root, '测试成功', '', 'success');
        } catch (error) {
            showLlmApiResultDialog(root, '测试失败', String(error?.message || error || '测试失败'), 'error');
        } finally {
            if (button) {
                button.disabled = false;
                button.classList.remove('yzm-api-button-loading');
            }
            if (label) label.textContent = previousLabel || '测试连接';
        }
    }

    async function fetchRerankModels(root, button) {
        if (!YuzukiMemory.RerankClient?.fetchModels) {
            showLlmApiResultDialog(root, '拉取失败', 'Rerank 客户端模块尚未加载。', 'error');
            return;
        }

        const settings = readRerankApiForm(root);
        const label = button?.querySelector?.('span');
        const previousLabel = label?.textContent || '';
        if (button) {
            button.disabled = true;
            button.classList.add('yzm-api-button-loading');
        }
        if (label) label.textContent = '拉取中...';
        try {
            const result = await YuzukiMemory.RerankClient.fetchModels(settings);
            if (!result?.success) {
                showLlmApiResultDialog(root, '拉取失败', result?.error || '无法获取模型列表。', 'error');
                return;
            }
            showLlmModelSelectDialog(root, result.models || [], 'rerankModel');
        } catch (error) {
            showLlmApiResultDialog(root, '拉取失败', String(error?.message || error || '无法获取模型列表。'), 'error');
        } finally {
            if (button) {
                button.disabled = false;
                button.classList.remove('yzm-api-button-loading');
            }
            if (label) label.textContent = previousLabel || '拉取模型';
        }
    }

    function getRequestProbeData() {
        if (requestProbeSource === 'storyDirector') {
            return YuzukiMemory.RequestProbe?.getLastStoryDirectorRequestData?.() || null;
        }
        return YuzukiMemory.RequestProbe?.getLatestRequestData?.()
            || YuzukiMemory.RequestProbe?.getLastRequestData?.()
            || YuzukiMemory.RequestProbe?.getLastPreviewRequestData?.()
            || null;
    }

    function formatRequestProbeTime(timestamp) {
        if (!timestamp) return '暂无';
        const date = new Date(timestamp);
        if (Number.isNaN(date.getTime())) return '暂无';
        return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    }

    function getProbeRoleMeta(message) {
        const role = String(message?.role || '').toLowerCase();
        if (message?.flags?.agentToolCall) return { label: message.name || 'AGENT 工具调用', className: 'yzm-probe-role-agent-call', icon: 'fa-solid fa-wand-magic-sparkles' };
        if (message?.flags?.agentToolResult) return { label: message.name || '工具返回', className: 'yzm-probe-role-agent-result', icon: 'fa-solid fa-toolbox' };
        if (message?.flags?.agentToolSchema) return { label: message.name || '可用工具定义', className: 'yzm-probe-role-agent-schema', icon: 'fa-solid fa-screwdriver-wrench' };
        if (message?.flags?.vector) return { label: message.name || 'SYSTEM (向量化)', className: 'yzm-probe-role-vector', icon: 'fa-solid fa-diagram-project' };
        if (message?.flags?.memory) {
            const memoryName = String(message.name || 'MEMORY').replace(/^SYSTEM\s*/i, '').trim();
            if (role === 'assistant' || role === 'model') return { label: `ASSISTANT ${memoryName}`.trim(), className: 'yzm-probe-role-assistant', icon: 'fa-solid fa-circle-check' };
            if (role === 'user') return { label: `USER ${memoryName}`.trim(), className: 'yzm-probe-role-user', icon: 'fa-solid fa-user' };
            return { label: message.name || 'MEMORY', className: 'yzm-probe-role-memory', icon: 'fa-solid fa-table-cells-large' };
        }
        if (message?.flags?.prompt) return { label: message.name || 'PROMPT', className: 'yzm-probe-role-prompt', icon: 'fa-solid fa-thumbtack' };
        if (message?.flags?.phone) return { label: message.name || 'SYSTEM (小手机)', className: 'yzm-probe-role-phone', icon: 'fa-solid fa-mobile-screen-button' };
        if (role === 'user') return { label: 'USER', className: 'yzm-probe-role-user', icon: 'fa-solid fa-user' };
        if (role === 'assistant' || role === 'model') return { label: 'ASSISTANT', className: 'yzm-probe-role-assistant', icon: 'fa-solid fa-circle-check' };
        if (role === 'system') return { label: message.name || 'SYSTEM', className: 'yzm-probe-role-system', icon: 'fa-solid fa-gear' };
        return { label: role ? role.toUpperCase() : 'MESSAGE', className: 'yzm-probe-role-default', icon: 'fa-regular fa-message' };
    }

    function createRequestProbePanel() {
        const data = getRequestProbeData();
        const panel = document.createElement('section');
        panel.className = 'yzm-request-probe-panel';
        panel.append(createRequestProbeSourceTabs(), createRequestProbeHeader(data));

        if (!data?.messages?.length) {
            panel.appendChild(createRequestProbeEmpty(requestProbeSource === 'storyDirector'));
            return panel;
        }

        panel.append(createRequestProbeSearch(), createRequestProbeList(data.messages));
        return panel;
    }

    function createRequestProbeHeader(data) {
        const header = document.createElement('div');
        header.className = 'yzm-request-probe-header';
        const titleWrap = document.createElement('div');
        titleWrap.className = 'yzm-request-probe-title';
        const title = document.createElement('div');
        const isDirector = data?.storyDirector === true || requestProbeSource === 'storyDirector';
        title.append(
            createIconNode(isDirector ? 'fa-solid fa-clapperboard' : 'fa-solid fa-list-check', ''),
            document.createTextNode(isDirector ? '剧情导演 Agent 请求' : 'API 请求查看器'),
        );
        const desc = document.createElement('span');
        desc.textContent = isDirector && data
            ? `第 ${data.agentTurn || 1}/2 轮：${data.agentTurn === 2 ? '复核定稿' : '核验与起草'}。显示完整上下文；复核轮包含第一轮草案。`
            : data?.preparedTask
            ? '插件任务发送前构造的请求快照，不代表酒馆后端已接收或上游已成功返回。'
            : data?.preview
            ? '仅捕获到发送前预览，最终 API 请求体尚未被插件捕获。'
            : (data?.downstreamFinal
                ? '查看所有下游插件处理后交给网络层的最终请求内容。'
                : '查看最近捕获的模型请求内容，每条消息默认折叠。');
        titleWrap.append(title, desc);
        const refresh = createIconButton('刷新', 'fa-solid fa-rotate', 'yzm-api-button yzm-request-probe-refresh');
        header.append(titleWrap, refresh);

        const stats = document.createElement('div');
        stats.className = 'yzm-request-probe-stats';
        stats.append(
            createRequestProbeStat(
                'Total Tokens',
                data?.tokensEstimated ? `≈${data?.totalTokens || 0}` : (data?.totalTokens || 0),
                'fa-solid fa-coins'
            ),
            createRequestProbeStat('Messages', `${data?.messages?.length || 0} 条`, 'fa-regular fa-message'),
            isDirector
                ? createRequestProbeStat('Agent 轮次', `第 ${data?.agentTurn || 0} 轮`, 'fa-solid fa-rotate')
                : createRequestProbeStat('最近捕获于', formatRequestProbeTime(data?.timestamp), 'fa-regular fa-clock')
        );

        const wrap = document.createElement('div');
        wrap.className = 'yzm-request-probe-top';
        wrap.append(header, stats);
        return wrap;
    }

    function createRequestProbeStat(labelText, value, iconClassName) {
        const stat = document.createElement('div');
        stat.className = 'yzm-request-probe-stat';
        stat.append(createIconNode(iconClassName, ''), createRequestProbeStatText(labelText, value));
        return stat;
    }

    function createRequestProbeStatText(labelText, value) {
        const text = document.createElement('div');
        const label = document.createElement('span');
        label.textContent = labelText;
        const strong = document.createElement('strong');
        strong.textContent = String(value);
        text.append(label, strong);
        return text;
    }

    function createRequestProbeSearch() {
        const wrap = document.createElement('label');
        wrap.className = 'yzm-request-probe-search';
        const jump = createButton('', 'yzm-request-probe-search-jump');
        jump.dataset.yzmRequestProbeJump = 'true';
        jump.setAttribute('aria-label', '定位关键词');
        jump.appendChild(createIconNode('fa-solid fa-magnifying-glass', ''));
        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = '搜索消息内容...';
        input.dataset.yzmRequestProbeSearch = 'true';
        input.value = requestProbeSearchQuery;
        input.autocomplete = 'off';
        input.setAttribute('autocorrect', 'off');
        input.autocapitalize = 'off';
        input.spellcheck = false;
        wrap.append(jump, input);
        return wrap;
    }

    function createRequestProbeList(messages) {
        const list = document.createElement('div');
        list.className = 'yzm-request-probe-list';
        messages.forEach((message, index) => {
            list.appendChild(createRequestProbeItem(message, index));
        });
        return list;
    }

    function createRequestProbeItem(message, index) {
        const item = document.createElement('details');
        item.className = 'yzm-request-probe-item';
        item.dataset.yzmRequestProbeItem = 'true';
        const rawContent = String(message?.content || '');
        const displayContent = typeof message?.displayContent === 'string'
            ? message.displayContent
            : rawContent;
        item.dataset.yzmRequestProbeText = `${displayContent} ${rawContent} ${message?.role || ''} ${message?.name || ''}`.toLowerCase();

        const summary = document.createElement('summary');
        summary.className = 'yzm-request-probe-summary';
        const meta = getProbeRoleMeta(message);
        const left = document.createElement('div');
        left.className = 'yzm-request-probe-message-meta';
        const indexNode = document.createElement('span');
        indexNode.className = 'yzm-request-probe-index';
        indexNode.textContent = `#${index}`;
        const role = document.createElement('span');
        role.className = `yzm-request-probe-role ${meta.className}`;
        role.append(createIconNode(meta.icon, ''), document.createTextNode(meta.label));
        const preview = document.createElement('span');
        preview.className = 'yzm-request-probe-preview';
        preview.textContent = displayContent || '空消息';
        left.append(indexNode, role, preview);
        const tokens = document.createElement('span');
        tokens.className = 'yzm-request-probe-token';
        tokens.textContent = `${message?.tokensEstimated ? '≈' : ''}${message?.tokens || 0} TK`;
        summary.append(left, tokens);

        const content = document.createElement('pre');
        content.className = 'yzm-request-probe-content';
        content.textContent = displayContent;
        item.append(summary, content);
        return item;
    }

    function createRequestProbeEmpty(isDirector = false) {
        const empty = document.createElement('div');
        empty.className = 'yzm-request-probe-empty';
        empty.append(
            createIconNode(isDirector ? 'fa-solid fa-clapperboard' : 'fa-regular fa-message', ''),
            document.createTextNode(isDirector
                ? '暂无导演请求。等待下一次助手正文完成后，导演会在后台生成记录。'
                : '暂无记录。发送一条消息后，这里会显示最后一次 API 请求内容。'),
        );
        return empty;
    }

    function filterRequestProbeItems(root, query) {
        const keyword = String(query || '').trim().toLowerCase();
        resetRequestProbeJumpState(root, keyword);
        clearRequestProbeHighlights(root);
        root.querySelectorAll('[data-yzm-request-probe-item]').forEach((item) => {
            const matched = !keyword || String(item.dataset.yzmRequestProbeText || '').includes(keyword);
            item.hidden = !matched;
        });
    }

    function resetRequestProbeJumpState(root, keyword = '') {
        const panel = root.querySelector('.yzm-request-probe-panel');
        if (!panel) return;
        panel.dataset.yzmProbeJumpKeyword = keyword;
        panel.dataset.yzmProbeJumpItem = '0';
        panel.dataset.yzmProbeJumpMatch = '0';
    }

    function clearRequestProbeHighlights(root) {
        root.querySelectorAll('.yzm-request-probe-highlight').forEach((mark) => {
            mark.replaceWith(document.createTextNode(mark.textContent || ''));
        });
    }

    function resetSummarySearchJumpState(root, keyword = '') {
        const view = root.querySelector('.yzm-summary-view');
        if (!view) return;
        view.dataset.yzmSummaryJumpKeyword = String(keyword || '').trim().toLowerCase();
        view.dataset.yzmSummaryJumpMatch = '0';
    }

    function clearSummarySearchHighlights(root) {
        root.querySelectorAll('.yzm-summary-search-highlight').forEach((mark) => {
            const parent = mark.parentNode;
            mark.replaceWith(document.createTextNode(mark.textContent || ''));
            parent?.normalize?.();
        });
    }

    function getSummarySearchMatches(view, keyword) {
        const normalizedKeyword = String(keyword || '').trim().toLowerCase();
        if (!view || !normalizedKeyword) return [];

        const matches = [];
        const targets = view.querySelectorAll([
            '.yzm-summary-title',
            '.yzm-summary-meta-chip',
            '.yzm-summary-segment-header',
            '.yzm-summary-timeline-date',
            '.yzm-summary-timeline-time',
            '.yzm-summary-timeline-event',
            '.yzm-summary-text-body',
        ].join(', '));
        targets.forEach((target) => {
            const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
            let textNode = walker.nextNode();
            while (textNode) {
                const text = textNode.textContent || '';
                getRequestProbeMatches(text, normalizedKeyword).forEach((match) => {
                    matches.push({ node: textNode, index: match.index, length: match.length });
                });
                textNode = walker.nextNode();
            }
        });
        return matches;
    }

    function highlightSummarySearchMatch(match) {
        if (!match?.node) return false;
        const range = document.createRange();
        range.setStart(match.node, match.index);
        range.setEnd(match.node, match.index + match.length);
        const mark = document.createElement('mark');
        mark.className = 'yzm-summary-search-highlight';
        range.surroundContents(mark);
        mark.scrollIntoView({ block: 'center', inline: 'nearest' });
        return true;
    }

    function jumpToSummaryKeyword(root) {
        const input = root.querySelector('.yzm-primary-search .yzm-search-input');
        const keyword = String(input?.value || '').trim();
        const view = root.querySelector('.yzm-summary-view');
        if (!keyword || !view) return false;

        clearSummarySearchHighlights(root);
        const normalizedKeyword = keyword.toLowerCase();
        if (view.dataset.yzmSummaryJumpKeyword !== normalizedKeyword) {
            resetSummarySearchJumpState(root, normalizedKeyword);
        }

        const matches = getSummarySearchMatches(view, normalizedKeyword);
        if (!matches.length) {
            view.dataset.yzmSummaryJumpMatch = '0';
            return false;
        }

        const cursor = Number(view.dataset.yzmSummaryJumpMatch || 0) % matches.length;
        if (!highlightSummarySearchMatch(matches[cursor])) return false;
        view.dataset.yzmSummaryJumpMatch = String((cursor + 1) % matches.length);
        return true;
    }

    function jumpToRequestProbeKeyword(root) {
        const input = root.querySelector('[data-yzm-request-probe-search]');
        const keyword = String(input?.value || '').trim();
        if (!keyword) return;
        clearRequestProbeHighlights(root);

        const panel = root.querySelector('.yzm-request-probe-panel');
        if (!panel) return;
        const normalizedKeyword = keyword.toLowerCase();
        if (panel.dataset.yzmProbeJumpKeyword !== normalizedKeyword) {
            resetRequestProbeJumpState(root, normalizedKeyword);
        }

        const items = [...root.querySelectorAll('[data-yzm-request-probe-item]:not([hidden])')]
            .filter((item) => String(item.dataset.yzmRequestProbeText || '').includes(normalizedKeyword));
        if (!items.length) return;

        let itemCursor = Number(panel.dataset.yzmProbeJumpItem || 0);
        let matchCursor = Number(panel.dataset.yzmProbeJumpMatch || 0);
        for (let tries = 0; tries < items.length; tries++) {
            const item = items[itemCursor % items.length];
            const content = item.querySelector('.yzm-request-probe-content');
            if (!content) {
                itemCursor++;
                matchCursor = 0;
                continue;
            }

            content.normalize();
            const matches = getRequestProbeMatches(content.textContent || '', normalizedKeyword);
            if (!matches.length) {
                itemCursor++;
                matchCursor = 0;
                continue;
            }

            const match = matches[matchCursor % matches.length];
            root.querySelectorAll('[data-yzm-request-probe-item][open]').forEach((node) => {
                if (node !== item) node.open = false;
            });
            item.open = true;
            highlightRequestProbeMatch(content, match.index, match.length);
            panel.dataset.yzmProbeJumpItem = String(matchCursor + 1 >= matches.length ? (itemCursor + 1) % items.length : itemCursor % items.length);
            panel.dataset.yzmProbeJumpMatch = String(matchCursor + 1 >= matches.length ? 0 : matchCursor + 1);
            return;
        }
    }

    function getRequestProbeMatches(text, keyword) {
        const matches = [];
        if (!text || !keyword) return matches;
        const lowerText = text.toLowerCase();
        let start = 0;
        while (start < lowerText.length) {
            const index = lowerText.indexOf(keyword, start);
            if (index < 0) break;
            matches.push({ index, length: keyword.length });
            start = index + keyword.length;
        }
        return matches;
    }

    function highlightRequestProbeMatch(content, index, length) {
        const textNode = [...content.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
        if (!textNode) return;
        const range = document.createRange();
        range.setStart(textNode, index);
        range.setEnd(textNode, index + length);
        const mark = document.createElement('mark');
        mark.className = 'yzm-request-probe-highlight';
        range.surroundContents(mark);
        mark.scrollIntoView({ block: 'center', inline: 'nearest' });
    }

    function getLogViewerLogs() {
        return YuzukiMemory.LogViewer?.getLogs?.() || [];
    }

    function formatLogViewerTime(timestamp) {
        if (!timestamp) return '暂无';
        const date = new Date(timestamp);
        if (Number.isNaN(date.getTime())) return '暂无';
        return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    }

    function createLogViewerPanel() {
        const logs = getLogViewerLogs().slice().reverse();
        const summary = YuzukiMemory.LogViewer?.getSummary?.() || { total: 0, debug: 0, info: 0, warn: 0, error: 0, latest: 0 };
        const panel = document.createElement('section');
        panel.className = 'yzm-log-viewer-panel';
        panel.append(createLogViewerHeader(summary), createLogViewerToolbar());
        if (!logs.length) {
            panel.appendChild(createLogViewerEmpty());
            return panel;
        }
        panel.appendChild(createLogViewerList(logs));
        return panel;
    }

    function createLogViewerHeader(summary) {
        const top = document.createElement('div');
        top.className = 'yzm-log-viewer-top';
        const header = document.createElement('div');
        header.className = 'yzm-log-viewer-header';
        const titleWrap = document.createElement('div');
        titleWrap.className = 'yzm-log-viewer-title';
        const title = document.createElement('div');
        title.append(createIconNode('fa-regular fa-file-lines', ''), document.createTextNode('日志查看器'));
        const desc = document.createElement('span');
        desc.textContent = '查看控制台日志、浏览器报错和异常，方便移动端排查问题。';
        titleWrap.append(title, desc);
        const refresh = createIconButton('刷新', 'fa-solid fa-rotate', 'yzm-api-button yzm-log-viewer-refresh');
        header.append(titleWrap, refresh);

        const stats = document.createElement('div');
        stats.className = 'yzm-log-viewer-stats';
        stats.append(
            createLogViewerStat('日志总数', `${summary.total || 0} 条`, 'fa-solid fa-layer-group', '', 'all'),
            createLogViewerStat('错误', `${summary.error || 0} 条`, 'fa-solid fa-circle-exclamation', 'yzm-log-viewer-stat-error', 'error'),
            createLogViewerStat('警告', `${summary.warn || 0} 条`, 'fa-solid fa-triangle-exclamation', 'yzm-log-viewer-stat-warn', 'warn'),
            createLogViewerStat('最近更新', formatLogViewerTime(summary.latest), 'fa-regular fa-clock')
        );
        top.append(header, stats);
        return top;
    }

    function createLogViewerStat(labelText, value, iconClassName, extraClassName = '', filterLevel = '') {
        const stat = document.createElement('div');
        stat.className = `yzm-log-viewer-stat ${extraClassName} ${filterLevel === 'all' ? 'yzm-log-stat-active' : ''}`.trim();
        if (filterLevel) {
            stat.dataset.yzmLogLevel = filterLevel;
            stat.tabIndex = 0;
            stat.role = 'button';
        }
        stat.append(createIconNode(iconClassName, ''), createRequestProbeStatText(labelText, value));
        return stat;
    }

    function createLogViewerToolbar() {
        const toolbar = document.createElement('div');
        toolbar.className = 'yzm-log-viewer-toolbar';
        const search = document.createElement('label');
        search.className = 'yzm-log-viewer-search';
        search.append(createIconNode('fa-solid fa-magnifying-glass', ''));
        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = '搜索日志内容、模块或关键词...';
        input.dataset.yzmLogViewerSearch = 'true';
        input.autocomplete = 'off';
        input.setAttribute('autocorrect', 'off');
        input.autocapitalize = 'off';
        input.spellcheck = false;
        search.appendChild(input);
        toolbar.append(search, createIconButton('复制', 'fa-regular fa-copy', 'yzm-api-button yzm-log-viewer-copy'), createIconButton('清空', 'fa-regular fa-trash-can', 'yzm-api-button yzm-log-viewer-clear'));
        return toolbar;
    }

    function createLogViewerList(logs) {
        const list = document.createElement('div');
        list.className = 'yzm-log-viewer-list';
        logs.forEach((entry) => list.appendChild(createLogViewerItem(entry)));
        return list;
    }

    function createLogViewerItem(entry) {
        const item = document.createElement('details');
        item.className = `yzm-log-viewer-item yzm-log-viewer-item-${entry.level}`;
        item.dataset.yzmLogItem = 'true';
        item.dataset.yzmLogLevelValue = entry.level;
        item.dataset.yzmLogSearchText = `${entry.level} ${entry.source || ''} ${entry.message || ''}`.toLowerCase();
        const summary = document.createElement('summary');
        summary.className = 'yzm-log-viewer-summary';
        const meta = document.createElement('div');
        meta.className = 'yzm-log-viewer-meta';
        const level = document.createElement('span');
        level.className = `yzm-log-level yzm-log-level-${entry.level}`;
        level.append(createIconNode(getLogViewerLevelIcon(entry.level), ''), document.createTextNode(entry.level.toUpperCase()));
        const source = document.createElement('span');
        source.className = 'yzm-log-source';
        source.textContent = entry.source || 'runtime';
        const preview = document.createElement('span');
        preview.className = 'yzm-log-preview';
        preview.textContent = entry.message || '';
        meta.append(level, source, preview);
        const time = document.createElement('span');
        time.className = 'yzm-log-time';
        time.textContent = formatLogViewerTime(entry.timestamp);
        summary.append(meta, time);
        const content = document.createElement('pre');
        content.className = 'yzm-log-content';
        content.textContent = entry.message || '';
        item.append(summary, content);
        return item;
    }

    function getLogViewerLevelIcon(level) {
        if (level === 'error') return 'fa-solid fa-circle-exclamation';
        if (level === 'warn') return 'fa-solid fa-triangle-exclamation';
        if (level === 'debug') return 'fa-solid fa-code';
        return 'fa-solid fa-circle-info';
    }

    function createLogViewerEmpty() {
        const empty = document.createElement('div');
        empty.className = 'yzm-log-viewer-empty';
        empty.append(createIconNode('fa-regular fa-file-lines', ''), document.createTextNode('暂无日志。出现控制台输出、浏览器错误或未处理异常后，这里会显示记录。'));
        return empty;
    }

    function getLogViewerFilterState(root) {
        const keyword = String(root.querySelector('[data-yzm-log-viewer-search]')?.value || '').trim().toLowerCase();
        const activeLevel = root.querySelector('.yzm-log-stat-active')?.dataset.yzmLogLevel || 'all';
        return { keyword, activeLevel };
    }

    function isLogViewerItemMatched(item, state) {
        const levelMatched = state.activeLevel === 'all' || item.dataset.yzmLogLevelValue === state.activeLevel;
        const keywordMatched = !state.keyword || String(item.dataset.yzmLogSearchText || '').includes(state.keyword);
        return levelMatched && keywordMatched;
    }

    function filterLogViewerItems(root) {
        const state = getLogViewerFilterState(root);
        root.querySelectorAll('[data-yzm-log-item]').forEach((item) => {
            item.hidden = !isLogViewerItemMatched(item, state);
        });
    }

    function buildLogViewerCopyText(root) {
        const state = getLogViewerFilterState(root);
        const lines = [...root.querySelectorAll('[data-yzm-log-item]')]
            .filter((item) => isLogViewerItemMatched(item, state))
            .map((item) => {
                const level = item.dataset.yzmLogLevelValue || 'info';
                const time = item.querySelector('.yzm-log-time')?.textContent || '';
                const source = item.querySelector('.yzm-log-source')?.textContent || '';
                const message = item.querySelector('.yzm-log-content')?.textContent || '';
                return `[${time}] [${level.toUpperCase()}] [${source}]\n${message}`;
            });
        return lines.join('\n\n');
    }

    async function writeTextToClipboard(text) {
        if (!text) return false;
        if (navigator.clipboard?.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (error) {
                // Fall through to textarea copy for mobile WebView / non-secure contexts.
            }
        }

        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        textarea.style.top = '0';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);
        try {
            return document.execCommand('copy');
        } catch (error) {
            return false;
        } finally {
            textarea.blur();
            textarea.remove();
        }
    }

    async function copyLogViewerLogs(root, button) {
        const ok = await writeTextToClipboard(buildLogViewerCopyText(root));
        if (!button) return;
        const originalTitle = button.title || '复制';
        button.title = ok ? '已复制' : '复制失败';
        button.classList.toggle('yzm-api-button-success', ok);
        button.classList.toggle('yzm-api-button-danger', !ok);
        setTimeout(() => {
            button.title = originalTitle;
            button.classList.remove('yzm-api-button-success', 'yzm-api-button-danger');
        }, 1200);
    }

    function clearLogViewerLogs(root) {
        YuzukiMemory.LogViewer?.clearLogs?.();
        renderConfigWorkspace(root);
    }

    function createPluginConfigPanel() {
        const settings = getPluginSettings();
        const card = document.createElement('section');
        card.className = 'yzm-config-card yzm-plugin-config-card';
        const directorIntervalControl = document.createElement('label');
        directorIntervalControl.className = 'yzm-story-director-interval-control';
        directorIntervalControl.dataset.yzmStoryDirectorIntervalControl = 'true';
        directorIntervalControl.hidden = !getStoryDirectorEnabled();
        directorIntervalControl.append(createStoryDirectorIntervalInput(), document.createTextNode('轮'));
        const directorControls = createPluginConfigInlineControls(
            directorIntervalControl,
            createConfigSwitch(getStoryDirectorEnabled(), 'storyDirectorEnabled')
        );
        directorControls.classList.add('yzm-story-director-config-controls');
        const directorRow = createPluginConfigRow('自动剧情规划', '', 'fa-solid fa-clapperboard', directorControls);
        directorRow.querySelector('.yzm-plugin-config-title > span')?.remove();
        const directorHeading = directorRow.querySelector('.yzm-plugin-config-title > div');
        directorHeading.classList.add('yzm-story-director-config-title');
        const directorHelp = document.createElement('div');
        directorHelp.className = 'yzm-story-director-config-help';
        directorHelp.hidden = true;
        directorHelp.textContent = '每完成 N 轮对话自动规划一次，最少 1 轮。用户发言与 AI 回复算一轮，AI 开场白不计入。每次规划调用 2 次 API。间隔全局共享，开关按会话保存。关闭后可手动规划。';
        const directorInfo = document.createElement('button');
        directorInfo.type = 'button';
        directorInfo.className = 'yzm-plugin-config-update-notice';
        directorInfo.title = '剧情规划说明';
        directorInfo.setAttribute('aria-label', '查看剧情规划说明');
        directorInfo.setAttribute('aria-expanded', 'false');
        directorInfo.appendChild(createIconNode('fa-solid fa-circle-info', ''));
        directorInfo.addEventListener('click', (event) => {
            event.stopPropagation();
            directorHelp.hidden = !directorHelp.hidden;
            directorInfo.setAttribute('aria-expanded', String(!directorHelp.hidden));
        });
        directorHeading.appendChild(directorInfo);
        directorRow.appendChild(directorHelp);

        card.append(
            createPluginConfigHeader(),
            createPluginConfigRow('注入记忆', '将表格内容及总结内容注入正文请求中。', 'fa-solid fa-table-cells-large', createConfigSwitch(settings.injectMemoryTable, 'injectMemoryTable')),
            createPluginConfigRow('注入向量化记忆', '启用向量化功能，并将召回的记忆注入请求中。', 'fa-solid fa-diagram-project', createConfigSwitch(settings.injectVectorMemory, 'injectVectorMemory')),
            directorRow,
            createPluginConfigRow('智能计算联动', '勾选后，当手动填写隐藏楼层/小总结构层处时，自动帮助填写其他楼层数值合理化', 'fa-solid fa-bolt', createConfigSwitch(settings.smartCalculationLinkage, 'smartCalculationLinkage')),
            createPluginConfigRow('悬浮入口', '开启后显示全局悬浮图标；单击打开记忆，双击打开角色图谱，长按查看当前最新导演卡。图标样式和拖动位置都会记住。', 'fa-solid fa-compass', createConfigSwitch(settings.enableFloatingIcon, 'enableFloatingIcon'), createFloatingIconStylePicker(settings.floatingIconStyle)),
            createPluginConfigRow('隐藏楼层', '保留楼层数量', 'fa-solid fa-eye-slash', createPluginConfigInlineControls(createConfigNumberInput(settings.hiddenFloorCount, 'hiddenFloorCount'), createConfigSwitch(settings.hideFloorsEnabled, 'hideFloorsEnabled'))),
            createPluginConfigRow('首楼常驻', '开启后，酒馆第 0 楼始终保持显示；仅影响隐藏楼层，不改变填表、总结和优化任务的取材范围。', 'fa-solid fa-thumbtack', createConfigSwitch(settings.keepFirstFloorVisible, 'keepFirstFloorVisible')),
            createPluginConfigRow('任务包含角色卡开场白', '开启后，填表、总结和优化任务会额外注入角色卡的默认开场白；默认关闭，关闭时仅使用任务楼层范围内的实际聊天内容。', 'fa-solid fa-message', createConfigSwitch(settings.includeCharacterGreetingInTasks, 'includeCharacterGreetingInTasks')),
            createPluginConfigRow('移动端世界书折叠兼容', '开启后在触屏移动设备使用折叠选择器，修复新版 Chrome 将世界书原生多选框平铺显示的问题；默认关闭。', 'fa-solid fa-layer-group', createConfigSwitch(settings.mobileWorldInfoSelect2Compat, 'mobileWorldInfoSelect2Compat')),
            createTaskWorldbookPanel()
        );
        window.setTimeout(() => refreshTaskWorldbookList(ensureRoot()), 0);
        return card;
    }

    function createFloatingIconStylePicker(selectedStyle) {
        const activeStyle = normalizeFloatingIconStyle(selectedStyle);
        const picker = document.createElement('div');
        picker.className = 'yzm-floating-icon-picker';
        picker.setAttribute('role', 'radiogroup');
        picker.setAttribute('aria-label', '悬浮图标样式');

        const label = document.createElement('div');
        label.className = 'yzm-floating-icon-picker-label';
        label.textContent = '选择悬浮图标';

        const grid = document.createElement('div');
        grid.className = 'yzm-floating-icon-picker-grid';
        FLOATING_ICON_STYLES.forEach((style) => {
            const isActive = style.id === activeStyle;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = isActive
                ? 'yzm-floating-icon-option yzm-floating-icon-option-active'
                : 'yzm-floating-icon-option';
            button.dataset.yzmFloatingIconStyle = style.id;
            button.setAttribute('role', 'radio');
            button.setAttribute('aria-checked', String(isActive));
            button.setAttribute('aria-label', style.label);
            button.title = `选择${style.label}`;

            const preview = document.createElement('span');
            preview.className = 'yzm-floating-icon-option-preview';
            const image = document.createElement('img');
            image.src = new URL(style.file, YuzukiMemory.baseUrl || './').href;
            image.alt = '';
            image.draggable = false;
            image.setAttribute('aria-hidden', 'true');
            preview.appendChild(image);

            const name = document.createElement('span');
            name.className = 'yzm-floating-icon-option-name';
            name.textContent = style.label;
            button.append(preview, name);
            grid.appendChild(button);
        });

        picker.append(label, grid);
        return picker;
    }

    function createPluginConfigHeader() {
        const header = document.createElement('div');
        header.className = 'yzm-plugin-config-header';
        const title = document.createElement('span');
        title.className = 'yzm-plugin-config-header-title';
        title.append(createIconNode('fa-solid fa-gear', ''), document.createTextNode('插件配置'));
        const noticeButton = document.createElement('button');
        noticeButton.type = 'button';
        noticeButton.className = 'yzm-plugin-config-update-notice';
        noticeButton.setAttribute('aria-label', '查看当前版本更新通知');
        noticeButton.title = '查看当前版本更新通知';
        noticeButton.appendChild(createIconNode('fa-solid fa-circle-info', ''));
        noticeButton.dataset.yzmAction = 'showUpdateNotice';
        header.append(title, noticeButton);
        return header;
    }

    function createPluginConfigTitle(title, description) {
        const text = document.createElement('div');
        text.className = 'yzm-plugin-config-title';
        const heading = document.createElement('div');
        heading.textContent = title;
        const desc = document.createElement('span');
        desc.textContent = description;
        text.append(heading, desc);
        return text;
    }

    function createPluginConfigRow(title, description, iconClassName, control, extra = null) {
        const row = document.createElement('div');
        row.className = 'yzm-plugin-config-row';

        const text = createPluginConfigTitle(title, description);
        const body = document.createElement('div');
        body.className = iconClassName ? 'yzm-plugin-config-row-body' : 'yzm-plugin-config-row-body yzm-plugin-config-row-body-no-icon';
        if (iconClassName) body.appendChild(createIconNode(iconClassName, 'yzm-plugin-config-row-icon'));
        body.appendChild(text);

        const action = document.createElement('div');
        action.className = 'yzm-plugin-config-row-action';
        action.appendChild(control);

        row.append(body, action);
        if (extra) row.appendChild(extra);
        return row;
    }

    function createPluginConfigInlineControls(...controls) {
        const wrap = document.createElement('div');
        wrap.className = 'yzm-plugin-config-inline';
        wrap.append(...controls);
        return wrap;
    }

    let taskWorldbookSourcesById = new Map();

    function getTaskWorldbookSelection() {
        return getWorldbookManager()?.getSelectionState?.(getState()) || {
            enabled: false,
            initialized: false,
            ids: [],
            entryIdsBySource: {},
            updatedAt: 0,
        };
    }

    function persistTaskWorldbookSelection(selection) {
        if (!selection) return null;
        const saved = saveState({ force: true, saveOrigin: 'manual' });
        if (!saved) {
            memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
            return null;
        }
        dispatchManualStateUpdated({ source: 'worldbook-selection' });
        return selection;
    }

    function saveTaskWorldbookSelection(nextSelection = {}) {
        const selection = getWorldbookManager()?.applySelectionState?.(getState(), nextSelection) || null;
        return persistTaskWorldbookSelection(selection);
    }

    function saveTaskWorldbookSourceSelection(source, selected) {
        const selection = getWorldbookManager()?.applySourceSelectionState?.(getState(), source, selected) || null;
        return persistTaskWorldbookSelection(selection);
    }

    function saveTaskWorldbookEntrySelection(source, entryIds = []) {
        const selection = getWorldbookManager()?.applySourceEntrySelectionState?.(getState(), source, entryIds) || null;
        return persistTaskWorldbookSelection(selection);
    }

    function applyTaskWorldbookSearch(scope = ensureRoot()) {
        const input = scope?.querySelector?.('[data-yzm-task-worldbook-search-input]');
        const clearButton = scope?.querySelector?.('[data-yzm-task-worldbook-search-clear]');
        const result = scope?.querySelector?.('[data-yzm-task-worldbook-search-result]');
        const list = scope?.querySelector?.('[data-yzm-task-worldbook-list]');
        const manager = getWorldbookManager();
        if (!input || !clearButton || !result || !list || !manager) return;

        const query = String(input.value || '');
        const hasQuery = !!query.trim();
        const rows = Array.from(list.querySelectorAll('.yzm-task-worldbook-item'));
        let visibleCount = 0;
        rows.forEach((row) => {
            const source = taskWorldbookSourcesById.get(String(row.dataset.yzmTaskWorldbookSourceId || ''));
            const matches = !hasQuery || manager.matchesWorldbookSearch?.(source, query) !== false;
            row.hidden = !matches;
            if (matches) visibleCount += 1;
        });

        clearButton.hidden = !hasQuery;
        result.hidden = !hasQuery || rows.length === 0;
        result.textContent = visibleCount > 0
            ? `找到 ${visibleCount} 本世界书`
            : '没有找到匹配的世界书';
    }

    function createTaskWorldbookSearch(enabled) {
        const section = document.createElement('div');
        section.className = 'yzm-task-worldbook-search-section';
        section.dataset.yzmTaskWorldbookSearch = 'true';
        section.hidden = !enabled;

        const search = document.createElement('div');
        search.className = 'yzm-task-worldbook-search';
        search.setAttribute('role', 'search');
        search.appendChild(createIconNode('fa-solid fa-magnifying-glass', 'yzm-task-worldbook-search-icon'));

        const input = document.createElement('input');
        input.className = 'yzm-task-worldbook-search-input';
        input.type = 'search';
        input.placeholder = '搜索世界书名称或内容';
        input.setAttribute('aria-label', '搜索世界书名称或内容');
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.disabled = !enabled;
        input.dataset.yzmTaskWorldbookSearchInput = 'true';

        const clearButton = createButton('', 'yzm-task-worldbook-search-clear');
        clearButton.title = '清除搜索';
        clearButton.setAttribute('aria-label', '清除搜索');
        clearButton.dataset.yzmTaskWorldbookSearchClear = 'true';
        clearButton.hidden = true;
        clearButton.appendChild(createIconNode('fa-solid fa-xmark', ''));

        const result = document.createElement('div');
        result.className = 'yzm-task-worldbook-search-result';
        result.dataset.yzmTaskWorldbookSearchResult = 'true';
        result.setAttribute('aria-live', 'polite');
        result.hidden = true;

        input.addEventListener('input', () => applyTaskWorldbookSearch(section.closest('.yzm-task-worldbook-panel') || section));
        input.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape' || !input.value) return;
            event.stopPropagation();
            input.value = '';
            applyTaskWorldbookSearch(section.closest('.yzm-task-worldbook-panel') || section);
        });
        clearButton.addEventListener('click', () => {
            input.value = '';
            applyTaskWorldbookSearch(section.closest('.yzm-task-worldbook-panel') || section);
            input.focus();
        });

        search.append(input, clearButton);
        section.append(search, result);
        return section;
    }

    function createTaskWorldbookPanel() {
        const selection = getTaskWorldbookSelection();
        const panel = document.createElement('div');
        panel.className = 'yzm-task-worldbook-panel';

        const header = createPluginConfigRow(
            '任务世界书',
            '仅对当前聊天生效。勾选后，手动/自动追溯、总结和优化任务会额外读取下方选中的酒馆世界书。',
            'fa-solid fa-book-atlas',
            createConfigSwitch(selection.enabled, 'taskWorldbookEnabled')
        );
        header.classList.add('yzm-task-worldbook-header');
        const tools = document.createElement('div');
        tools.className = 'yzm-task-worldbook-tools';
        const summary = document.createElement('span');
        summary.className = 'yzm-task-worldbook-summary';
        summary.dataset.yzmTaskWorldbookSummary = 'true';
        summary.textContent = selection.enabled
            ? `已选择 ${selection.ids.length} 本`
            : '未启用';
        const refresh = createIconButton('刷新世界书', 'fa-solid fa-rotate', 'yzm-api-button yzm-task-worldbook-refresh');
        tools.append(summary, refresh);

        const list = document.createElement('div');
        list.className = 'yzm-task-worldbook-list';
        list.dataset.yzmTaskWorldbookList = 'true';
        list.hidden = !selection.enabled;
        list.textContent = selection.enabled ? '正在读取当前可用世界书...' : '世界书注入已关闭。';

        panel.append(header, tools, createTaskWorldbookSearch(selection.enabled), list);
        return panel;
    }

    function createRequestProbeSourceTabs() {
        const tabs = document.createElement('div');
        tabs.className = 'yzm-request-probe-source-tabs';
        [
            { value: 'request', label: '普通请求', icon: 'fa-solid fa-comments' },
            { value: 'storyDirector', label: '剧情导演 Agent', icon: 'fa-solid fa-clapperboard' },
        ].forEach((option) => {
            const button = createIconButton(option.label, option.icon, requestProbeSource === option.value
                ? 'yzm-request-probe-source yzm-request-probe-source-active'
                : 'yzm-request-probe-source');
            button.dataset.yzmRequestProbeSource = option.value;
            tabs.appendChild(button);
        });
        return tabs;
    }

    function createTaskWorldbookRow(source) {
        const manager = getWorldbookManager();
        const entryState = manager?.getSourceEntrySelectionState?.(getState(), source) || {
            sourceSelected: false,
            selectedIds: [],
            allEntries: [],
        };
        const totalCount = entryState.allEntries.length;
        const selectedCount = entryState.selectedIds.length;
        const checked = entryState.sourceSelected && selectedCount > 0;
        const unavailable = totalCount === 0;
        const row = document.createElement('div');
        row.className = checked ? 'yzm-task-worldbook-item yzm-task-worldbook-item-active' : 'yzm-task-worldbook-item';
        row.dataset.yzmTaskWorldbookSourceId = source.id;

        const selectionLabel = document.createElement('label');
        selectionLabel.className = 'yzm-task-worldbook-item-select';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.className = 'yzm-task-worldbook-choice';
        input.value = source.id;
        input.checked = !!checked;
        input.disabled = unavailable;
        input.setAttribute('aria-label', `选择 ${source.name}`);

        const body = document.createElement('span');
        body.className = 'yzm-task-worldbook-item-body';
        const name = document.createElement('strong');
        name.textContent = source.name;
        const meta = document.createElement('span');
        const status = unavailable ? '读取失败或没有条目' : `${selectedCount}/${totalCount} 条已选`;
        meta.textContent = `${source.sourceLabel || '世界书'} · ${status}`;
        body.append(name, meta);
        selectionLabel.append(input, body);

        const entryButton = createButton('', 'yzm-task-worldbook-entry-trigger');
        entryButton.dataset.yzmTaskWorldbookSourceId = source.id;
        entryButton.title = '选择条目';
        entryButton.setAttribute('aria-label', `选择 ${source.name} 的条目`);
        entryButton.disabled = unavailable;
        entryButton.appendChild(createIconNode('fa-solid fa-list-check', ''));

        row.append(selectionLabel, entryButton);
        return row;
    }

    function openTaskWorldbookEntryDialog(root, source) {
        const manager = getWorldbookManager();
        if (!manager || !source) return Promise.resolve({ saved: false, entryIds: [] });

        const modalHost = getModalHost(root);
        const existing = modalHost.querySelector('.yzm-worldbook-entry-modal');
        if (typeof existing?._yzmWorldbookClose === 'function') {
            existing._yzmWorldbookClose({ saved: false, entryIds: [] });
        } else {
            removePluginElement(existing);
        }

        const entryState = manager.getSourceEntrySelectionState?.(getState(), source) || {
            configuredIds: [],
            allEntries: [],
        };
        const entries = entryState.allEntries;
        const configuredIds = new Set(entryState.configuredIds);
        const previouslyFocused = document.activeElement;

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-worldbook-entry-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-worldbook-entry-dialog';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', `${source.name} 条目选择`);

        const header = document.createElement('div');
        header.className = 'yzm-worldbook-entry-header';
        const heading = document.createElement('div');
        heading.className = 'yzm-worldbook-entry-heading';
        const title = document.createElement('strong');
        title.className = 'yzm-worldbook-entry-title';
        title.textContent = source.name;
        const count = document.createElement('span');
        count.className = 'yzm-worldbook-entry-count';
        heading.append(title, count);
        const closeButton = createButton('', 'yzm-worldbook-entry-close');
        closeButton.title = '关闭';
        closeButton.setAttribute('aria-label', '关闭条目选择');
        closeButton.appendChild(createIconNode('fa-solid fa-xmark', ''));
        header.append(heading, closeButton);

        const selectAllLabel = document.createElement('label');
        selectAllLabel.className = 'yzm-worldbook-entry-select-all';
        const selectAll = document.createElement('input');
        selectAll.type = 'checkbox';
        selectAll.className = 'yzm-worldbook-entry-select-all-input';
        const selectAllText = document.createElement('span');
        selectAllText.textContent = '全选';
        selectAllLabel.append(selectAll, selectAllText);

        const searchSection = document.createElement('div');
        searchSection.className = 'yzm-worldbook-entry-search-section';
        const search = document.createElement('div');
        search.className = 'yzm-worldbook-entry-search';
        search.setAttribute('role', 'search');
        search.appendChild(createIconNode('fa-solid fa-magnifying-glass', 'yzm-worldbook-entry-search-icon'));
        const searchInput = document.createElement('input');
        searchInput.className = 'yzm-worldbook-entry-search-input';
        searchInput.type = 'search';
        searchInput.placeholder = '搜索条目名称或内容';
        searchInput.setAttribute('aria-label', '搜索条目名称或内容');
        searchInput.autocomplete = 'off';
        searchInput.spellcheck = false;
        const searchClear = createButton('', 'yzm-worldbook-entry-search-clear');
        searchClear.title = '清除搜索';
        searchClear.setAttribute('aria-label', '清除条目搜索');
        searchClear.hidden = true;
        searchClear.appendChild(createIconNode('fa-solid fa-xmark', ''));
        const searchResult = document.createElement('div');
        searchResult.className = 'yzm-worldbook-entry-search-result';
        searchResult.setAttribute('aria-live', 'polite');
        searchResult.hidden = true;
        search.append(searchInput, searchClear);
        searchSection.append(search, searchResult);

        const list = document.createElement('div');
        list.className = 'yzm-worldbook-entry-list';
        const choices = entries.map((entry, index) => {
            const row = document.createElement('label');
            row.className = 'yzm-worldbook-entry-row';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.className = 'yzm-worldbook-entry-choice';
            input.value = entry.uid;
            input.checked = configuredIds.has(entry.uid);

            const copy = document.createElement('span');
            copy.className = 'yzm-worldbook-entry-copy';
            const entryTitle = document.createElement('strong');
            entryTitle.className = 'yzm-worldbook-entry-item-title';
            entryTitle.textContent = entry.comment || `条目 ${index + 1}`;
            const origin = document.createElement('span');
            origin.className = entry.enabled
                ? 'yzm-worldbook-entry-origin yzm-worldbook-entry-origin-enabled'
                : 'yzm-worldbook-entry-origin yzm-worldbook-entry-origin-disabled';
            origin.textContent = entry.enabled ? '酒馆开启' : '酒馆关闭';
            const preview = document.createElement('span');
            preview.className = 'yzm-worldbook-entry-preview';
            preview.textContent = String(entry.content || '').replace(/\s+/g, ' ').slice(0, 180);
            copy.append(entryTitle, origin, preview);
            row.append(input, copy);
            list.appendChild(row);
            return {
                input,
                row,
                searchText: `${entry.comment || `条目 ${index + 1}`} ${entry.content || ''}`.normalize('NFKC').toLocaleLowerCase(),
            };
        });
        const searchEmpty = document.createElement('div');
        searchEmpty.className = 'yzm-worldbook-entry-empty yzm-worldbook-entry-search-empty';
        searchEmpty.textContent = '没有找到匹配的条目。';
        searchEmpty.hidden = true;
        list.appendChild(searchEmpty);
        if (!entries.length) {
            const empty = document.createElement('div');
            empty.className = 'yzm-worldbook-entry-empty';
            empty.textContent = '这个世界书没有可读取的条目。';
            list.appendChild(empty);
        }

        const actions = document.createElement('div');
        actions.className = 'yzm-worldbook-entry-actions';
        const cancelButton = createButton('取消', 'yzm-worldbook-entry-cancel');
        const confirmButton = createButton('确定', 'yzm-worldbook-entry-confirm');
        confirmButton.disabled = entries.length === 0;
        actions.append(cancelButton, confirmButton);

        dialog.append(header, searchSection, selectAllLabel, list, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        return new Promise((resolve) => {
            let settled = false;
            const getVisibleChoices = () => choices.filter(({ row }) => !row.hidden);
            const updateSelectionMeta = () => {
                const selectedCount = choices.filter(({ input }) => input.checked).length;
                const visibleChoices = getVisibleChoices();
                const visibleSelectedCount = visibleChoices.filter(({ input }) => input.checked).length;
                count.textContent = `${selectedCount}/${choices.length} 条已选`;
                selectAll.checked = visibleChoices.length > 0 && visibleSelectedCount === visibleChoices.length;
                selectAll.indeterminate = visibleSelectedCount > 0 && visibleSelectedCount < visibleChoices.length;
                selectAll.disabled = visibleChoices.length === 0;
                selectAllText.textContent = searchInput.value.trim() ? '全选筛选结果' : '全选';
            };
            const applyEntrySearch = () => {
                const query = searchInput.value.normalize('NFKC').toLocaleLowerCase().trim();
                const terms = query.split(/\s+/).filter(Boolean);
                let visibleCount = 0;
                choices.forEach((choice) => {
                    const matches = terms.every((term) => choice.searchText.includes(term));
                    choice.row.hidden = !matches;
                    if (matches) visibleCount += 1;
                });
                searchClear.hidden = terms.length === 0;
                searchResult.hidden = terms.length === 0;
                searchResult.textContent = visibleCount > 0 ? `找到 ${visibleCount} 条` : '没有找到匹配的条目';
                searchEmpty.hidden = terms.length === 0 || visibleCount > 0;
                updateSelectionMeta();
            };
            const closeModal = (result) => {
                if (settled) return;
                settled = true;
                removePluginElement(overlay);
                if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
                    previouslyFocused.focus();
                }
                resolve(result);
            };
            overlay._yzmWorldbookClose = closeModal;
            choices.forEach(({ input }) => input.addEventListener('change', updateSelectionMeta));
            selectAll.addEventListener('change', () => {
                getVisibleChoices().forEach(({ input }) => { input.checked = selectAll.checked; });
                updateSelectionMeta();
            });
            searchInput.addEventListener('input', applyEntrySearch);
            searchInput.addEventListener('keydown', (event) => {
                if (event.key !== 'Escape' || !searchInput.value) return;
                event.stopPropagation();
                searchInput.value = '';
                applyEntrySearch();
            });
            searchClear.addEventListener('click', () => {
                searchInput.value = '';
                applyEntrySearch();
                searchInput.focus();
            });
            overlay.addEventListener('keydown', (event) => {
                if (event.key === 'Escape') closeModal({ saved: false, entryIds: [] });
            });
            overlay.addEventListener('click', (event) => {
                if (event.target === overlay) closeModal({ saved: false, entryIds: [] });
            });
            closeButton.addEventListener('click', () => closeModal({ saved: false, entryIds: [] }));
            cancelButton.addEventListener('click', () => closeModal({ saved: false, entryIds: [] }));
            confirmButton.addEventListener('click', () => {
                const entryIds = choices.filter(({ input }) => input.checked).map(({ input }) => input.value);
                const saved = saveTaskWorldbookEntrySelection(source, entryIds);
                if (!saved) {
                    showTaskToast('当前聊天尚未就绪，任务世界书选择未保存。', 'error');
                    closeModal({ saved: false, entryIds: [] });
                    return;
                }
                closeModal({ saved: true, entryIds });
            });
            updateSelectionMeta();
            closeButton.focus();
        });
    }

    async function chooseTaskWorldbookEntries(root, source) {
        const result = await openTaskWorldbookEntryDialog(root, source);
        await refreshTaskWorldbookList(root);
        return result;
    }

    async function refreshTaskWorldbookList(root = ensureRoot(), options = {}) {
        const list = root?.querySelector?.('[data-yzm-task-worldbook-list]');
        const summary = root?.querySelector?.('[data-yzm-task-worldbook-summary]');
        const searchSection = root?.querySelector?.('[data-yzm-task-worldbook-search]');
        const searchInput = root?.querySelector?.('[data-yzm-task-worldbook-search-input]');
        const searchResult = root?.querySelector?.('[data-yzm-task-worldbook-search-result]');
        const manager = getWorldbookManager();
        if (!list || !summary || !manager) return;
        const selection = getTaskWorldbookSelection();
        summary.textContent = selection.enabled ? `已选择 ${selection.ids.length} 本` : '未启用';
        list.hidden = !selection.enabled;
        if (searchSection) searchSection.hidden = !selection.enabled;
        if (searchInput) searchInput.disabled = true;
        if (searchResult) searchResult.hidden = true;
        if (!selection.enabled) {
            taskWorldbookSourcesById = new Map();
            list.textContent = '世界书注入已关闭。';
            return;
        }
        list.textContent = '正在读取当前可用世界书...';
        try {
            const sources = await manager.listAvailableWorldbooks({ includeEntries: true, force: options.force === true });
            if (!sources.length) {
                taskWorldbookSourcesById = new Map();
                list.textContent = '未读取到酒馆世界书列表。';
                return;
            }
            taskWorldbookSourcesById = new Map(sources.map((source) => [String(source.id), source]));
            const isSelectedSource = (source) => manager.getSourceEntrySelectionState?.(getState(), source)?.sourceSelected === true;
            const displaySources = [...sources].sort((a, b) => (
                Number(isSelectedSource(b)) - Number(isSelectedSource(a))
                || String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hans-CN')
            ));
            const selectedCount = displaySources.filter((source) => {
                const entryState = manager.getSourceEntrySelectionState?.(getState(), source);
                return entryState?.sourceSelected === true && entryState.selectedIds.length > 0;
            }).length;
            summary.textContent = `已选择 ${selectedCount} 本`;
            list.replaceChildren(...displaySources.map((source) => createTaskWorldbookRow(source)));
            if (searchInput) searchInput.disabled = false;
            applyTaskWorldbookSearch(root);
        } catch (error) {
            taskWorldbookSourcesById = new Map();
            console.warn('[yuzuki-Memory] 世界书列表渲染失败:', error);
            list.textContent = '世界书读取失败，请稍后重试。';
        }
    }

    function createConfigSwitch(isOn = false, settingKey = '') {
        const button = createButton('', isOn ? 'yzm-config-switch yzm-config-switch-on' : 'yzm-config-switch');
        button.setAttribute('aria-pressed', String(isOn));
        if (settingKey) button.dataset.yzmPluginSetting = settingKey;
        button.appendChild(document.createElement('span'));
        return button;
    }

    function toggleConfigSwitch(button) {
        if (!button) return false;
        button.classList.add('yzm-config-switch-animating');
        window.setTimeout(() => {
            button.classList.remove('yzm-config-switch-animating');
        }, 220);
        const isOn = button.classList.toggle('yzm-config-switch-on');
        button.setAttribute('aria-pressed', String(isOn));
        return isOn;
    }

    function setConfigSwitchState(button, isOn) {
        if (!button) return;
        button.classList.toggle('yzm-config-switch-on', !!isOn);
        button.setAttribute('aria-pressed', String(!!isOn));
    }

    function createStoryDirectorIntervalInput() {
        const input = createConfigNumberInput(YuzukiMemory.StoryDirectorRuntime?.getAutoPlanInterval?.() || 1);
        input.min = '1';
        input.dataset.yzmStoryDirectorInterval = 'true';
        input.setAttribute('aria-label', '每多少轮自动剧情规划一次');
        return input;
    }

    function saveStoryDirectorIntervalInput(input) {
        const runtime = YuzukiMemory.StoryDirectorRuntime;
        if (!runtime?.setAutoPlanInterval?.(input.value)) {
            showTaskToast('自动规划间隔未保存，请重试。', 'error');
        }
        input.value = String(runtime?.getAutoPlanInterval?.() || 1);
    }

    function createConfigNumberInput(value, settingKey = '') {
        const input = document.createElement('input');
        input.className = 'yzm-config-number-input';
        input.type = 'number';
        input.inputMode = 'numeric';
        input.min = '0';
        input.max = '9999';
        input.step = '1';
        input.value = String(value);
        if (settingKey) input.dataset.yzmPluginSetting = settingKey;
        return input;
    }

    function normalizePluginNumberSettingValue(settingKey, value) {
        const min = settingKey === 'autoTraceBatchSize' || settingKey === 'traceBatchSize' || settingKey === 'summaryBatchSize' ? 1 : 0;
        const fallback = DEFAULT_PLUGIN_SETTINGS[settingKey] ?? 0;
        return Math.round(normalizeNumberSetting(value, min, 9999, fallback, 0));
    }

    function createAutoSummaryConfigPanel() {
        const settings = getAutoSummarySettings();
        const panel = document.createElement('section');
        panel.className = 'yzm-auto-summary-panel';

        const topGrid = document.createElement('div');
        topGrid.className = 'yzm-auto-summary-top-grid';
        topGrid.append(
            createAutoSummaryOverviewCard('自动小总结', 'fa-solid fa-clipboard-list', '按设定的楼层周期生成小总结，作为阶段性记忆。', 'summaryEnabled', settings.summaryEnabled, 'summaryEvery', settings.summaryEvery),
            createAutoSummaryOverviewCard('自动大总结', 'fa-solid fa-book-open', '按设定的楼层周期整合前面的小总结，并清理已合并的小楼层。', 'historyEnabled', settings.historyEnabled, 'historyEvery', settings.historyEvery)
        );

        const modeGrid = document.createElement('div');
        modeGrid.className = 'yzm-auto-summary-mode-grid';
        modeGrid.append(
            createAutoSummaryToggleCard('发起模式', 'fa-solid fa-bolt', '触发前静默发起（直接执行）', '未勾选时将弹窗确认', 'directTrigger', settings.directTrigger, 'blue'),
            createAutoSummaryToggleCard('完成模式', 'fa-solid fa-circle-check', '完成后静默保存（不弹结果图）', '未勾选时弹窗显示总结结果', 'autoSave', settings.autoSave, 'green')
        );

        panel.append(
            topGrid,
            createAutoSummaryRulesCard(settings),
            modeGrid,
            createAutoSummaryVectorCard(settings),
            createAutoSummaryContextCard(settings)
        );
        return panel;
    }

    function createAutoSummaryOverviewCard(title, iconClassName, description, enabledKey, enabled, numberKey, numberValue) {
        const card = document.createElement('div');
        card.className = 'yzm-config-card yzm-auto-summary-card';

        const titleNode = document.createElement('div');
        titleNode.className = 'yzm-auto-summary-card-title';
        titleNode.append(createIconNode(iconClassName, ''), document.createTextNode(title));
        if (enabledKey === 'summaryEnabled') {
            const reset = createButton('', 'yzm-auto-summary-reset');
            reset.title = '恢复自动总结默认设置';
            reset.setAttribute('aria-label', reset.title);
            reset.appendChild(createIconNode('fa-solid fa-rotate-left', ''));
            titleNode.appendChild(reset);
        }

        const row = document.createElement('div');
        row.className = 'yzm-auto-summary-control-row';
        const status = document.createElement('span');
        status.className = 'yzm-auto-summary-status';
        status.textContent = enabled ? '已启用' : '未启用';
        row.append(createAutoSummarySwitch(enabled, enabledKey), status, createAutoSummaryNumberPhrase('每', numberKey, numberValue, '层'));

        const desc = document.createElement('div');
        desc.className = 'yzm-auto-summary-desc';
        desc.textContent = description;

        card.append(titleNode, row, desc);
        return card;
    }

    function createAutoSummaryRulesCard(settings) {
        const card = document.createElement('div');
        card.className = 'yzm-config-card yzm-auto-summary-rules-card';

        const title = document.createElement('div');
        title.className = 'yzm-auto-summary-section-title';
        title.append(createIconNode('fa-regular fa-clock', ''), document.createTextNode('执行规则'));

        const grid = document.createElement('div');
        grid.className = 'yzm-auto-summary-rules-grid';
        grid.append(
            createAutoSummaryRuleBlock('自动小总结', '达到指定层数后，延迟 N 层触发小总结。', 'summaryDelay', settings.summaryDelay),
            createAutoSummaryRuleBlock('自动大总结', '达到指定层数后，延迟 N 层触发大总结。', 'historyDelay', settings.historyDelay)
        );

        card.append(title, grid);
        return card;
    }

    function createAutoSummaryRuleBlock(titleText, description, settingKey, value) {
        const block = document.createElement('div');
        block.className = 'yzm-auto-summary-rule-block';
        const title = document.createElement('div');
        title.className = 'yzm-auto-summary-rule-title';
        title.textContent = titleText;
        const row = document.createElement('div');
        row.className = 'yzm-auto-summary-rule-row';
        row.append(document.createTextNode('延迟'), createAutoSummaryNumberInput(settingKey, value), document.createTextNode('层'));
        const desc = document.createElement('div');
        desc.className = 'yzm-auto-summary-desc';
        desc.textContent = description;
        block.append(title, row, desc);
        return block;
    }

    function createAutoSummaryToggleCard(titleText, iconClassName, labelText, description, settingKey, checked, tone) {
        const card = document.createElement('div');
        card.className = `yzm-config-card yzm-auto-summary-toggle-card yzm-auto-summary-toggle-${tone}`;
        const title = document.createElement('div');
        title.className = 'yzm-auto-summary-section-title';
        title.append(createIconNode(iconClassName, ''), document.createTextNode(titleText));
        card.append(title, createAutoSummaryCheckRow(labelText, description, settingKey, checked));
        return card;
    }

    function createAutoSummaryContextCard(settings) {
        const card = document.createElement('div');
        card.className = 'yzm-config-card yzm-auto-summary-context-card';
        const title = document.createElement('div');
        title.className = 'yzm-auto-summary-section-title';
        title.append(createIconNode('fa-solid fa-upload', ''), document.createTextNode('上下文管理'));
        const warning = document.createElement('div');
        warning.className = 'yzm-auto-summary-warning';
        warning.append(createIconNode('fa-solid fa-triangle-exclamation', ''), document.createTextNode('与「隐藏楼层」功能互斥，开启其中一个会自动关闭另一个'));
        card.append(
            title,
            createAutoSummaryCheckRow('总结后隐藏原楼层（隐藏后会移除对将自动总结楼层的引用）', '开启后，发送请求时将自动剔除已总结的历史消息（0 ~ 指针位置）', 'hideSummaryFloors', settings.hideSummaryFloors),
            warning
        );
        return card;
    }

    function createAutoSummaryVectorCard(settings) {
        const card = document.createElement('div');
        card.className = 'yzm-config-card yzm-auto-summary-vector-card';
        const title = document.createElement('div');
        title.className = 'yzm-auto-summary-section-title';
        title.append(createIconNode('fa-solid fa-diagram-project', ''), document.createTextNode('总结联动'));
        const help = document.createElement('div');
        help.className = 'yzm-summary-link-help';
        help.hidden = true;
        help.textContent = '记忆插件默认由插件直接注入总结内容，日常使用无需开启下方联动。若你希望将总结交由「向量化」或「世界书」发送，再开启对应选项即可。';
        const info = document.createElement('button');
        info.type = 'button';
        info.className = 'yzm-plugin-config-update-notice';
        info.title = '总结联动说明';
        info.setAttribute('aria-label', info.title);
        info.setAttribute('aria-expanded', 'false');
        info.appendChild(createIconNode('fa-solid fa-circle-info', ''));
        info.addEventListener('click', (event) => {
            event.stopPropagation();
            help.hidden = !help.hidden;
            info.setAttribute('aria-expanded', String(!help.hidden));
        });
        title.appendChild(info);
        const row = document.createElement('div');
        row.className = 'yzm-auto-summary-vector-row';
        const text = document.createElement('div');
        text.className = 'yzm-auto-summary-vector-text';
        const label = document.createElement('strong');
        label.textContent = '总结后自动同步到向量化';
        const desc = document.createElement('span');
        desc.textContent = '小总结和大总结完成后，自动同步当前会话的总结内容到向量化书籍。';
        text.append(label, desc);
        row.append(createAutoSummarySwitch(settings.autoVectorizeAfterHistory, 'autoVectorizeAfterHistory'), text, createIconButton('手动同步到向量化', 'fa-solid fa-rotate', 'yzm-api-button yzm-auto-summary-vector-button'));

        const worldbookRow = document.createElement('div');
        worldbookRow.className = 'yzm-auto-summary-vector-row';
        const worldbookText = document.createElement('div');
        worldbookText.className = 'yzm-auto-summary-vector-text';
        const worldbookLabel = document.createElement('strong');
        worldbookLabel.textContent = '总结后自动同步到世界书';
        const worldbookDesc = document.createElement('span');
        worldbookDesc.textContent = '小总结和大总结完成后，自动同步当前会话的总结内容到世界书。';
        worldbookText.append(worldbookLabel, worldbookDesc);
        worldbookRow.append(createAutoSummarySwitch(settings.autoSyncSummaryWorldbook, 'autoSyncSummaryWorldbook'), worldbookText, createIconButton('手动同步到世界书', 'fa-solid fa-rotate', 'yzm-api-button yzm-auto-summary-worldbook-button'));

        card.append(title, help, row, worldbookRow);
        return card;
    }

    function createAutoSummaryNumberPhrase(prefix, settingKey, value, suffix) {
        const wrap = document.createElement('div');
        wrap.className = 'yzm-auto-summary-number-phrase';
        wrap.append(document.createTextNode(prefix), createAutoSummaryNumberInput(settingKey, value), document.createTextNode(suffix));
        return wrap;
    }

    function createAutoSummaryNumberInput(settingKey, value) {
        const input = createConfigNumberInput(value);
        input.classList.add('yzm-auto-summary-number-input');
        input.dataset.yzmAutoSummarySetting = settingKey;
        input.removeAttribute('data-yzm-plugin-setting');
        return input;
    }

    function createAutoSummarySwitch(isOn, settingKey) {
        const button = createConfigSwitch(isOn);
        button.dataset.yzmAutoSummarySetting = settingKey;
        return button;
    }

    function createAutoSummaryCheckRow(labelText, description, settingKey, checked) {
        const row = document.createElement('label');
        row.className = 'yzm-auto-summary-check-row';
        const box = document.createElement('span');
        box.className = checked ? 'yzm-auto-summary-check yzm-auto-summary-check-on' : 'yzm-auto-summary-check';
        box.dataset.yzmAutoSummarySetting = settingKey;
        if (checked) box.appendChild(createIconNode('fa-solid fa-check', ''));
        const text = document.createElement('span');
        text.className = 'yzm-auto-summary-check-text';
        const label = document.createElement('strong');
        label.textContent = labelText;
        const desc = document.createElement('small');
        desc.textContent = description;
        text.append(label, desc);
        row.append(box, text);
        return row;
    }

    function normalizeAutoSummaryNumberInput(input) {
        const key = input?.dataset?.yzmAutoSummarySetting;
        if (!key) return;
        const min = key === 'summaryDelay' || key === 'historyDelay' ? 0 : 1;
        const fallback = DEFAULT_AUTO_SUMMARY_SETTINGS[key] ?? min;
        const value = Math.round(normalizeNumberSetting(input.value, min, 9999, fallback, 0));
        input.value = String(value);
    }

    async function syncAutoSummaryVectorBook(root, button = null) {
        const label = button?.querySelector?.('span');
        const previousLabel = label?.textContent || '';
        if (button) button.disabled = true;
        if (label) label.textContent = '同步中...';
        try {
            const result = await syncSummaryToVectorBook({
                vectorize: true,
                hideAfterSync: true,
            });
            if (!result.success) {
                window.alert(result.error || '同步失败');
                return;
            }
            const message = result.vectorized
                ? `已同步 ${result.count} 条总结，并向量化 ${result.vectorizeResult?.count || 0} 条。`
                : `已同步 ${result.count} 条总结。`;
            window.alert(message);
        } catch (error) {
            window.alert(String(error?.message || error || '同步失败'));
        } finally {
            if (button) button.disabled = false;
            if (label) label.textContent = previousLabel || '手动同步到向量化';
        }
    }

    async function syncAutoSummaryWorldbook(button = null) {
        const label = button?.querySelector?.('span');
        const previousLabel = label?.textContent || '';
        if (button) button.disabled = true;
        if (label) label.textContent = '同步中...';
        try {
            const result = await syncSummaryToWorldbook();
            if (!result.success) {
                window.alert(result.error || '世界书同步失败');
                return;
            }
            window.alert(`已同步 ${result.count} 条总结到世界书：${result.name}`);
        } catch (error) {
            window.alert(String(error?.message || error || '世界书同步失败'));
        } finally {
            if (button) button.disabled = false;
            if (label) label.textContent = previousLabel || '手动同步到世界书';
        }
    }

    function createPluginConfigHint(text) {
        const hint = document.createElement('div');
        hint.className = 'yzm-plugin-config-hint';
        hint.append(createIconNode('fa-solid fa-circle-info', ''), document.createTextNode(text));
        return hint;
    }

    function createTagPresetPanel() {
        const card = document.createElement('section');
        card.className = 'yzm-config-card yzm-config-preset-card';

        const titleNode = document.createElement('div');
        titleNode.className = 'yzm-config-card-title';
        titleNode.append(createIconNode('fa-regular fa-bookmark', ''), document.createTextNode('预设管理'));

        card.append(
            titleNode,
            createPresetField('选择预设', createPresetSelect()),
            createPresetField('输入预设名称', createPresetNameInput()),
            createPresetActions()
        );
        return card;
    }

    function createPresetField(labelText, control) {
        const field = document.createElement('label');
        field.className = 'yzm-preset-field';

        const label = document.createElement('span');
        label.className = 'yzm-preset-field-label';
        label.textContent = labelText;

        field.append(label, control);
        return field;
    }

    function createPresetSelect() {
        const wrapper = document.createElement('div');
        wrapper.className = 'yzm-preset-select-wrap';

        const select = document.createElement('select');
        select.className = 'yzm-preset-select';
        select.dataset.yzmPresetSelect = 'true';
        select.setAttribute('aria-label', '选择预设');
        renderPresetOptions(select, getActiveTagPresetId());

        wrapper.append(select, createIconNode('fa-solid fa-caret-down', ''));
        return wrapper;
    }

    function renderPresetOptions(select, activePresetId = '') {
        if (!select) return;
        const presets = getTagPresets();
        const placeholder = document.createElement('option');
        placeholder.textContent = presets.length ? '选择预设' : '暂无预设';
        placeholder.value = '';
        select.replaceChildren(placeholder);
        presets.forEach((preset) => {
            const option = document.createElement('option');
            option.textContent = preset.name;
            option.value = preset.id;
            select.appendChild(option);
        });
        select.value = presets.some((preset) => preset.id === activePresetId) ? activePresetId : '';
    }

    function createTagChip(tag) {
        const chip = createButton(tag, 'yzm-tag-chip');
        chip.dataset.yzmQuickTag = tag;
        return chip;
    }

    function getTagFilterPanel(root) {
        return root.querySelector('.yzm-config-view');
    }

    function getTagRow(root, type) {
        return getTagFilterPanel(root)?.querySelector(`[data-yzm-tag-row="${type}"]`);
    }

    function getTagInput(root, type) {
        return getTagFilterPanel(root)?.querySelector(`[data-yzm-tag-input="${type}"]`);
    }

    function getPresetSelect(root) {
        return getTagFilterPanel(root)?.querySelector('[data-yzm-preset-select]');
    }

    function getPresetNameInput(root) {
        return getTagFilterPanel(root)?.querySelector('[data-yzm-preset-name]');
    }

    function setTagChips(root, type, tags) {
        const input = getTagInput(root, type);
        if (input) input.value = normalizeTagList(tags).join(', ');
    }

    function getTagChips(root, type) {
        return normalizeTagList(getTagInput(root, type)?.value || '');
    }

    function clearTagPresetEditor(root) {
        const select = getPresetSelect(root);
        const nameInput = getPresetNameInput(root);
        if (select) select.value = '';
        saveActiveTagPresetId('');
        if (nameInput) nameInput.value = '';
        setTagChips(root, 'blacklist', []);
        setTagChips(root, 'whitelist', []);
    }

    function applyTagPreset(root, presetId) {
        const preset = getTagPresets().find((entry) => entry.id === presetId);
        const nameInput = getPresetNameInput(root);
        if (!preset) {
            clearTagPresetEditor(root);
            return;
        }
        saveActiveTagPresetId(preset.id);
        const select = getPresetSelect(root);
        if (select) select.value = preset.id;
        if (nameInput) nameInput.value = preset.name;
        setTagChips(root, 'blacklist', preset.blacklist);
        setTagChips(root, 'whitelist', preset.whitelist);
    }

    function createNewTagPreset(root) {
        const nameInput = getPresetNameInput(root);
        const select = getPresetSelect(root);
        const presets = getTagPresets();
        let index = presets.length + 1;
        let name = `标签过滤预设 ${index}`;
        const usedNames = new Set(presets.map((preset) => preset.name));
        while (usedNames.has(name)) {
            index += 1;
            name = `标签过滤预设 ${index}`;
        }
        const preset = {
            id: createTagPresetId(),
            name,
            blacklist: [],
            whitelist: [],
        };
        presets.push(preset);
        saveTagPresets(presets);
        saveActiveTagPresetId(preset.id);
        renderPresetOptions(select, preset.id);
        if (nameInput) {
            nameInput.value = name;
            nameInput.focus();
            nameInput.select?.();
        }
        setTagChips(root, 'blacklist', []);
        setTagChips(root, 'whitelist', []);
    }

    function saveCurrentTagPreset(root) {
        const nameInput = getPresetNameInput(root);
        const select = getPresetSelect(root);
        const name = String(nameInput?.value || '').trim();
        if (!name) {
            nameInput?.focus();
            showLlmApiResultDialog(root, '保存失败', '请输入预设名称。', 'error');
            return;
        }
        try {
            const preset = {
                id: select?.value || createTagPresetId(),
                name,
                blacklist: getTagChips(root, 'blacklist'),
                whitelist: getTagChips(root, 'whitelist'),
            };
            const presets = getTagPresets();
            const existingIndex = presets.findIndex((entry) => entry.id === preset.id);
            if (existingIndex >= 0) {
                presets[existingIndex] = preset;
            } else {
                presets.push(preset);
            }
            saveTagPresets(presets);
            saveActiveTagPresetId(preset.id);
            renderPresetOptions(select, preset.id);
            applyTagPreset(root, preset.id);
            showLlmApiResultDialog(root, '保存成功', '标签过滤预设已保存。', 'success');
        } catch (error) {
            showLlmApiResultDialog(root, '保存失败', String(error?.message || error || '无法保存标签预设。'), 'error');
        }
    }

    function deleteCurrentTagPreset(root) {
        const select = getPresetSelect(root);
        const presetId = select?.value || '';
        if (!presetId) return;
        saveTagPresets(getTagPresets().filter((preset) => preset.id !== presetId));
        if (getActiveTagPresetId() === presetId) saveActiveTagPresetId('');
        renderPresetOptions(select);
        clearTagPresetEditor(root);
    }

    function refreshTagPresetSelect(root) {
        const select = getPresetSelect(root);
        if (!select) return;
        const activePresetId = getActiveTagPresetId();
        renderPresetOptions(select, activePresetId || select.value);
        if (activePresetId) applyTagPreset(root, activePresetId);
    }

    function appendTagToInput(root, type, tag) {
        const input = getTagInput(root, type);
        const value = String(tag || '').trim();
        if (!input || !value) return;
        const tags = normalizeTagList([...splitTagText(input.value), value]);
        input.value = tags.join(', ');
        input.focus();
    }

    function ensureTagPresetForDiagnostic(root) {
        const select = getPresetSelect(root);
        const nameInput = getPresetNameInput(root);
        const presets = getTagPresets();
        const selectedId = select?.value || getActiveTagPresetId();
        const selected = presets.find((preset) => preset.id === selectedId);
        if (selected) return selected;

        let index = 1;
        const usedNames = new Set(presets.map((preset) => preset.name));
        let name = 'AI 自动诊断';
        while (usedNames.has(name)) {
            index += 1;
            name = `AI 自动诊断 ${index}`;
        }

        const preset = {
            id: createTagPresetId(),
            name,
            blacklist: [],
            whitelist: [],
        };
        presets.push(preset);
        saveTagPresets(presets);
        saveActiveTagPresetId(preset.id);
        renderPresetOptions(select, preset.id);
        if (nameInput) nameInput.value = preset.name;
        return preset;
    }

    function applyTagDiagnosticResult(root, result) {
        const preset = ensureTagPresetForDiagnostic(root);
        const blacklist = normalizeTagList(result?.blacklist || []);
        const whitelist = normalizeTagList(result?.whitelist || []);
        setTagChips(root, 'blacklist', []);
        setTagChips(root, 'whitelist', []);
        const blacklistInput = getTagInput(root, 'blacklist');
        const whitelistInput = getTagInput(root, 'whitelist');
        if (blacklistInput) blacklistInput.value = blacklist.join(', ');
        if (whitelistInput) whitelistInput.value = whitelist.join(', ');
        const nameInput = getPresetNameInput(root);
        if (nameInput) nameInput.value = preset.name;

        const presets = getTagPresets();
        const nextPreset = {
            ...preset,
            blacklist,
            whitelist,
        };
        const existingIndex = presets.findIndex((entry) => entry.id === nextPreset.id);
        if (existingIndex >= 0) {
            presets[existingIndex] = nextPreset;
        } else {
            presets.push(nextPreset);
        }
        saveTagPresets(presets);
        saveActiveTagPresetId(nextPreset.id);
        renderPresetOptions(getPresetSelect(root), nextPreset.id);
        const select = getPresetSelect(root);
        if (select) select.value = nextPreset.id;
        return nextPreset;
    }

    function closeTagFilterHelpDialog(root) {
        removeModal(root, '.yzm-tag-filter-help-modal');
    }

    function openTagFilterHelpDialog(root) {
        const modalHost = getModalHost(root);
        closeTagFilterHelpDialog(root);
        const previouslyFocused = document.activeElement;

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-tag-filter-help-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-tag-filter-help-dialog';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', '黑白名单填写说明');
        dialog.tabIndex = -1;

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = '黑白名单填写说明';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭黑白名单填写说明');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const content = document.createElement('div');
        content.className = 'yzm-tag-filter-help-content';

        const intro = document.createElement('p');
        intro.className = 'yzm-tag-filter-help-intro';
        intro.textContent = '过滤时会先执行黑名单删除，再执行白名单提取。黑白名单都留空时，不进行标签过滤。';
        content.appendChild(intro);

        const createExample = (rows) => {
            const example = document.createElement('div');
            example.className = 'yzm-tag-filter-help-example';
            rows.forEach(([label, value]) => {
                const row = document.createElement('div');
                row.className = 'yzm-tag-filter-help-example-row';
                const name = document.createElement('strong');
                name.textContent = label;
                const code = document.createElement('code');
                code.textContent = value;
                row.append(name, code);
                example.appendChild(row);
            });
            return example;
        };

        const createSection = (headingText, description, rows) => {
            const section = document.createElement('section');
            section.className = 'yzm-tag-filter-help-section';
            const heading = document.createElement('h3');
            heading.textContent = headingText;
            const detail = document.createElement('p');
            detail.textContent = description;
            section.append(heading, detail);
            if (rows?.length) section.appendChild(createExample(rows));
            return section;
        };

        content.append(
            createSection(
                '填写格式',
                '只填写开始标签对应的形式，不要填写结束标签。多个标签可用半角逗号、中文逗号或换行分隔；匹配不区分大小写。',
                [
                    ['XML 标签', '<content>正文</content> → 填 content'],
                    ['方括号标签', '[时间]夜晚[/时间] → 填 [时间]'],
                    ['HTML 注释', '<!--隐藏内容--> → 填 !--'],
                ],
            ),
            createSection(
                '黑名单（删除）',
                '黑名单会删除所列标签及标签内内容，保留标签外的裸文本。孤立的起始标签会跳过，只有结束标签时仍会删除它前面的内容。正文没有统一外层标签时，优先使用黑名单。',
                [
                    ['原回复', '<thinking>内部推理</thinking>剧情正文<Memory>填表内容</Memory>'],
                    ['黑名单', 'thinking, Memory'],
                    ['白名单', '留空'],
                    ['过滤结果', '剧情正文'],
                ],
            ),
            createSection(
                '白名单（仅保留）',
                '命中任一标签时，白名单只保留所列标签包裹的整段内容，跳过未出现的标签。嵌套在保留内容中的其他标签也会保留。一个都没命中时，保留该楼清洗后的正文。',
                [
                    ['原回复', '<content>剧情正文</content><thinking>内部推理</thinking>'],
                    ['黑名单', '留空'],
                    ['白名单', 'content'],
                    ['过滤结果', '剧情正文'],
                ],
            ),
            createSection(
                '黑白名单一起使用',
                '处理顺序固定为先按黑名单删除，再按白名单提取。建议将始终需要删除的标签加入黑名单，这样即使某楼没有命中白名单，也能排除这些内容。',
                [
                    ['原回复', '<content>剧情正文<thinking>内部推理</thinking></content><statusbar>状态</statusbar>'],
                    ['黑名单', 'thinking'],
                    ['白名单', 'content'],
                    ['处理顺序', '先删除 thinking，再提取 content'],
                    ['过滤结果', '剧情正文'],
                ],
            ),
        );

        const warning = document.createElement('section');
        warning.className = 'yzm-tag-filter-help-warning';
        const warningTitle = document.createElement('strong');
        warningTitle.textContent = '使用前检查';
        const warningList = document.createElement('ul');
        [
            '一般用于总结时，只需保留剧情时间、状态栏和剧情正文；思维链、行动选项、小剧场、摘要等不需要进入总结的文字，应优先加入黑名单剔除。',
            '正文始终是裸文本时，建议留空白名单，优先使用黑名单或点击“自动诊断”。',
            '填表、总结、向量检索和剧情导演均按楼判断。例如白名单填写 content 和 globalTime，某楼只有 globalTime 时只提取时间，两者都没有时保留清洗后的正文。',
            '白名单不会清理保留内容里的嵌套标签；例如 <thinking> 位于 <content> 内时，还需把 thinking 加入黑名单。',
            '同一标签不要同时填入黑名单和白名单，否则它会先被黑名单删除。',
            '不要填写 <content>、</content>、[时间][/时间]、<!-- --> 或 |--。',
        ].forEach((text) => {
            const item = document.createElement('li');
            item.textContent = text;
            warningList.appendChild(item);
        });
        warning.append(warningTitle, warningList);
        content.appendChild(warning);

        const actions = document.createElement('div');
        actions.className = 'yzm-structure-actions yzm-tag-filter-help-actions';
        const confirm = createIconButton('知道了', 'fa-solid fa-check', 'yzm-add-table-confirm');
        actions.appendChild(confirm);

        dialog.append(header, content, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        let closed = false;
        const closeDialog = () => {
            if (closed) return;
            closed = true;
            document.removeEventListener('keydown', handleKeydown, true);
            removePluginElement(overlay);
            if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
                previouslyFocused.focus({ preventScroll: true });
            }
        };
        const isTopmostModal = () => {
            if (modalHost.hidden) return false;
            const globalHost = document.getElementById(GLOBAL_MODAL_ROOT_ID);
            if (globalHost?.querySelector('.yzm-structure-modal')) return false;
            const localModals = modalHost.querySelectorAll('.yzm-structure-modal');
            return overlay.isConnected && localModals[localModals.length - 1] === overlay;
        };
        const handleKeydown = (event) => {
            if (!isTopmostModal()) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation?.();
                closeDialog();
                return;
            }
            if (event.key !== 'Tab') return;
            const first = close;
            const last = confirm;
            const active = document.activeElement;
            if (event.shiftKey && (active === first || !dialog.contains(active))) {
                event.preventDefault();
                event.stopImmediatePropagation?.();
                last.focus();
            } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
                event.preventDefault();
                event.stopImmediatePropagation?.();
                first.focus();
            }
        };
        overlay._yzmClose = closeDialog;
        close.onclick = closeDialog;
        confirm.onclick = closeDialog;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeDialog();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        document.addEventListener('keydown', handleKeydown, true);
        close.focus({ preventScroll: true });
    }

    function openTagDiagnosticDialog(root, result) {
        return new Promise((resolve) => {
            const modalHost = getModalHost(root);
            removeModal(root, '.yzm-tag-diagnostic-modal');

            const overlay = document.createElement('div');
            overlay.className = 'yzm-structure-modal yzm-tag-diagnostic-modal';

            const dialog = document.createElement('section');
            dialog.className = 'yzm-structure-dialog yzm-tag-diagnostic-dialog';
            dialog.setAttribute('aria-label', '标签自动诊断结果');

            const header = document.createElement('div');
            header.className = 'yzm-structure-header';
            const title = document.createElement('strong');
            title.className = 'yzm-structure-title';
            title.textContent = '标签自动诊断';
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'yzm-structure-close';
            close.setAttribute('aria-label', '关闭标签自动诊断');
            close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            header.append(title, close);

            const body = document.createElement('div');
            body.className = 'yzm-tag-diagnostic-body';

            const meta = document.createElement('div');
            meta.className = 'yzm-task-result-meta';
            meta.textContent = result?.noTags
                ? `聊天记录第 ${result.floor} 层 assistant 回复未检测到明显标签。`
                : `基于聊天记录第 ${result.floor} 层 assistant 回复生成建议。`;
            body.appendChild(meta);

            if (result?.reasoning) {
                const reasoning = document.createElement('div');
                reasoning.className = 'yzm-tag-diagnostic-reasoning';
                reasoning.textContent = result.reasoning;
                body.appendChild(reasoning);
            }

            const lists = document.createElement('div');
            lists.className = 'yzm-tag-diagnostic-lists';
            const createList = (label, tags) => {
                const box = document.createElement('div');
                box.className = 'yzm-tag-diagnostic-list';
                const name = document.createElement('strong');
                name.textContent = label;
                const value = document.createElement('span');
                value.textContent = normalizeTagList(tags).join(', ') || '无';
                box.append(name, value);
                return box;
            };
            lists.append(
                createList('黑名单', result?.blacklist || []),
                createList('白名单', result?.whitelist || [])
            );
            body.appendChild(lists);

            const actions = document.createElement('div');
            actions.className = 'yzm-structure-actions yzm-tag-diagnostic-actions';
            const cancel = createIconButton('不应用', 'fa-regular fa-circle-xmark', 'yzm-add-table-confirm');
            const apply = createIconButton('应用并保存', 'fa-regular fa-circle-check', 'yzm-add-table-confirm');
            apply.disabled = result?.noTags || (!normalizeTagList(result?.blacklist).length && !normalizeTagList(result?.whitelist).length);
            actions.append(cancel, apply);

            dialog.append(header, body, actions);
            overlay.appendChild(dialog);
            modalHost.appendChild(overlay);

            let settled = false;
            const closeWith = (value) => {
                if (settled) return;
                settled = true;
                removePluginElement(overlay);
                document.removeEventListener('keydown', handleKeydown);
                resolve(value);
            };
            const handleKeydown = (event) => {
                if (event.key === 'Escape') closeWith(false);
            };
            close.onclick = () => closeWith(false);
            cancel.onclick = () => closeWith(false);
            apply.onclick = () => closeWith(true);
            overlay.addEventListener('click', (event) => {
                if (event.target === overlay) closeWith(false);
            });
            dialog.addEventListener('click', (event) => event.stopPropagation());
            document.addEventListener('keydown', handleKeydown);
        });
    }

    async function runTagDiagnostic(root, button) {
        if (!YuzukiMemory.TaskRunner?.runTagDiagnostic) {
            showLlmApiResultDialog(root, '诊断失败', 'TaskRunner 模块尚未加载。', 'error');
            return;
        }
        const previousHtml = button?.innerHTML || '';
        if (button) {
            button.disabled = true;
            button.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>诊断中</span>';
        }
        try {
            const result = await YuzukiMemory.TaskRunner.runTagDiagnostic();
            if (!result?.success) {
                showLlmApiResultDialog(root, '诊断失败', result?.error || 'AI 返回为空。', 'error');
                return;
            }
            const shouldApply = await openTagDiagnosticDialog(root, result);
            if (!shouldApply) return;
            applyTagDiagnosticResult(root, result);
            showLlmApiResultDialog(root, '已应用', '标签规则已写入当前预设。', 'success');
        } catch (error) {
            showLlmApiResultDialog(root, '诊断失败', String(error?.message || error || 'AI 分析失败。'), 'error');
        } finally {
            if (button) {
                button.disabled = false;
                button.innerHTML = previousHtml;
            }
        }
    }

    function createPresetNameInput() {
        const input = document.createElement('input');
        input.className = 'yzm-preset-name-input';
        input.dataset.yzmPresetName = 'true';
        input.type = 'text';
        input.placeholder = '例如：仅保留内容相关';
        return input;
    }

    function createPresetActions() {
        const actions = document.createElement('div');
        actions.className = 'yzm-preset-actions';
        actions.append(
            createIconButton('新建', 'fa-solid fa-plus', 'yzm-preset-action-button yzm-preset-new'),
            createIconButton('保存', 'fa-regular fa-floppy-disk', 'yzm-preset-action-button yzm-preset-save'),
            createIconButton('删除', 'fa-regular fa-trash-can', 'yzm-preset-action-button yzm-preset-delete yzm-preset-action-danger')
        );
        return actions;
    }

    function createFillModePanel() {
        const settings = getPluginSettings();
        const card = document.createElement('section');
        card.className = 'yzm-config-card yzm-fill-mode-card';

        const titleNode = document.createElement('div');
        titleNode.className = 'yzm-config-card-title';
        titleNode.append(createIconNode('fa-solid fa-pen', ''), document.createTextNode('填表模式'));

        const enableRow = createPluginConfigRow(
            '启用填表',
            '关闭后实时填表和自动批量填表都不会触发；总结功能不受影响。',
            '',
            createConfigSwitch(settings.enableFilling, 'enableFilling')
        );

        const modeRow = document.createElement('div');
        modeRow.className = 'yzm-fill-mode-row';
        modeRow.append(
            createModeChoice('实时填表', 'fa-solid fa-bolt', '酒馆正文一起返回', settings.fillMode === 'realtime', 'realtime'),
            createModeChoice('批量填表', 'fa-solid fa-layer-group', '按楼层批量处理，API单独请求。', settings.fillMode === 'batch', 'batch')
        );

        const fillBody = document.createElement('div');
        fillBody.className = 'yzm-fill-settings-body';
        fillBody.hidden = settings.enableFilling === false;
        fillBody.append(modeRow, createTraceBatchConfigPanel(settings));

        card.append(titleNode, enableRow, fillBody);
        return card;
    }

    function createTraceBatchConfigPanel(settings = getPluginSettings()) {
        const panel = document.createElement('div');
        panel.className = 'yzm-fill-batch-settings';
        panel.hidden = settings.fillMode !== 'batch';
        panel.append(
            createPluginConfigRow(
                '每批处理楼层数',
                '达到该楼层数后触发一次自动批量填表，并在完成后推进填表指针。',
                'fa-solid fa-list-ol',
                createTraceUnitInput(createConfigNumberInput(settings.autoTraceBatchSize, 'autoTraceBatchSize'), '层')
            ),
            createPluginConfigRow(
                '滞后执行楼层',
                '多等几层再执行，让本批末尾剧情有后续上下文；这几层不会写入本批。',
                'fa-regular fa-clock',
                createTraceUnitInput(createConfigNumberInput(settings.traceBatchDelay, 'traceBatchDelay'), '层')
            ),
            createTraceRunModeSettings({
                radioName: 'yzm-config-trace-run-mode',
                confirmLabel: '弹窗确认（推荐）',
                confirmDesc: '每批处理后弹窗确认，便于检查填表结果再写入。',
                silentDesc: '自动完成全部批次并直接写入，完成后仅显示最终结果。',
            })
        );
        return panel;
    }

    function createTagFilterPanel() {
        const card = document.createElement('section');
        card.className = 'yzm-config-card yzm-tag-filter-card';

        const titleNode = document.createElement('div');
        titleNode.className = 'yzm-config-card-title';
        const helpButton = createIconButton(
            '填写说明',
            'fa-regular fa-circle-question',
            'yzm-ai-fill-button yzm-tag-filter-help-button',
        );
        helpButton.title = '查看黑白名单填写说明';
        helpButton.setAttribute('aria-label', '查看黑白名单填写说明');
        titleNode.append(
            createIconNode('fa-solid fa-filter', ''),
            document.createTextNode('标签过滤'),
            createConfigTitleSpacer(),
            helpButton,
            createIconButton('自动诊断', 'fa-solid fa-robot', 'yzm-ai-fill-button yzm-tag-diagnostic-button')
        );

        card.append(
            titleNode,
            createTagFilterBlock('黑名单标签（去除）', 'fa-regular fa-circle-xmark', '例如：Music, Memory, !--', 'blacklist'),
            createTagFilterBlock('白名单标签（仅留）', 'fa-regular fa-circle-check', '例：content, message', 'whitelist')
        );
        return card;
    }

    function createConfigTitleSpacer() {
        const spacer = document.createElement('span');
        spacer.className = 'yzm-config-title-spacer';
        return spacer;
    }

    function createModeChoice(title, iconClassName, description, isActive, mode = '') {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = isActive ? 'yzm-fill-mode-choice yzm-fill-mode-choice-active' : 'yzm-fill-mode-choice';
        button.dataset.yzmFillMode = mode;
        button.innerHTML = `<i class="${iconClassName}" aria-hidden="true"></i><span>${title}</span><small>${description}</small>`;
        return button;
    }

    function createTagFilterBlock(title, iconClassName, placeholder, type) {
        const block = document.createElement('div');
        block.className = 'yzm-tag-filter-block';
        block.dataset.yzmTagBlock = type;

        const label = document.createElement('div');
        label.className = 'yzm-tag-filter-label';
        label.append(createIconNode(iconClassName, ''), document.createTextNode(title));

        const input = document.createElement('input');
        input.className = 'yzm-config-input';
        input.dataset.yzmTagInput = type;
        input.type = 'text';
        input.placeholder = placeholder;

        const row = document.createElement('div');
        row.className = 'yzm-tag-chip-row';
        row.dataset.yzmTagRow = type;
        const prefix = document.createElement('span');
        prefix.className = 'yzm-tag-chip-prefix';
        prefix.textContent = '常用：';
        row.appendChild(prefix);
        const quickTags = type === 'blacklist'
            ? ['think', 'thinking', 'details', 'summary', '!--', 'Memory']
            : ['content', 'message', 'statusbar', 'globalTime', '[时间]'];
        quickTags.forEach((tag) => row.appendChild(createTagChip(tag)));

        block.append(label, input, row);
        return block;
    }

    function createCharacterProfileView(table) {
        const record = getActiveRecord(table);
        const view = document.createElement('div');
        view.className = record?.hidden ? 'yzm-character-view yzm-detail-view-hidden' : 'yzm-character-view';

        const left = document.createElement('section');
        left.className = 'yzm-character-card yzm-character-main-card';

        const leftTitle = document.createElement('div');
        leftTitle.className = 'yzm-character-card-title';
        leftTitle.append(createTableIcon(table), document.createTextNode(table.name));

        const avatar = document.createElement('div');
        avatar.className = 'yzm-character-avatar';
        avatar.setAttribute('role', 'button');
        avatar.setAttribute('tabindex', '0');
        avatar.setAttribute('aria-label', '编辑角色');
        applyCharacterAvatarNode(avatar, table, record);

        const name = document.createElement('div');
        name.className = 'yzm-character-name';
        const nameText = document.createElement('span');
        nameText.className = 'yzm-character-name-text';
        nameText.textContent = record ? getRecordTitle(table, record) : '未选择角色';
        name.appendChild(nameText);

        const fields = document.createElement('div');
        fields.className = 'yzm-character-fields';
        const mainColumns = getCharacterMainColumns(table);
        fields.style.setProperty('--yzm-character-field-count', String(Math.max(mainColumns.length, 1)));
        mainColumns.forEach((column) => {
            fields.appendChild(createCharacterField(column, getCharacterFieldIcon(column), getRecordValue(record, column)));
        });

        left.append(leftTitle, avatar, name, fields);

        const right = document.createElement('section');
        right.className = 'yzm-character-side';
        const detailColumns = getCharacterDetailColumns(table);
        right.append(...detailColumns.map((column, index) => (
            createCharacterPanel(
                column,
                getCharacterFieldIcon(column),
                CHARACTER_PANEL_STYLES[index % CHARACTER_PANEL_STYLES.length],
                getRecordValue(record, column),
                {
                    tableId: table.id,
                    recordId: record?.id || '',
                    fieldName: cleanColumnName(column),
                }
            )
        )));

        view.append(left, right);
        return view;
    }

    function createCharacterField(label, iconClassName, text = '') {
        const row = document.createElement('div');
        row.className = 'yzm-character-field';

        const labelNode = document.createElement('div');
        labelNode.className = 'yzm-character-field-label';
        labelNode.append(createIconNode(iconClassName, ''), document.createTextNode(label));

        const value = document.createElement('div');
        value.className = 'yzm-character-field-value';
        renderCharacterFieldValue(value, label, text);

        row.append(labelNode, value);
        return row;
    }

    function renderCharacterFieldValue(valueNode, label, text = '') {
        const normalized = String(text || '').trim();
        if (cleanColumnName(label) === '周围角色' && normalized) {
            renderSurroundingCharacterTags(valueNode, normalized);
            return;
        }
        if (!isCharacterGenderColumn(label) || !['男', '女'].includes(normalized)) {
            valueNode.textContent = text;
            return;
        }

        valueNode.classList.add('yzm-character-gender-value');
        const genderClassName = normalized === '男' ? 'yzm-character-gender-male' : 'yzm-character-gender-female';
        valueNode.classList.add(genderClassName);
        valueNode.textContent = normalized;
    }

    function renderSurroundingCharacterTags(valueNode, text) {
        const table = getTables().find((entry) => entry.id === 'character_profile');
        const records = table ? getRecords(table.id) : [];
        const primary = getPrimaryColumn(table);
        const names = String(text).split(/[,，、;；\r\n]+/).map((name) => name.trim()).filter(Boolean);
        valueNode.classList.add('yzm-character-nearby-tags');
        names.forEach((name) => {
            const record = YuzukiMemory.CharacterNameMatcher?.findMatchingRecord?.(records, primary, name)
                || records.find((entry) => getRecordValue(entry, primary).trim() === name);
            const tag = document.createElement(record ? 'button' : 'span');
            tag.className = 'yzm-character-nearby-tag';
            tag.textContent = name;
            if (record) {
                tag.type = 'button';
                tag.dataset.yzmNearbyRecordId = record.id;
                tag.title = `查看${getRecordTitle(table, record)}的角色档案`;
                tag.setAttribute('aria-label', tag.title);
            } else {
                tag.classList.add('yzm-character-nearby-tag-unmatched');
                tag.title = '暂无对应角色档案';
            }
            valueNode.appendChild(tag);
        });
    }

    function openSurroundingCharacterProfile(root, recordId) {
        const table = getActiveTable();
        if (table?.id !== 'character_profile') return;
        const record = getRecords(table.id).find((entry) => entry.id === recordId);
        if (!record) return;

        closeRecordActionMenu(root);
        setActiveRecordId(table.id, record.id);
        const findPrimaryItem = () => Array.from(root.querySelectorAll('.yzm-primary-item[data-yzm-record-id]'))
            .find((item) => item.dataset.yzmRecordId === record.id);
        let primaryItem = findPrimaryItem();
        if (!primaryItem || primaryItem.hidden) {
            const search = root.querySelector('.yzm-primary-search .yzm-search-input');
            if (search && !primaryRecordMatchesQuery(table, record, search.value)) search.value = '';
            const query = search?.value || '';
            const records = getPrimaryDisplayRecords(table.id).filter((entry) => primaryRecordMatchesQuery(table, entry, query));
            const list = root.querySelector('.yzm-primary-list');
            if (list) {
                list.dataset.yzmRenderKey = `${table.id}\u0000${query.trim().toLowerCase()}`;
                list.dataset.yzmRenderLimit = String(Math.max(
                    Number(list.dataset.yzmRenderLimit) || PRIMARY_LIST_BATCH_SIZE,
                    records.indexOf(record) + 1,
                ));
            }
            renderPrimaryList(root);
            primaryItem = findPrimaryItem();
        }
        refreshPrimaryListSelection(root, table, record.id);
        renderTableWorkspace(root);
        bindPanelInteractions(root);
        primaryItem?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }

    function formatCharacterPanelText(title, text = '') {
        const source = String(text || '').trim();
        if (!source) return '';
        if (!['待办事项', '约定'].includes(title)) return source;
        return source
            .replace(/[；;]\s*(?=[（(〔\[]?\d+[）)〕\]]?)/g, '\n')
            .replace(/\s+(?=[（(〔\[]\d+[）)〕\]])/g, '\n')
            .replace(/([^\n])(?=[（(〔\[]\d+[）)〕\]])/g, '$1\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    function parseCharacterTodoItems(text = '') {
        const parsedItems = YuzukiMemory.TodoManager?.parseTodoItems?.(text);
        if (Array.isArray(parsedItems)) return parsedItems;

        const source = formatCharacterPanelText('待办事项', text);
        if (!source) return [];

        return source
            .split(/\n+/)
            .map((entry) => entry.trim())
            .filter(Boolean)
            .map((entry, sourceIndex) => {
                let content = entry.replace(/^(?:[（(〔\[]\s*\d+\s*[）)〕\]]|\d+\s*[）)〕\].、])\s*/, '').trim();
                const priorityMatch = content.match(/[（(]\s*(高|中|低)(?:优先级)?\s*[）)]\s*$/);
                const priority = priorityMatch?.[1] || '';
                if (priorityMatch) content = content.slice(0, priorityMatch.index).trim();

                const detailMatch = content.match(/^((?:\d{2,4}年)?\d{1,2}月\d{1,2}日)\s*(\d{1,2}:\d{2})\s*[·・•:：]\s*(.+)$/);
                if (!detailMatch) return { text: content, dateTime: '', priority, rawContent: content, sourceIndex };

                return {
                    text: detailMatch[3].trim(),
                    dateTime: `${detailMatch[1]} ${detailMatch[2]}`,
                    priority,
                    rawContent: entry.replace(/^(?:[（(〔\[]\s*\d+\s*[）)〕\]]|\d+\s*[）)〕\].、])\s*/, '').trim(),
                    sourceIndex,
                };
            })
            .filter((item) => item.text || item.dateTime);
    }

    function parseCharacterAppointmentItems(text = '') {
        const parsedItems = YuzukiMemory.TodoManager?.parseAppointmentItems?.(text);
        if (Array.isArray(parsedItems)) return parsedItems;

        return String(text || '')
            .split(/\r?\n+|[；;]+/)
            .map((entry) => entry.trim())
            .filter(Boolean)
            .map((entry, sourceIndex) => {
                const rawContent = entry.replace(/^(?:[（(〔\[]\s*\d+\s*[）)〕\]]|\d+\s*[）)〕\].、])\s*/, '').trim();
                const detailMatch = rawContent.match(/^(\d{1,6}(?:年\s*\d{1,2}月\s*\d{1,2}日|[-/]\d{1,2}[-/]\d{1,2}))\s+(\d{1,2}[:：]\d{2})\s*[·・•:：]\s*(.+)$/);
                if (!detailMatch) return { text: rawContent, dateTime: '', rawContent, sourceIndex };
                return {
                    text: detailMatch[3].trim(),
                    dateTime: `${detailMatch[1]} ${detailMatch[2].replace('：', ':')}`,
                    rawContent,
                    sourceIndex,
                };
            });
    }

    function applyCharacterEntryDensity(list, itemCount) {
        const count = Math.max(0, Number(itemCount) || 0);
        list.dataset.yzmItemCount = String(count);
        list.dataset.yzmDensity = count >= 7 ? 'dense' : count >= 4 ? 'compact' : 'comfortable';
    }

    function createCharacterTodoItem(item, options = {}) {
        const priorityNames = { 高: 'high', 中: 'medium', 低: 'low' };
        const row = document.createElement('div');
        row.className = 'yzm-character-todo-item';
        if (item.priority && priorityNames[item.priority]) {
            row.dataset.yzmPriority = priorityNames[item.priority];
        }

        const marker = document.createElement('button');
        marker.type = 'button';
        marker.className = 'yzm-character-todo-marker';
        marker.setAttribute('aria-label', `编辑待办事项：${item.text || item.rawContent || '未命名事项'}`);
        marker.title = '编辑或删除这条待办事项';
        marker.dataset.yzmTodoSourceIndex = String(item.sourceIndex ?? '');
        marker.dataset.yzmTodoTableId = options.tableId || '';
        marker.dataset.yzmTodoRecordId = options.recordId || '';
        marker.dataset.yzmTodoFieldName = options.fieldName || '待办事项';

        const main = document.createElement('div');
        main.className = 'yzm-character-todo-main';
        if (item.dateTime) {
            const dateTime = document.createElement('time');
            dateTime.className = 'yzm-character-todo-time';
            dateTime.append(createIconNode('fa-regular fa-clock', ''), document.createTextNode(item.dateTime));
            main.appendChild(dateTime);
        }

        if (item.text) {
            const description = document.createElement('span');
            description.className = 'yzm-character-todo-text';
            description.textContent = item.text;
            main.appendChild(description);
        }

        row.append(marker, main);
        if (item.priority) {
            const priority = document.createElement('span');
            priority.className = 'yzm-character-todo-priority';
            priority.textContent = item.priority;
            priority.setAttribute('aria-label', `${item.priority}优先级`);
            row.appendChild(priority);
        }
        return row;
    }

    function createCharacterAppointmentItem(item) {
        const row = document.createElement('div');
        row.className = 'yzm-character-appointment-item';

        const rail = document.createElement('span');
        rail.className = 'yzm-character-appointment-marker';
        rail.setAttribute('aria-hidden', 'true');

        const main = document.createElement('div');
        main.className = 'yzm-character-appointment-main';

        const time = document.createElement(item.dateTime ? 'time' : 'span');
        time.className = item.dateTime
            ? 'yzm-character-appointment-time'
            : 'yzm-character-appointment-time yzm-character-appointment-long-term';
        time.append(
            createIconNode(item.dateTime ? 'fa-regular fa-clock' : 'fa-solid fa-infinity', ''),
            document.createTextNode(item.dateTime || '长期约定')
        );

        const description = document.createElement('div');
        description.className = 'yzm-character-appointment-text';
        description.textContent = item.text || item.rawContent || '';

        main.append(time, description);
        row.append(rail, main);
        return row;
    }

    function renderCharacterPanelBody(body, title, text = '', options = {}) {
        if (!['待办事项', '约定'].includes(title)) {
            body.textContent = formatCharacterPanelText(title, text);
            return;
        }

        body.classList.add('yzm-character-entry-list');
        if (title === '待办事项') {
            body.classList.add('yzm-character-todo-list');
            const parsedItems = parseCharacterTodoItems(text);
            const todoItems = YuzukiMemory.TodoManager?.sortTodoItemsChronologically?.(parsedItems) || parsedItems;
            applyCharacterEntryDensity(body, todoItems.length);
            todoItems.forEach((item) => body.appendChild(createCharacterTodoItem(item, options)));
            return;
        }

        body.classList.add('yzm-character-appointment-list');
        const parsedItems = parseCharacterAppointmentItems(text);
        const appointmentItems = YuzukiMemory.TodoManager?.sortAppointmentItemsChronologically?.(parsedItems) || parsedItems;
        applyCharacterEntryDensity(body, appointmentItems.length);
        appointmentItems.forEach((item) => body.appendChild(createCharacterAppointmentItem(item)));
    }

    function createCharacterPanel(title, iconClassName, colorClassName, text = '', options = {}) {
        const panel = document.createElement('article');
        panel.className = `yzm-character-panel ${colorClassName}`;
        if (title === '待办事项') panel.classList.add('yzm-character-todo-panel');
        if (title === '约定') panel.classList.add('yzm-character-appointment-panel');

        const header = document.createElement('div');
        header.className = 'yzm-character-panel-title';
        header.append(createIconNode(iconClassName, ''), document.createTextNode(title));

        const body = document.createElement('div');
        body.className = 'yzm-character-panel-body';
        renderCharacterPanelBody(body, title, text, options);

        panel.append(header, body);
        return panel;
    }

    function parseCharacterStatusMetric(value = '') {
        const text = String(value || '').trim();
        if (!text) return { text: '—', progress: null };

        const ratio = text.match(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
        if (ratio && Number(ratio[2]) > 0) {
            return {
                text,
                progress: Math.min(100, Math.max(0, (Number(ratio[1]) / Number(ratio[2])) * 100)),
            };
        }

        const number = text.match(/-?\d+(?:\.\d+)?/);
        return {
            text,
            progress: number ? Math.min(100, Math.max(0, Number(number[0]))) : null,
        };
    }

    function getCharacterStatusTone(column, index = 0) {
        const name = cleanColumnName(column);
        if (name === '好感度') return 'affection';
        if (name === '疲劳值') return 'fatigue';
        return ['blue', 'green', 'gold', 'purple'][index % 4];
    }

    function createCharacterStatusSectionHeading(title, iconClassName) {
        const heading = document.createElement('div');
        heading.className = 'yzm-character-status-section-title';
        heading.append(createIconNode(iconClassName, ''), document.createTextNode(title));
        return heading;
    }

    function createCharacterStatusMetric(column, value, index) {
        const metric = parseCharacterStatusMetric(value);
        const tone = getCharacterStatusTone(column, index);
        const row = document.createElement('div');
        row.className = `yzm-character-status-metric yzm-character-status-tone-${tone}`;

        const heading = document.createElement('div');
        heading.className = 'yzm-character-status-metric-heading';
        const label = document.createElement('span');
        label.className = 'yzm-character-status-metric-label';
        label.append(createIconNode(getCharacterStatusFieldIcon(column), ''), document.createTextNode(column));
        const current = document.createElement('strong');
        current.className = 'yzm-character-status-metric-value';
        current.textContent = metric.text;
        heading.append(label, current);

        const track = document.createElement('div');
        track.className = 'yzm-character-status-progress';
        track.setAttribute('role', 'progressbar');
        track.setAttribute('aria-label', column);
        track.setAttribute('aria-valuemin', '0');
        track.setAttribute('aria-valuemax', '100');
        if (metric.progress !== null) track.setAttribute('aria-valuenow', String(Math.round(metric.progress)));
        const fill = document.createElement('span');
        fill.style.setProperty('--yzm-character-status-progress', `${metric.progress ?? 0}%`);
        track.appendChild(fill);

        row.append(heading, track);
        return row;
    }

    function createCharacterStatusAttribute(column, value) {
        const item = document.createElement('div');
        item.className = 'yzm-character-status-attribute';
        const label = document.createElement('span');
        label.className = 'yzm-character-status-attribute-label';
        label.append(createIconNode(getCharacterStatusFieldIcon(column), ''), document.createTextNode(column));
        const current = document.createElement('strong');
        current.className = value ? 'yzm-character-status-attribute-value' : 'yzm-character-status-attribute-value yzm-character-status-empty-value';
        current.textContent = value || '—';
        item.append(label, current);
        return item;
    }

    function getCharacterStatusTransactionTone(column) {
        if (/奇遇/.test(String(column || ''))) return 'adventure';
        if (/(剧情|规划)/.test(String(column || ''))) return 'plot';
        return 'neutral';
    }

    function openCharacterStatusTaskDialog(root, transaction) {
        const host = getModalHost(root);
        removeModal(root, '.yzm-character-status-task-modal');
        const previousFocus = document.activeElement;
        const growthTask = transaction.growthTask;

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-character-status-task-modal';
        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-character-status-task-dialog';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', `事务详情：${transaction.title}`);

        const header = document.createElement('div');
        header.className = 'yzm-character-status-task-dialog-header';
        const heading = document.createElement('strong');
        heading.className = 'yzm-character-status-task-dialog-title';
        heading.textContent = transaction.title;
        const close = createButton('', 'yzm-character-status-task-dialog-close');
        close.setAttribute('aria-label', '关闭事务详情');
        close.appendChild(createIconNode('fa-solid fa-xmark', ''));
        header.append(heading, close);

        const body = document.createElement('div');
        body.className = 'yzm-character-status-task-dialog-body';
        const addDetail = (label, value) => {
            const section = document.createElement('div');
            section.className = 'yzm-character-status-task-dialog-section';
            const title = document.createElement('span');
            title.className = 'yzm-character-status-task-dialog-label';
            title.textContent = label;
            const text = document.createElement('p');
            text.className = 'yzm-character-status-task-dialog-text';
            text.textContent = value;
            section.append(title, text);
            body.appendChild(section);
        };
        addDetail('来源', transaction.column);
        addDetail('内容', transaction.description);
        if (growthTask) {
            addDetail('奖励', `${growthTask.attribute} +${growthTask.increase}`);
            addDetail('目标', growthTask.completion || '按剧情达成任务内容');
        }
        dialog.append(header, body);
        overlay.appendChild(dialog);
        host.appendChild(overlay);

        const closeDialog = () => {
            removePluginElement(overlay);
            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
        };
        close.addEventListener('click', closeDialog);
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeDialog();
        });
        overlay.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                closeDialog();
            } else if (event.key === 'Tab') {
                event.preventDefault();
                close.focus();
            }
        });
        close.focus();
    }

    function createCharacterStatusTransactionCard(table, record, transaction) {
        const growthTask = transaction.growthTask;
        const tone = getCharacterStatusTransactionTone(transaction.column);
        const card = document.createElement('article');
        card.className = `yzm-character-status-task-card yzm-character-status-task-tone-${tone}`;
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `查看${transaction.title}详情`);
        card.addEventListener('click', () => {
            const root = document.getElementById(ROOT_ID);
            if (root) openCharacterStatusTaskDialog(root, transaction);
        });
        card.addEventListener('keydown', (event) => {
            if (event.target !== card || (event.key !== 'Enter' && event.key !== ' ')) return;
            event.preventDefault();
            card.click();
        });

        const header = document.createElement('div');
        header.className = 'yzm-character-status-task-header';
        const kind = document.createElement('span');
        kind.className = 'yzm-character-status-task-kind';
        kind.append(
            createIconNode(getCharacterStatusFieldIcon(transaction.column), ''),
            document.createTextNode(transaction.column),
        );
        const title = document.createElement('strong');
        title.className = 'yzm-character-status-task-title';
        title.textContent = transaction.title;
        title.title = transaction.title;
        const openIcon = createIconNode('fa-solid fa-chevron-right', '');
        openIcon.classList.add('yzm-character-status-task-open-icon');
        header.append(kind, title, openIcon);

        const description = document.createElement('p');
        description.className = 'yzm-character-status-task-description';
        description.textContent = transaction.description;
        description.title = transaction.description;
        card.append(header, description);

        if (growthTask) {
            const meta = document.createElement('div');
            meta.className = 'yzm-character-status-task-meta';
            const reward = document.createElement('span');
            reward.className = 'yzm-character-status-task-reward';
            reward.append(
                createIconNode('fa-solid fa-gem', ''),
                document.createTextNode(`奖励：${growthTask.attribute} +${growthTask.increase}`),
            );
            const status = document.createElement('span');
            status.className = 'yzm-character-status-task-state';
            status.textContent = '待完成';
            meta.append(reward, status);
            card.appendChild(meta);
        }

        const footer = document.createElement('div');
        footer.className = 'yzm-character-status-task-footer';
        const goal = document.createElement('span');
        goal.className = 'yzm-character-status-task-goal';
        if (growthTask?.completion) {
            goal.append(
                createIconNode('fa-solid fa-bullseye', ''),
                document.createTextNode(`目标：${growthTask.completion}`),
            );
            goal.title = `目标：${growthTask.completion}`;
        } else {
            goal.textContent = growthTask ? '目标：按剧情达成任务内容' : transaction.column;
        }

        const actions = document.createElement('span');
        actions.className = 'yzm-character-status-task-actions';
        if (growthTask) {
            const completeButton = document.createElement('button');
            completeButton.type = 'button';
            completeButton.className = 'yzm-character-status-complete-task';
            completeButton.title = `完成任务并领取 ${growthTask.attribute} +${growthTask.increase}`;
            completeButton.setAttribute('aria-label', completeButton.title);
            completeButton.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i><span>完成</span>';
            completeButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                const root = document.getElementById(ROOT_ID);
                if (root) completeCharacterGrowthTaskFlow(
                    root,
                    table,
                    record,
                    transaction.column,
                    transaction.text,
                );
            });
            actions.appendChild(completeButton);
        }
        footer.append(goal, actions);
        card.appendChild(footer);
        return card;
    }

    function createCharacterStatusHeaderField(column, value) {
        const item = document.createElement('span');
        item.className = 'yzm-character-status-header-field';
        const label = document.createElement('span');
        label.className = 'yzm-character-status-header-field-label';
        label.textContent = column;
        const current = document.createElement('strong');
        current.className = value
            ? 'yzm-character-status-header-field-value'
            : 'yzm-character-status-header-field-value yzm-character-status-empty-value';
        current.textContent = value || '—';
        item.append(label, current);
        return item;
    }

    function createCharacterStatusView(table) {
        const record = getActiveRecord(table);
        const layout = getCharacterStatusColumnLayout(table);
        const view = document.createElement('div');
        view.className = 'yzm-character-status-view';
        if (record?.hidden) view.classList.add('yzm-detail-view-hidden');
        if (!record) view.classList.add('yzm-character-status-view-empty');

        const header = document.createElement('header');
        header.className = 'yzm-character-status-header';
        const avatar = document.createElement('div');
        avatar.className = 'yzm-character-status-avatar';
        avatar.setAttribute('role', 'button');
        avatar.setAttribute('tabindex', '0');
        avatar.setAttribute('aria-label', record ? '编辑角色状态' : '新增角色状态');
        applyCharacterAvatarNode(avatar, table, record);

        const identity = document.createElement('div');
        identity.className = 'yzm-character-status-identity';
        const name = document.createElement('div');
        name.className = 'yzm-character-status-name';
        name.textContent = record ? getRecordTitle(table, record) : (table?.name || '角色状态');
        identity.appendChild(name);
        if (record && layout.headerColumns.length) {
            const fields = document.createElement('div');
            fields.className = 'yzm-character-status-header-fields';
            layout.headerColumns.slice(0, 3).forEach((column) => {
                fields.appendChild(createCharacterStatusHeaderField(column, getRecordValue(record, column)));
            });
            identity.appendChild(fields);
        }
        header.append(avatar, identity);

        if (!record) {
            const emptyState = document.createElement('section');
            emptyState.className = 'yzm-character-status-empty-state';
            const emptyIcon = createIconNode('fa-solid fa-user-plus', '');
            emptyIcon.classList.add('yzm-character-status-empty-icon');
            const emptyText = document.createElement('span');
            emptyText.textContent = '暂无角色状态记录';
            const addButton = document.createElement('button');
            addButton.type = 'button';
            addButton.className = 'yzm-character-status-empty-add';
            addButton.title = '新增角色状态';
            addButton.setAttribute('aria-label', '新增角色状态');
            addButton.appendChild(createIconNode('fa-solid fa-plus', ''));
            emptyState.append(emptyIcon, emptyText, addButton);
            view.append(header, emptyState);
            return view;
        }

        const overview = document.createElement('section');
        overview.className = 'yzm-character-status-section yzm-character-status-overview';
        overview.appendChild(createCharacterStatusSectionHeading('状态总览', 'fa-solid fa-chart-line'));
        const overviewBody = document.createElement('div');
        overviewBody.className = 'yzm-character-status-overview-list';
        layout.overviewColumns.forEach((column, index) => {
            overviewBody.appendChild(createCharacterStatusMetric(column, getRecordValue(record, column), index));
        });
        if (!layout.overviewColumns.length) {
            const empty = document.createElement('div');
            empty.className = 'yzm-character-status-section-empty';
            empty.textContent = '暂无状态';
            overviewBody.appendChild(empty);
        }
        overview.appendChild(overviewBody);

        const attributes = document.createElement('section');
        attributes.className = 'yzm-character-status-section yzm-character-status-attributes';
        attributes.appendChild(createCharacterStatusSectionHeading('基础属性', 'fa-solid fa-chart-simple'));
        const attributeBody = document.createElement('div');
        attributeBody.className = 'yzm-character-status-attribute-list';
        layout.attributeColumns.forEach((column) => {
            attributeBody.appendChild(createCharacterStatusAttribute(column, getRecordValue(record, column)));
        });
        if (!layout.attributeColumns.length) {
            const empty = document.createElement('div');
            empty.className = 'yzm-character-status-section-empty';
            empty.textContent = '暂无属性';
            attributeBody.appendChild(empty);
        }
        attributes.appendChild(attributeBody);

        const main = document.createElement('div');
        main.className = 'yzm-character-status-main';
        main.append(overview, attributes);

        const transactions = document.createElement('section');
        transactions.className = 'yzm-character-status-section yzm-character-status-transactions';
        const transactionItems = YuzukiMemory.CharacterStatus?.getTransactionItems?.(table, record) || [];
        const transactionHeading = createCharacterStatusSectionHeading('进行中', 'fa-solid fa-list-check');
        const transactionCount = document.createElement('span');
        transactionCount.className = 'yzm-character-status-transaction-count';
        transactionCount.textContent = String(transactionItems.length);
        transactionCount.setAttribute('aria-label', `${transactionItems.length} 个进行中事务`);
        const growthTaskButton = document.createElement('button');
        growthTaskButton.type = 'button';
        growthTaskButton.className = 'yzm-character-growth-trigger';
        growthTaskButton.title = '生成属性成长任务';
        growthTaskButton.setAttribute('aria-label', '生成属性成长任务');
        growthTaskButton.appendChild(createIconNode('fa-solid fa-robot', ''));
        growthTaskButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const root = document.getElementById(ROOT_ID);
            if (root) runCharacterGrowthTaskFlow(root, table, record, growthTaskButton);
        });
        transactionHeading.append(transactionCount, growthTaskButton);
        transactions.appendChild(transactionHeading);
        const transactionBody = document.createElement('div');
        transactionBody.className = 'yzm-character-status-task-list';
        transactionItems.forEach((transaction) => {
            transactionBody.appendChild(createCharacterStatusTransactionCard(table, record, transaction));
        });
        if (!transactionItems.length) {
            const empty = document.createElement('div');
            empty.className = 'yzm-character-status-section-empty yzm-character-status-task-empty';
            empty.textContent = '暂无进行中的事务';
            transactionBody.appendChild(empty);
        }
        transactions.appendChild(transactionBody);

        view.append(header, main, transactions);
        return view;
    }

    function createItemTrackingView(table) {
        const record = getActiveRecord(table);
        const view = document.createElement('div');
        view.className = record?.hidden ? 'yzm-item-view yzm-detail-view-hidden' : 'yzm-item-view';

        const card = document.createElement('section');
        card.className = 'yzm-item-detail-card';

        const header = document.createElement('div');
        header.className = 'yzm-item-detail-header';

        const avatar = document.createElement('div');
        avatar.className = 'yzm-item-avatar';
        avatar.setAttribute('role', 'button');
        avatar.setAttribute('tabindex', '0');
        avatar.setAttribute('aria-label', '编辑物品');
        avatar.appendChild(createIconNode('fa-solid fa-box-open', ''));

        const title = document.createElement('div');
        title.className = 'yzm-item-detail-title';

        const name = document.createElement('div');
        name.className = 'yzm-item-detail-name';
        name.textContent = record ? getRecordTitle(table, record) : '未选择物品';

        const statusText = getRecordValue(record, '状态') || '未标记';
        const status = document.createElement('div');
        status.className = `yzm-item-status ${getItemStatusClass(statusText)}`;
        status.textContent = statusText;

        title.append(name, status);
        header.append(avatar, title);

        const rows = document.createElement('div');
        rows.className = 'yzm-item-detail-rows';
        const columns = (table.columns || []).filter((column) => (
            cleanColumnName(column) !== getPrimaryColumn(table)
            && cleanColumnName(column) !== '状态'
            && cleanColumnName(column) !== '备注'
        ));
        columns.forEach((column) => {
            const name = cleanColumnName(column);
            rows.appendChild(createItemDetailRow(name, getRecordValueByCandidates(record, name === '物品位置' ? ['物品位置', '当前位置'] : [name])));
        });

        const note = document.createElement('div');
        note.className = 'yzm-item-note-box';

        const noteTitle = document.createElement('div');
        noteTitle.className = 'yzm-item-note-title';
        noteTitle.textContent = '备注记录';

        const noteBody = document.createElement('div');
        noteBody.className = 'yzm-item-note-body';
        noteBody.textContent = getRecordValue(record, '备注');

        note.append(noteTitle, noteBody);
        card.append(header, rows, note);
        view.appendChild(card);
        return view;
    }

    function createItemDetailRow(label, text = '') {
        const row = document.createElement('div');
        row.className = 'yzm-item-detail-row';

        const labelNode = document.createElement('div');
        labelNode.className = 'yzm-item-detail-label';
        labelNode.append(createIconNode(getItemFieldIcon(label), ''), document.createTextNode(label));

        const value = document.createElement('div');
        value.className = 'yzm-item-detail-value';
        if (label === '状态' && text) {
            const status = document.createElement('span');
            status.className = `yzm-item-status ${getItemStatusClass(text)}`;
            status.textContent = text;
            value.appendChild(status);
        } else {
            value.textContent = text;
        }

        row.append(labelNode, value);
        return row;
    }

    function createWorldSettingView(table) {
        const record = getActiveRecord(table);
        const view = document.createElement('div');
        view.className = record?.hidden ? 'yzm-world-view yzm-detail-view-hidden' : 'yzm-world-view';

        const card = document.createElement('section');
        card.className = 'yzm-world-detail-card';

        const header = document.createElement('div');
        header.className = 'yzm-world-detail-header';

        const avatar = document.createElement('div');
        avatar.className = 'yzm-world-avatar';
        avatar.setAttribute('role', 'button');
        avatar.setAttribute('tabindex', '0');
        avatar.setAttribute('aria-label', '编辑世界设定');
        avatar.appendChild(createIconNode('fa-solid fa-earth-asia', ''));

        const title = document.createElement('div');
        title.className = 'yzm-world-detail-title';

        const name = document.createElement('div');
        name.className = 'yzm-world-detail-name';
        name.textContent = record ? getRecordTitle(table, record) : '未选择设定';

        title.append(name, createWorldTypeTag(getRecordValue(record, '类型')));
        header.append(avatar, title);

        const rows = document.createElement('div');
        rows.className = 'yzm-world-detail-rows';
        const columns = (table.columns || []).map(cleanColumnName).filter((column) => column !== getPrimaryColumn(table) && column !== '类型');
        columns.forEach((column) => {
            rows.appendChild(createWorldDetailRow(column, getRecordValue(record, column)));
        });

        card.append(header, rows);
        view.appendChild(card);
        return view;
    }

    function createWorldDetailRow(label, text = '') {
        const row = document.createElement('div');
        row.className = label === '详细说明' ? 'yzm-world-detail-row yzm-world-detail-row-wide' : 'yzm-world-detail-row';

        const labelNode = document.createElement('div');
        labelNode.className = 'yzm-world-detail-label';
        labelNode.append(createIconNode(getWorldFieldIcon(label), ''), document.createTextNode(label));

        const value = document.createElement('div');
        value.className = 'yzm-world-detail-value';
        value.textContent = text;

        row.append(labelNode, value);
        return row;
    }

    function createGenericTableView(table) {
        const record = getActiveRecord(table);
        const columns = (table?.columns || []).map(cleanColumnName).filter(Boolean);
        const view = document.createElement('div');
        view.className = record?.hidden ? 'yzm-generic-table-view yzm-detail-view-hidden' : 'yzm-generic-table-view';

        const card = document.createElement('section');
        card.className = 'yzm-generic-table-card';

        const header = document.createElement('div');
        header.className = 'yzm-generic-table-header';

        const avatar = document.createElement('div');
        avatar.className = 'yzm-generic-table-avatar';
        avatar.setAttribute('role', 'button');
        avatar.setAttribute('tabindex', '0');
        avatar.setAttribute('aria-label', `编辑${table?.name || '记录'}`);
        avatar.appendChild(createIconNode(getTableIconMeta(table).className, ''));

        const title = document.createElement('div');
        title.className = 'yzm-generic-table-title';
        title.textContent = record ? getRecordTitle(table, record) : table?.name || '新建表';

        const meta = document.createElement('div');
        meta.className = 'yzm-generic-table-meta';
        meta.textContent = record ? table.name : '点击头像或字段新建记录';

        header.append(avatar, title, meta);

        const rows = document.createElement('div');
        rows.className = 'yzm-generic-table-fields';
        if (columns.length) {
            columns.forEach((column) => {
                rows.appendChild(createGenericTableFieldRow(column, getRecordValue(record, column)));
            });
        } else {
            rows.appendChild(createGenericTableFieldRow('名称', ''));
            rows.appendChild(createGenericTableFieldRow('内容', ''));
        }

        card.append(header, rows);
        view.appendChild(card);
        return view;
    }

    function createGenericTableFieldRow(label, text = '') {
        const row = document.createElement('div');
        row.className = 'yzm-generic-table-field-row';

        const labelNode = document.createElement('span');
        labelNode.className = 'yzm-generic-table-field-label';
        labelNode.append(createIconNode(getGenericFieldIcon(label), ''), document.createTextNode(label));

        const value = document.createElement('span');
        value.className = text ? 'yzm-generic-table-field-value' : 'yzm-generic-table-field-value yzm-generic-table-field-empty';
        value.textContent = text || '未设置';

        row.append(labelNode, value);
        return row;
    }

    function getPlotSummaryItems(text = '', options = {}) {
        if (typeof YuzukiMemory.PlotSummary?.normalizeStoredItems === 'function') {
            return YuzukiMemory.PlotSummary.normalizeStoredItems(text, options).map((item) => ({
                ...item,
                date: item.date || '未记录日期',
                startTime: item.startTime || '—',
                endTime: item.endTime || '—',
            }));
        }
        let lastDate = '';
        const entries = String(text || '')
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean)
            .flatMap((line) => splitPlotSummaryEntries(line))
            .map((line, index) => {
                const parsed = parsePlotSummaryLine(line);
                const fixed = movePlotDatePrefixFromContent(parsed.time, parsed.content);
                const content = stripPlotDisplayStatus(fixed.content);
                const explicitDate = getPlotDateFromTimeText(fixed.time);
                if (explicitDate) lastDate = explicitDate;
                const inheritedTime = fixed.time && !explicitDate && lastDate ? `${lastDate},${fixed.time}` : fixed.time;
                return {
                    index,
                    title: `节点 ${String(index + 1).padStart(2, '0')}`,
                    raw: line,
                    date: getPlotDateText(inheritedTime),
                    startTime: getPlotClockText(inheritedTime, 'start'),
                    endTime: getPlotClockText(inheritedTime, 'end'),
                    sortTime: getPlotSortTime(inheritedTime),
                    text: content,
                };
            })
            .filter((item) => item.text);
        const sorted = entries.sort((a, b) => String(a.date).localeCompare(String(b.date), 'zh-Hans-CN', { numeric: true }) || a.sortTime - b.sortTime || a.index - b.index);
        return sorted.map((item, index, items) => ({
            ...item,
            status: index === items.length - 1 ? 'running' : 'completed',
        }));
    }

    function splitPlotSummaryEntries(line = '') {
        const source = String(line || '').trim();
        if (!source) return [];
        const entries = [];
        const pattern = /\[[^\]]+\]\s*\|\s*内容\s*[:：][\s\S]*?(?=(?:[;；]\s*)?\[[^\]]+\]\s*\|\s*内容\s*[:：]|$)/g;
        let match;
        while ((match = pattern.exec(source)) !== null) {
            const value = String(match[0] || '').replace(/^[;；]\s*/, '').trim();
            if (value) entries.push(value);
        }
        if (entries.length) return entries;
        return source.split(/[;；](?=\s*\[[^\]]+\]\s*\|)/).map((entry) => entry.trim()).filter(Boolean);
    }

    function parsePlotSummaryLine(line = '') {
        const normalized = String(line || '').trim();
        if (!normalized) return { time: '', content: '' };

        const bracketPipeMatch = normalized.match(/^\[([^\]]+)\]\s*\|\s*(?:内容|摘要内容|总结内容)\s*[:：]\s*([\s\S]*)$/);
        if (bracketPipeMatch) {
            return {
                time: bracketPipeMatch[1].trim(),
                content: bracketPipeMatch[2].trim(),
            };
        }

        const tabIndex = normalized.indexOf('\t');
        if (tabIndex > -1) {
            return {
                time: normalized.slice(0, tabIndex).trim(),
                content: normalized.slice(tabIndex + 1).trim(),
            };
        }

        const timeRangePattern = /^(.+?(?:\d{1,2}[:：]\d{2})(?:\s*[-~－—至到]\s*\d{1,2}[:：]\d{2})?)\s*[：:]\s*(.*)$/;
        const timeRangeMatch = normalized.match(timeRangePattern);
        if (timeRangeMatch) {
            return {
                time: timeRangeMatch[1].trim(),
                content: timeRangeMatch[2].trim(),
            };
        }

        const standaloneTimePattern = /^(?=.*(?:\d{1,2}[:：]\d{2}|\d{1,4}\s*年|\d{1,2}\s*月|\d{1,2}\s*日)).*(?:\d{1,2}[:：]\d{2})(?:\s*[-~－—至到]\s*\d{1,2}[:：]\d{2})?\s*$/;
        if (standaloneTimePattern.test(normalized)) {
            return {
                time: normalized,
                content: '',
            };
        }

        const separatorIndex = normalized.indexOf('：');
        if (separatorIndex > -1) {
            return {
                time: normalized.slice(0, separatorIndex).trim(),
                content: normalized.slice(separatorIndex + 1).trim(),
            };
        }

        return { time: '', content: normalized };
    }

    function getPlotDateText(timeText = '') {
        const normalized = String(timeText || '').trim();
        if (!normalized) return '未记录日期';
        return getPlotDateFromTimeText(normalized) || '未记录日期';
    }

    function getPlotDateFromTimeText(timeText = '') {
        const normalized = String(timeText || '').trim();
        if (!normalized) return '';
        const sharedDate = YuzukiMemory.PlotSummary?.getDateToken?.(normalized);
        if (sharedDate) return sharedDate;
        const dateMatch = normalized.match(/(?:\d{1,4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/);
        if (dateMatch) return dateMatch[0].replace(/\s+/g, '');
        const beforeComma = normalized.split(/[，,]/)[0]?.trim() || '';
        return /(?:年|月|日)/.test(beforeComma) ? beforeComma : '';
    }

    function stripPlotDisplayStatus(content = '') {
        return String(content || '')
            .replace(/[\s。；;，,:：]+(?:状态\s*[:：]?\s*|事件\s*)(?:进行中|已完成|已失败)[\s。；;，,:：]*$/g, '')
            .replace(/^(?:(?:状态\s*[:：]?\s*|事件\s*)?)(?:进行中|已完成|已失败)[\s。；;，,:：]*$/, '')
            .trim();
    }

    function movePlotDatePrefixFromContent(time = '', content = '') {
        const normalizedTime = String(time || '').trim();
        let normalizedContent = String(content || '').trim();
        if (getPlotDateFromTimeText(normalizedTime) || !normalizedContent) {
            return { time: normalizedTime, content: normalizedContent };
        }
        const date = getPlotDateFromTimeText(normalizedContent);
        if (!date) return { time: normalizedTime, content: normalizedContent };
        const contentClocks = [...normalizedContent.matchAll(/\d{1,2}[:：]\d{2}/g)].map((match) => match[0].replace('：', ':'));
        const contentTimeRange = contentClocks.length
            ? `${contentClocks[0]}${contentClocks[1] ? `-${contentClocks[1]}` : ''}`
            : '';
        normalizedContent = normalizedContent
            .replace(new RegExp(`^\\s*${date.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[，,、:：\\s-]*`), '')
            .replace(/^\d{1,2}[:：]\d{2}(?:\s*[-~－—至到]\s*\d{1,2}[:：]\d{2})?\s*[，,、:：\s-]*/, '')
            .trim();
        return {
            time: normalizedTime ? `${date},${normalizedTime}` : (contentTimeRange ? `${date},${contentTimeRange}` : date),
            content: normalizedContent,
        };
    }

    function getPlotClockText(timeText = '', position = 'start') {
        const normalized = String(timeText || '').trim();
        const matches = [...normalized.matchAll(/\d{1,2}[:：]\d{2}/g)].map((match) => match[0].replace('：', ':'));
        if (!matches.length) return '—';
        return position === 'end' ? matches[1] || '—' : matches[0];
    }

    function getPlotSortTime(timeText = '') {
        const normalized = String(timeText || '').trim();
        const clockMatch = normalized.match(/(\d{1,2})[:：](\d{2})/);
        if (!clockMatch) return -1;
        return Number(clockMatch[1]) * 60 + Number(clockMatch[2]);
    }

    function getPlotDayKey(kind, date = '') {
        return `${getPlotSummaryKindKey(kind)}:${String(date || '未记录日期').trim() || '未记录日期'}`;
    }

    function isPlotDayExpanded(kind, date, index = 0, group = null, groups = []) {
        const key = getPlotDayKey(kind, date);
        if (plotSummaryCollapsedDays.has(key)) return false;
        if (plotSummaryExpandedDays.has(key)) return true;
        const runningIndex = groups.findIndex((entry) => entry?.items?.some((item) => item.status === 'running' && !item.hidden));
        return runningIndex >= 0 ? index === runningIndex : index === 0;
    }

    function setPlotDayExpanded(kind, date, expanded) {
        const key = getPlotDayKey(kind, date);
        if (expanded) {
            plotSummaryCollapsedDays.delete(key);
            plotSummaryExpandedDays.add(key);
            return;
        }
        plotSummaryExpandedDays.delete(key);
        plotSummaryCollapsedDays.add(key);
    }

    function groupPlotSummaryItemsByDay(items = [], options = {}) {
        if (typeof YuzukiMemory.PlotSummary?.groupItemsByDay === 'function') {
            return YuzukiMemory.PlotSummary.groupItemsByDay(items, options);
        }
        const groups = [];
        const byDate = new Map();
        items.forEach((item) => {
            const date = String(item.date || '未记录日期').trim() || '未记录日期';
            if (!byDate.has(date)) {
                const group = { date, items: [] };
                byDate.set(date, group);
                groups.push(group);
            }
            byDate.get(date).items.push(item);
        });
        return groups;
    }

    function parsePlotSummaryEditorValue(text = '') {
        const lines = String(text || '')
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean);
        if (!lines.length) return { time: '', content: '' };

        const firstLine = lines[0];
        const parsed = parsePlotSummaryLine(firstLine);
        if (!parsed.time) return { time: '', content: lines.join('\n') };
        const fixed = movePlotDatePrefixFromContent(parsed.time, [parsed.content, ...lines.slice(1)].filter(Boolean).join('\n'));

        return fixed;
    }

    function formatPlotSummaryEditorValue(time = '', content = '') {
        const fixed = movePlotDatePrefixFromContent(time, content);
        const normalizedTime = String(fixed.time || '').trim();
        const normalizedContent = String(fixed.content || '').trim();
        if (!normalizedTime) return normalizedContent;
        if (!normalizedContent) return normalizedTime;
        return `${normalizedTime}\t${normalizedContent}`;
    }

    function normalizePlotSummaryStoredText(text = '') {
        if (typeof YuzukiMemory.PlotSummary?.normalizeStoredLines === 'function') {
            return YuzukiMemory.PlotSummary.normalizeStoredLines(text);
        }
        return getPlotSummaryItems(text)
            .map((item) => {
                const time = item.date && item.startTime !== '—'
                    ? `${item.date},${item.startTime}${item.endTime !== '—' ? `-${item.endTime}` : ''}`
                    : item.raw.split('\t')[0] || '';
                return formatPlotSummaryEditorValue(time, item.text);
            })
            .filter(Boolean)
            .join('\n');
    }

    function createPlotSummaryView(table) {
        const record = getPlotSummaryRecord({ save: false });
        const kind = activePlotSummaryKind === 'branch' ? 'branch' : 'main';
        const label = getPlotSummaryLabel(kind);
        const icon = kind === 'branch' ? 'fa-solid fa-code-branch' : 'fa-solid fa-timeline';
        normalizePlotSummaryRecordValues(record);
        const items = getPlotSummaryItemEntries(record, kind);

        const view = document.createElement('div');
        view.className = 'yzm-plot-view';

        if (!items.length && record?.manualPlotKinds?.[kind] !== true) {
            const empty = document.createElement('div');
            empty.className = 'yzm-plot-empty';
            empty.append(createIconNode(icon, ''), document.createTextNode('暂无剧情摘要'));
            view.appendChild(empty);
            return view;
        }

        const panel = document.createElement('section');
        panel.className = 'yzm-plot-panel';

        const header = document.createElement('div');
        header.className = 'yzm-plot-header';

        const title = document.createElement('div');
        title.className = 'yzm-plot-title';
        title.append(createIconNode(icon, ''), document.createTextNode(label));

        const count = document.createElement('span');
        count.className = 'yzm-plot-count';
        count.textContent = `${items.length} 条`;

        header.append(title, count);

        const list = document.createElement('div');
        list.className = 'yzm-plot-list';
        if (items.length) {
            const displayItems = [
                ...items.filter((item) => !item.hidden),
                ...items.filter((item) => item.hidden),
            ];
            const groups = groupPlotSummaryItemsByDay(displayItems, {
                contextDates: [getRecordValue(record, '主线'), getRecordValue(record, '支线')],
            });
            groups.forEach((group, index) => {
                list.appendChild(createPlotSummaryDayGroup(group, kind, isPlotDayExpanded(kind, group.date, index, group, groups)));
            });
        } else {
            const empty = document.createElement('div');
            empty.className = 'yzm-plot-empty';
            empty.append(createIconNode(icon, ''), document.createTextNode(record ? '暂无剧情摘要' : '未选择剧情摘要'));
            list.appendChild(empty);
        }

        panel.append(header, list);
        view.appendChild(panel);
        return view;
    }

    function normalizePlotSummaryRecordValues(record, options = {}) {
        if (!record) return false;
        record.values = record.values && typeof record.values === 'object' ? record.values : {};
        record.plotItemMeta = record.plotItemMeta && typeof record.plotItemMeta === 'object' ? record.plotItemMeta : {};
        record.hiddenPlotItems = record.hiddenPlotItems && typeof record.hiddenPlotItems === 'object' ? record.hiddenPlotItems : {};
        const stableMetadataValue = (value) => {
            if (Array.isArray(value)) return value.map((item) => stableMetadataValue(item));
            if (!value || typeof value !== 'object') return value;
            return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableMetadataValue(value[key])]));
        };
        const getMetadataSignature = (value) => JSON.stringify(stableMetadataValue(value));
        let changed = false;
        [{ field: '主线', kind: 'main' }, { field: '支线', kind: 'branch' }].forEach(({ field, kind }) => {
            const current = String(record.values[field] || '').trim();
            if (!current) return;
            const currentLines = current.split(/\n+/).map((line) => line.trim()).filter(Boolean);
            const previousMeta = Array.isArray(record.plotItemMeta[kind]) ? record.plotItemMeta[kind] : [];
            const previousHidden = Array.isArray(record.hiddenPlotItems[kind]) ? record.hiddenPlotItems[kind].map(Boolean) : [];
            const normalizedItems = typeof YuzukiMemory.PlotSummary?.normalizeStoredItems === 'function'
                ? YuzukiMemory.PlotSummary.normalizeStoredItems(currentLines, {
                    metadata: previousMeta,
                    orderByProvenance: true,
                    preserveDistinctMetadata: true,
                })
                : null;
            const normalized = normalizedItems
                ? normalizedItems.map((item) => item.raw).join('\n')
                : normalizePlotSummaryStoredText(current);
            if (normalized && normalized !== current) {
                record.values[field] = normalized;
                changed = true;
            }
            if (normalizedItems) {
                const usedMetaIndexes = new Set();
                const nextMeta = normalizedItems.map((item) => {
                    const source = previousMeta[item.metaIndex] && typeof previousMeta[item.metaIndex] === 'object'
                        ? previousMeta[item.metaIndex]
                        : {};
                    const reused = usedMetaIndexes.has(item.metaIndex);
                    usedMetaIndexes.add(item.metaIndex);
                    const hasSourceRange = source.sourceRange && typeof source.sourceRange === 'object'
                        && (Number.isFinite(Number(source.sourceRange.start)) || Number.isFinite(Number(source.sourceRange.end)));
                    const legacyUnanchored = source.legacyUnanchored === true || (!source.id && !hasSourceRange);
                    const hasLegacyIndex = source.legacyIndex !== undefined
                        && source.legacyIndex !== null
                        && source.legacyIndex !== ''
                        && Number.isInteger(Number(source.legacyIndex))
                        && Number(source.legacyIndex) >= 0;
                    return {
                        ...source,
                        id: reused ? createPlotLineId() : String(source.id || createPlotLineId()),
                        text: item.raw,
                        ...(legacyUnanchored ? {
                            legacyUnanchored: true,
                            legacyIndex: hasLegacyIndex
                                ? Number(source.legacyIndex)
                                : item.metaIndex,
                        } : {}),
                    };
                });
                const nextHidden = normalizedItems.map((item) => !!previousHidden[item.metaIndex]);
                const previousMetaSignature = getMetadataSignature(previousMeta);
                const nextMetaSignature = getMetadataSignature(nextMeta);
                if (previousMetaSignature !== nextMetaSignature || previousHidden.join('|') !== nextHidden.join('|')) {
                    record.plotItemMeta[kind] = nextMeta;
                    record.hiddenPlotItems[kind] = nextHidden;
                    changed = true;
                }
            }
        });
        if (changed && options.save !== false) saveState();
        return changed;
    }

    function createPlotSummaryDayGroup(group, kind, expanded = false) {
        const section = document.createElement('section');
        section.className = expanded ? 'yzm-plot-day yzm-plot-day-expanded' : 'yzm-plot-day';
        section.dataset.yzmPlotDay = group.date;
        section.dataset.yzmPlotKind = kind;

        const header = document.createElement('button');
        header.type = 'button';
        header.className = 'yzm-plot-day-header';
        header.dataset.yzmPlotDayToggle = 'true';
        header.dataset.yzmPlotDay = group.date;
        header.dataset.yzmPlotKind = kind;
        header.setAttribute('aria-expanded', expanded ? 'true' : 'false');

        const title = document.createElement('div');
        title.className = 'yzm-plot-day-title';
        const dot = document.createElement('span');
        dot.className = 'yzm-plot-day-dot';
        const date = document.createElement('strong');
        date.textContent = group.date;
        const running = group.items.some((item) => item.status === 'running' && !item.hidden);
        const status = document.createElement('span');
        status.className = running ? 'yzm-plot-status yzm-plot-status-running' : 'yzm-plot-status yzm-plot-status-completed';
        status.textContent = running ? '进行中' : '已完成';
        title.append(dot, date, status);

        const meta = document.createElement('div');
        meta.className = 'yzm-plot-day-meta';
        const completedCount = group.items.filter((item) => item.status === 'completed').length;
        meta.append(
            document.createTextNode(`完成 ${completedCount}/${group.items.length} 个时段`),
            createIconNode(expanded ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down', '')
        );

        header.append(title, meta);

        const body = document.createElement('div');
        body.className = 'yzm-plot-day-body';
        body.hidden = !expanded;
        group.items.forEach((item) => {
            body.appendChild(createPlotSummaryCard(item, kind, item.hidden));
        });

        section.append(header, body);
        return section;
    }

    function createPlotSummaryCard(item, kind, hidden = false) {
        const card = document.createElement('article');
        card.className = hidden ? 'yzm-plot-card yzm-plot-card-hidden' : 'yzm-plot-card';

        const marker = document.createElement('button');
        marker.type = 'button';
        marker.className = 'yzm-plot-marker';
        marker.dataset.yzmPlotKind = kind;
        marker.dataset.yzmPlotIndex = String(item.index);
        marker.setAttribute('aria-label', `编辑第 ${item.index + 1} 条剧情摘要`);
        marker.appendChild(document.createElement('span'));

        const time = document.createElement('div');
        time.className = 'yzm-plot-card-time';
        const start = item.startTime && item.startTime !== '—' ? item.startTime : '';
        const end = item.endTime && item.endTime !== '—' ? item.endTime : '';
        time.textContent = start && end ? `${start}-${end}` : (start || end || '未记录');

        const status = document.createElement('span');
        status.className = item.status === 'completed' ? 'yzm-plot-status yzm-plot-status-completed' : 'yzm-plot-status yzm-plot-status-running';
        status.textContent = item.status === 'completed' ? '已完成' : '进行中';

        const text = document.createElement('div');
        text.className = 'yzm-plot-card-text';
        text.textContent = item.text || item.raw || '（暂无事件概要）';

        const content = document.createElement('div');
        content.className = 'yzm-plot-card-content';
        content.appendChild(text);
        const sourceFloorText = getPlotSourceFloorText(item.meta);
        if (sourceFloorText) {
            const source = document.createElement('div');
            source.className = 'yzm-plot-card-source';
            source.append(
                createIconNode('fa-solid fa-layer-group', ''),
                document.createTextNode(`来源楼层 ${sourceFloorText}`)
            );
            source.title = `本条剧情摘要来自楼层 ${sourceFloorText}`;
            content.appendChild(source);
        }

        card.append(marker, time, content, status);
        return card;
    }

    function createPlotTimeChip(label, value, iconClassName) {
        const chip = document.createElement('div');
        chip.className = 'yzm-plot-time-chip';

        const labelNode = document.createElement('span');
        labelNode.className = 'yzm-plot-time-label';
        labelNode.append(createIconNode(iconClassName, ''), document.createTextNode(label));

        const valueNode = document.createElement('strong');
        valueNode.textContent = value || '—';

        chip.append(labelNode, valueNode);
        return chip;
    }

    function createMemorySummaryView(table) {
        const record = getActiveRecord(table);
        const view = document.createElement('div');
        view.className = record?.hidden ? 'yzm-summary-view yzm-summary-view-hidden' : 'yzm-summary-view';

        const header = document.createElement('div');
        header.className = 'yzm-summary-hero';

        const avatar = document.createElement('div');
        avatar.className = 'yzm-summary-avatar';
        avatar.setAttribute('role', 'button');
        avatar.setAttribute('tabindex', '0');
        avatar.setAttribute('aria-label', '编辑记忆总结');
        avatar.appendChild(createIconNode('fa-solid fa-book-open', ''));

        const title = document.createElement('div');
        title.className = 'yzm-summary-title-wrap';

        const name = document.createElement('div');
        name.className = 'yzm-summary-title';
        name.textContent = record ? getRecordTitle(table, record) : '未选择总结';

        title.append(name);
        header.append(avatar, title);
        const summaryKind = /支[线線]/.test(name.textContent) ? '支线' : '主线';
        const coreCharacter = getSummaryValue(record, ['核心角色', '角色名', '主视角']);
        const floorText = getSummaryFloorText(record);
        const scopedFloorText = formatScopedFloorText(floorText, getRecordFloorScope(record));
        const summarySegments = getSummarySegments(record);
        if (coreCharacter || (summaryKind !== '支线' && scopedFloorText)) {
            const metaRow = document.createElement('div');
            metaRow.className = 'yzm-summary-meta-row';
            if (summaryKind !== '支线' && scopedFloorText) {
                const floor = document.createElement('span');
                floor.className = 'yzm-summary-meta-chip';
                floor.appendChild(createIconNode('fa-solid fa-layer-group', ''));
                appendScopedFloorDisplay(floor, floorText, getRecordFloorScope(record));
                metaRow.appendChild(floor);
            }
            if (coreCharacter) {
                const character = document.createElement('span');
                character.className = 'yzm-summary-meta-chip yzm-summary-core-character';
                character.append(createIconNode('fa-regular fa-user', ''), document.createTextNode(`核心角色：${coreCharacter}`));
                metaRow.appendChild(character);
            }
            title.appendChild(metaRow);
        }

        const contentCard = document.createElement('section');
        contentCard.className = 'yzm-summary-card yzm-summary-timeline-card yzm-summary-main-content-card';

        const contentTitle = document.createElement('div');
        contentTitle.className = 'yzm-summary-card-title';
        contentTitle.append(createIconNode(getSummaryFieldIcon('总结内容'), ''), document.createTextNode(`${summaryKind}内容`));

        if (summaryKind === '支线' && summarySegments.length > 0) {
            const segmentList = document.createElement('div');
            segmentList.className = 'yzm-summary-segment-list';
            summarySegments.forEach((segment, segmentIndex) => {
                segmentList.appendChild(createSummarySegmentBlock(segment, segmentIndex));
            });
            contentCard.append(contentTitle, segmentList);
        } else {
            const contentList = document.createElement('div');
            contentList.className = 'yzm-summary-timeline-list';
            const timelineItems = getSummaryTimelineItems(getSummaryValue(record, ['总结内容']));
            if (timelineItems.length) {
                timelineItems.forEach((item) => contentList.appendChild(createSummaryTimelineRow(item, {
                    lineIndex: item.sourceIndex,
                })));
            } else {
                contentList.appendChild(createSummaryTimelineRow({ time: '', event: '' }, record ? { lineIndex: 0 } : {}));
            }
            contentCard.append(contentTitle, contentList);
        }

        const cardGrid = document.createElement('div');
        cardGrid.className = 'yzm-summary-card-grid';
        cardGrid.append(
            createSummaryTextCard('备注', '备注', getSummaryValue(record, ['备注'])),
            createSummaryTextCard('未解决问题', '未解决问题', getSummaryValue(record, ['未解决问题']))
        );

        view.append(header, contentCard, cardGrid);
        return view;
    }

    function createSummarySegmentBlock(segment, segmentIndex) {
        const block = document.createElement('section');
        block.className = 'yzm-summary-segment-block';

        const header = document.createElement('div');
        header.className = 'yzm-summary-segment-header';
        header.appendChild(createIconNode('fa-solid fa-layer-group', ''));
        appendScopedFloorDisplay(header, segment.floor, segment.floorScope);

        const list = document.createElement('div');
        list.className = 'yzm-summary-timeline-list';
        const items = getSummaryTimelineItems(segment.summary);
        if (items.length) {
            items.forEach((item) => list.appendChild(createSummaryTimelineRow(item, {
                lineIndex: item.sourceIndex,
                segmentIndex,
            })));
        } else {
            list.appendChild(createSummaryTimelineRow({ time: '', event: segment.summary || '' }, {
                lineIndex: 0,
                segmentIndex,
            }));
        }

        block.append(header, list);
        return block;
    }

    function createSummaryTextCard(title, field, text = '') {
        const card = document.createElement('section');
        card.className = 'yzm-summary-card yzm-summary-text-card';

        const header = document.createElement('div');
        header.className = 'yzm-summary-card-title';
        header.append(createIconNode(getSummaryFieldIcon(field), ''), document.createTextNode(title));

        const body = document.createElement('div');
        body.className = 'yzm-summary-text-body';
        body.textContent = text;

        card.append(header, body);
        return card;
    }

    function createSummaryTimelineRow(item, options = {}) {
        const row = document.createElement('div');
        row.className = 'yzm-summary-timeline-row';

        const isEditable = Number.isInteger(options.lineIndex) && options.lineIndex >= 0;
        const dot = document.createElement(isEditable ? 'button' : 'span');
        dot.className = 'yzm-summary-timeline-dot';
        if (isEditable) {
            dot.type = 'button';
            dot.classList.add('yzm-summary-timeline-dot-editable');
            dot.dataset.yzmSummaryLineIndex = String(options.lineIndex);
            if (Number.isInteger(options.segmentIndex) && options.segmentIndex >= 0) {
                dot.dataset.yzmSummarySegmentIndex = String(options.segmentIndex);
            }
            dot.setAttribute('aria-label', '编辑对应总结段落');
            dot.title = '编辑对应总结段落';
        }

        const timeWrap = document.createElement('div');
        timeWrap.className = 'yzm-summary-timeline-time-wrap';

        const date = document.createElement('div');
        date.className = 'yzm-summary-timeline-date';
        date.textContent = item.date || '';

        const time = document.createElement('div');
        time.className = 'yzm-summary-timeline-time';
        time.textContent = item.time;
        timeWrap.append(date, time);

        const event = document.createElement('div');
        event.className = 'yzm-summary-timeline-event';
        event.textContent = item.event;

        row.append(dot, timeWrap, event);
        return row;
    }

    function getActiveTableItem(root) {
        return root.querySelector('.yzm-nav-table-active');
    }

    function getModalHost(root) {
        return root.querySelector('.yzm-shell') || root;
    }

    function getGlobalModalHost(root) {
        const memoryRoot = document.getElementById(ROOT_ID) || root;
        let host = document.getElementById(GLOBAL_MODAL_ROOT_ID);
        if (!host) {
            host = document.createElement('div');
            host.id = GLOBAL_MODAL_ROOT_ID;
            host.className = 'yzm-global-modal-root';
            document.body.appendChild(host);
        }
        const shellTheme = memoryRoot?.querySelector?.('.yzm-shell')?.dataset?.yzmTheme || getSavedTheme();
        host.dataset.yzmTheme = shellTheme === 'dark' ? 'dark' : 'light';
        bindGlobalModalLayer(host);
        bindPluginTextControlIsolation(host);
        return host;
    }

    function bindGlobalModalLayer(host) {
        if (!host || host._yzmModalLayerObserver) return;
        const sync = (bringToFront = false) => {
            const hasModal = host.childElementCount > 0;
            if (hasModal && host.parentElement === document.body && document.body.lastElementChild !== host) {
                document.body.appendChild(host);
            }
            // A body-level z-index cannot cover a shell in the browser top layer.
            if (typeof host.showPopover === 'function' && typeof host.hidePopover === 'function') {
                host.setAttribute('popover', 'manual');
                try {
                    if (bringToFront === true && hasModal && isShellPopoverOpen(host)) host.hidePopover();
                    if (hasModal && !isShellPopoverOpen(host)) host.showPopover();
                    else if (!hasModal && isShellPopoverOpen(host)) host.hidePopover();
                } catch (error) {
                    host.removeAttribute('popover');
                    console.warn('[yuzuki-Memory] Global modal top-layer fallback active.', error);
                }
            }
        };
        const observer = new MutationObserver(() => sync());
        observer.observe(host, { childList: true });
        host._yzmModalLayerObserver = observer;
        host._yzmSyncModalLayer = sync;
        sync();
    }

    function closeModalElement(modal) {
        if (typeof modal?._yzmClose === 'function') modal._yzmClose();
        else removePluginElement(modal);
    }

    function removeModal(root, selector = '.yzm-structure-modal') {
        closeModalElement(getModalHost(root).querySelector(selector));
    }

    function removeGlobalModal(root, selector = '.yzm-structure-modal') {
        closeModalElement(getGlobalModalHost(root).querySelector(selector));
    }

    function getCurrentPluginVersion() {
        return String(YuzukiMemory.version || '').replace(/^v+/i, '').trim() || '0.0.0';
    }

    function openUpdateNoticeDialog(root, options = {}) {
        const version = getCurrentPluginVersion();
        const markSeen = options.markSeen !== false;
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-update-notice-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-update-notice-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-update-notice-dialog';
        dialog.setAttribute('aria-label', '更新通知');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = `更新通知 v${version}`;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭更新通知');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const content = document.createElement('div');
        content.className = 'yzm-update-notice-content';

        const intro = document.createElement('p');
        intro.textContent = '本次更新内容：';
        const list = document.createElement('ul');
        [
            '【新增】适配 Command Code 官方 API，自动为每个聊天生成并发送会话 ID，无需手动填写。',
            '【修复】切换预设等操作触发聊天重新加载时，插件可能误判楼层已删除，导致除记忆总结外的表格被清空。'
        ].forEach((text) => {
            const item = document.createElement('li');
            item.textContent = text;
            list.appendChild(item);
        });
        content.append(intro, list);

        const actions = document.createElement('div');
        actions.className = 'yzm-structure-actions yzm-update-notice-actions';
        const confirm = createButton('知道了', 'yzm-add-table-confirm');
        actions.appendChild(confirm);

        dialog.append(header, content, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const markSeenAndClose = () => {
            if (markSeen) localStorage.setItem(UPDATE_NOTICE_VERSION_STORAGE_KEY, version);
            removePluginElement(overlay);
            document.removeEventListener('keydown', handleKeydown);
        };
        const handleKeydown = (event) => {
            if (event.key === 'Escape') markSeenAndClose();
        };
        close.onclick = markSeenAndClose;
        confirm.onclick = markSeenAndClose;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) markSeenAndClose();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        document.addEventListener('keydown', handleKeydown);
        confirm.focus();
    }

    function maybeShowUpdateNotice(root) {
        const version = getCurrentPluginVersion();
        if (!version) return;
        if (localStorage.getItem(UPDATE_NOTICE_VERSION_STORAGE_KEY) === version) return;
        window.setTimeout(() => {
            const shell = root?.querySelector?.('.yzm-shell');
            if (!shell || shell.hidden) return;
            if (localStorage.getItem(UPDATE_NOTICE_VERSION_STORAGE_KEY) === version) return;
            openUpdateNoticeDialog(root);
        }, 120);
    }

    function isSummaryCoreCharacterColumn(column = '') {
        return /^(核心角色|角色名|主视角|character)$/i.test(cleanColumnName(column));
    }

    function uniqueNormalizedColumns(columns = []) {
        const seen = new Set();
        return columns
            .map(normalizeColumnDefinition)
            .filter(Boolean)
            .filter((column) => {
                const key = cleanColumnName(column);
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
    }

    function ensureMemorySummaryColumns(columns = [], kind = 'main') {
        const normalized = uniqueNormalizedColumns(columns);
        const hasTitle = normalized.some((column) => cleanColumnName(column) === '总结标题');
        const hasCore = normalized.some(isSummaryCoreCharacterColumn);
        const next = hasTitle ? normalized : ['总结标题', ...normalized];
        if (kind === 'branch' && !hasCore) next.splice(1, 0, '核心角色');
        return next.filter((column) => kind === 'branch' || !isSummaryCoreCharacterColumn(column));
    }

    function getSpecialStructureSets(table) {
        if (table?.id === 'plot_summary') {
            const columns = table.columns || [];
            const main = columns.find((column) => cleanColumnName(column) === '主线') || '#主线';
            const branch = columns.find((column) => cleanColumnName(column) === '支线') || '#支线';
            return [
                { key: 'main', label: '主线摘要结构', columns: [main] },
                { key: 'branch', label: '支线摘要结构', columns: [branch] },
            ];
        }
        if (table?.id === 'memory_summary') {
            const columns = table.columns?.length ? table.columns : ['总结标题', '核心角色', '楼层数', '总结内容', '未解决问题', '备注'];
            return [
                { key: 'main', label: '主线总结结构', columns: ensureMemorySummaryColumns(columns, 'main') },
                { key: 'branch', label: '支线总结结构', columns: ensureMemorySummaryColumns(columns, 'branch') },
            ];
        }
        return null;
    }

    function getGlobalStructureColumnNames(tableId) {
        return new Set((getStorage()?.getGlobalTableColumns?.(tableId) || [])
            .map((entry) => cleanColumnName(entry?.definition))
            .filter(Boolean));
    }

    function formatStructureColumnForEditor(column, globalNames) {
        const definition = normalizeColumnDefinition(column);
        const name = cleanColumnName(definition);
        if (!definition || !name || !globalNames?.has(name)) return definition;
        const modifiers = definition.slice(0, definition.length - name.length);
        return `${modifiers}[${name}]`;
    }

    function createStructureColumnsField(labelText, columns = [], tableId = '') {
        const field = document.createElement('label');
        field.className = 'yzm-record-field yzm-record-field-wide';
        const label = document.createElement('span');
        label.className = 'yzm-record-field-label';
        label.textContent = labelText;
        const textarea = document.createElement('textarea');
        textarea.className = 'yzm-structure-columns-input';
        const globalNames = getGlobalStructureColumnNames(tableId);
        textarea.value = columns.map((column) => formatStructureColumnForEditor(column, globalNames)).join(', ');
        textarea.setAttribute('aria-label', labelText);
        textarea.dataset.yzmStructureColumns = labelText;
        field.append(label, textarea);
        return field;
    }

    function parseStructureColumnToken(value) {
        const source = String(value || '').trim();
        if (!source) return null;
        const globalMatch = source.match(/^([#*]*)\s*\[\s*([#*]*)\s*([^\]]+?)\s*\]$/);
        if (globalMatch) {
            const definition = normalizeColumnDefinition(`${globalMatch[1]}${globalMatch[2]}${globalMatch[3]}`);
            return definition ? { definition, global: true } : null;
        }
        const definition = normalizeColumnDefinition(source);
        return definition ? { definition, global: false } : null;
    }

    function parseStructureColumnsDetailed(value) {
        return String(value || '')
            .split(/[,，\n]/)
            .map(parseStructureColumnToken)
            .filter(Boolean);
    }

    function uniqueStructureColumnEntries(entries = []) {
        const byName = new Map();
        entries.forEach((entry) => {
            const name = cleanColumnName(entry?.definition);
            if (!name) return;
            const existing = byName.get(name);
            if (!existing) {
                byName.set(name, { definition: entry.definition, global: entry.global === true });
            } else if (entry.global === true) {
                existing.definition = entry.definition;
                existing.global = true;
            }
        });
        return [...byName.values()];
    }

    function readStructureColumnEntries(textarea) {
        return uniqueStructureColumnEntries(parseStructureColumnsDetailed(textarea?.value));
    }

    function createGlobalStructureColumnEntries(columns, entries) {
        const globalNames = new Set(entries.filter((entry) => entry.global).map((entry) => cleanColumnName(entry.definition)));
        return columns.map((definition, index) => ({ definition, index }))
            .filter((entry) => globalNames.has(cleanColumnName(entry.definition)));
    }

    function formatCharacterStatusStructure(table) {
        const definitions = (table?.columns || []).map(normalizeColumnDefinition).filter(Boolean);
        const globalNames = getGlobalStructureColumnNames(table?.id);
        const formatGroup = (group) => group.map((column) => formatStructureColumnForEditor(column, globalNames)).join(', ');
        const breaks = getCharacterStatusBreaks(table, definitions.length);
        if (breaks) {
            return [
                definitions.slice(0, breaks[0]),
                definitions.slice(breaks[0], breaks[1]),
                definitions.slice(breaks[1], breaks[2]),
                definitions.slice(breaks[2]),
            ].map(formatGroup).join('；');
        }

        const layout = inferCharacterStatusColumnLayout(table);
        const definitionsByName = new Map(definitions.map((column) => [cleanColumnName(column), column]));
        const toDefinitions = (columns) => columns.map((column) => definitionsByName.get(column)).filter(Boolean);
        return [
            [definitions[0], ...toDefinitions(layout.headerColumns)].filter(Boolean),
            toDefinitions(layout.overviewColumns),
            toDefinitions(layout.attributeColumns),
            toDefinitions(layout.transactionColumns),
        ].map(formatGroup).join('；');
    }

    function readCharacterStatusStructure(textarea) {
        const segments = String(textarea?.value || '').split(/[;；]/);
        if (segments.length !== 4) return null;

        const seen = new Set();
        const groups = segments.map((segment) => parseStructureColumnsDetailed(segment).filter((entry) => {
            const name = cleanColumnName(entry?.definition);
            if (!name || seen.has(name)) return false;
            seen.add(name);
            return true;
        }));
        if (!groups[0].length) return null;

        const columns = groups.flat().map((entry) => entry.definition);
        const globalColumns = [];
        let absoluteIndex = 0;
        groups.forEach((group, section) => {
            group.forEach((entry, sectionIndex) => {
                if (entry.global) {
                    globalColumns.push({
                        definition: entry.definition,
                        index: absoluteIndex,
                        section,
                        sectionIndex,
                    });
                }
                absoluteIndex += 1;
            });
        });

        return {
            columns,
            globalColumns,
            breaks: [
                groups[0].length,
                groups[0].length + groups[1].length,
                groups[0].length + groups[1].length + groups[2].length,
            ],
        };
    }

    function openTableEditor(root, item = getActiveTableItem(root)) {
        const tableId = item?.dataset?.yzmTableId;
        const table = getTables().find((entry) => entry.id === tableId);
        if (!table) return;

        const modalHost = getModalHost(root);
        removeModal(root);

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog';
        dialog.setAttribute('aria-label', '表格结构编辑器');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = '表格结构';

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭表格结构编辑器');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const nameInput = document.createElement('input');
        nameInput.className = 'yzm-structure-name-input';
        nameInput.type = 'text';
        nameInput.value = table.name;
        nameInput.setAttribute('aria-label', '表格名称');

        const specialSets = getSpecialStructureSets(table);
        let columnsInput = null;
        const columnsWrap = document.createElement('div');
        columnsWrap.className = 'yzm-record-fields';
        if (specialSets) {
            specialSets.forEach((set) => {
                const field = createStructureColumnsField(set.label, set.columns, table.id);
                field.querySelector('textarea').dataset.yzmStructureKind = set.key;
                columnsWrap.appendChild(field);
            });
        } else {
            columnsInput = document.createElement('textarea');
            columnsInput.className = 'yzm-structure-columns-input';
            columnsInput.value = table.id === 'character_status'
                ? formatCharacterStatusStructure(table)
                : table.columns
                    .map((column) => formatStructureColumnForEditor(column, getGlobalStructureColumnNames(table.id)))
                    .join(', ');
            columnsInput.setAttribute('aria-label', '列名列表');
            columnsWrap.appendChild(columnsInput);
        }

        const iconPicker = document.createElement('div');
        iconPicker.className = 'yzm-icon-picker';
        getCustomTableIconChoices(table).forEach((iconMeta) => {
            const iconButton = createButton('', table.icon === iconMeta.id ? 'yzm-icon-choice yzm-icon-choice-active' : 'yzm-icon-choice');
            iconButton.dataset.yzmIconId = iconMeta.id;
            iconButton.title = iconMeta.label;
            iconButton.setAttribute('aria-label', iconMeta.label);
            iconButton.append(createIconNode(iconMeta.className, ''));
            iconPicker.appendChild(iconButton);
        });

        const hint = document.createElement('div');
        hint.className = 'yzm-structure-hint';
        hint.textContent = table.id === 'character_status'
            ? '用三个分号分为头部信息；状态总览；基础属性；事务。头部信息最多显示三个字段。# 表示追加，* 表示仅空值写入；[列名] 表示全局新增，也支持 #[列名]、*[列名]。未加方括号的新增列仅当前会话生效。'
            : '列名用逗号分隔；# 表示自动更新时追加，* 表示仅空值写入；[列名] 表示全局新增，也支持 #[列名]、*[列名]。未加方括号的新增列仅当前会话生效。';

        const actions = document.createElement('div');
        actions.className = 'yzm-structure-actions';
        const save = createButton('保存', 'yzm-add-table-confirm yzm-structure-save');
        actions.appendChild(save);

        header.append(title, close);
        dialog.append(header, nameInput, iconPicker, columnsWrap, hint, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => {
            removePluginElement(overlay);
            document.removeEventListener('keydown', handleKeydown);
        };

        const handleKeydown = (event) => {
            if (event.key === 'Escape') closeModal();
        };

        let nextIcon = table.icon;

        const applyStructure = () => {
            const nextName = nameInput.value.trim() || table.name;
            const characterStatusStructure = table.id === 'character_status'
                ? readCharacterStatusStructure(columnsInput)
                : null;
            let globalColumns = [];
            if (table.id === 'character_status' && !characterStatusStructure) {
                window.alert('角色状态结构需要使用三个分号，依次分隔头部信息、状态总览、基础属性和事务。');
                return;
            }
            table.name = nextName;
            table.icon = nextIcon;
            if (specialSets) {
                const mainEntries = readStructureColumnEntries(columnsWrap.querySelector('[data-yzm-structure-kind="main"]'));
                const branchEntries = readStructureColumnEntries(columnsWrap.querySelector('[data-yzm-structure-kind="branch"]'));
                const mainColumns = mainEntries.map((entry) => entry.definition);
                const branchColumns = branchEntries.map((entry) => entry.definition);
                table.columns = table.id === 'memory_summary'
                    ? uniqueNormalizedColumns([
                        ...ensureMemorySummaryColumns(mainColumns, 'main'),
                        ...ensureMemorySummaryColumns(branchColumns, 'branch'),
                    ])
                    : uniqueNormalizedColumns([...mainColumns, ...branchColumns]);
                globalColumns = createGlobalStructureColumnEntries(table.columns, [...mainEntries, ...branchEntries]);
            } else if (characterStatusStructure) {
                table.columns = characterStatusStructure.columns;
                table.characterStatusBreaks = characterStatusStructure.breaks;
                globalColumns = characterStatusStructure.globalColumns;
            } else {
                const entries = readStructureColumnEntries(columnsInput);
                table.columns = entries.map((entry) => entry.definition);
                globalColumns = createGlobalStructureColumnEntries(table.columns, entries);
            }
            getStorage()?.setGlobalTableColumns?.(table.id, globalColumns);
            if (!isBuiltInTable(table.id)) {
                const globalTable = loadGlobalCustomTables().find((entry) => entry.id === table.id);
                upsertGlobalCustomTable({
                    ...table,
                    columns: globalTable?.columns?.length ? globalTable.columns : table.columns,
                });
            }

            item.querySelector('[data-yzm-table-name]')?.replaceChildren(createTableIcon(table), document.createTextNode(nextName));

            if (item.classList.contains('yzm-nav-table-active')) {
                root.querySelector('.yzm-current-table-title')?.replaceChildren(createTableIcon(table), createCurrentTableTitleText(nextName));
            }
            saveState();
            renderWorkspaceList(root);
            renderTableWorkspace(root);
            bindPanelInteractions(root);
            closeModal();
        };

        iconPicker.addEventListener('click', (event) => {
            const target = event.target instanceof Element ? event.target : null;
            const button = target?.closest('.yzm-icon-choice');
            if (!button) return;

            nextIcon = button.dataset.yzmIconId || nextIcon;
            iconPicker.querySelectorAll('.yzm-icon-choice-active').forEach((node) => node.classList.remove('yzm-icon-choice-active'));
            button.classList.add('yzm-icon-choice-active');
        });
        save.addEventListener('click', applyStructure);
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => {
            event.stopPropagation();
        });
        document.addEventListener('keydown', handleKeydown);
    }

    function setActiveRecordAfterRecordListChange(table) {
        if (!table || table.id === 'plot_summary') return;
        const activeRecordId = getActiveRecordId(table.id);
        const records = getRecords(table.id);
        if (records.some((record) => record.id === activeRecordId)) return;

        getState().activeRecordIds = getState().activeRecordIds && typeof getState().activeRecordIds === 'object' ? getState().activeRecordIds : {};
        getState().activeRecordIds[table.id] = records.find((record) => !record.hidden)?.id || records[0]?.id || '';
    }

    function refreshAfterRecordOrganizerChange(root, table) {
        setActiveRecordAfterRecordListChange(table);
        const saved = saveState({ force: true, saveOrigin: 'manual' });
        if (!saved) {
            window.alert('当前会话尚未就绪，整理操作未保存。');
            memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
        } else {
            dispatchManualStateUpdated({ source: 'organizer', tableId: table?.id || '' });
        }
        renderWorkspaceList(root);
        renderTableWorkspace(root);
        bindPanelInteractions(root);
        return saved;
    }

    function getRecordOrganizerMeta(table, record) {
        const columns = table?.columns || [];
        const primaryColumn = getPrimaryColumn(table);
        const secondary = columns
            .filter((column) => column !== primaryColumn)
            .map((column) => getRecordValue(record, column).trim())
            .filter(Boolean)
            .slice(0, 2)
            .join(' · ');
        return secondary || `ID: ${record.id}`;
    }

    function createRecordOrganizerRow(table, record, index) {
        const autoVectorEnabled = isTableAutoVectorizeEnabled(table?.id);
        const row = document.createElement('div');
        row.className = isRecordDisplayedAsVectorized(table?.id, record)
            ? 'yzm-organizer-row yzm-organizer-row-hidden'
            : 'yzm-organizer-row';
        if (autoVectorEnabled) row.classList.add('yzm-organizer-row-auto-vector');
        row.dataset.yzmOrganizerRecordId = record.id;

        const checkbox = document.createElement('input');
        checkbox.className = 'yzm-organizer-check';
        checkbox.type = 'checkbox';
        checkbox.setAttribute('aria-label', `选择 ${getRecordTitle(table, record)}`);

        const indexNode = document.createElement('span');
        indexNode.className = 'yzm-organizer-index';
        indexNode.textContent = String(index + 1);

        const text = document.createElement('div');
        text.className = 'yzm-organizer-text';
        const title = document.createElement('strong');
        title.textContent = getRecordTitle(table, record);
        const meta = document.createElement('span');
        meta.textContent = getRecordOrganizerMeta(table, record);
        text.append(title, meta);

        const handle = createIconButton('拖动排序', 'fa-solid fa-grip-lines', 'yzm-organizer-drag-handle');
        handle.dataset.yzmOrganizerDragHandle = 'true';
        handle.setAttribute('aria-label', `拖动 ${getRecordTitle(table, record)} 排序`);

        row.append(checkbox, indexNode, text);
        if (autoVectorEnabled) {
            const resident = document.createElement('label');
            resident.className = isAutoVectorResident(record)
                ? 'yzm-organizer-heart yzm-organizer-heart-on'
                : 'yzm-organizer-heart';
            resident.title = isAutoVectorResident(record) ? '取消常驻，恢复自动向量化' : '设为常驻发送，不自动向量化';
            const residentCheck = document.createElement('input');
            residentCheck.type = 'checkbox';
            residentCheck.checked = isAutoVectorResident(record);
            residentCheck.className = 'yzm-organizer-heart-check';
            residentCheck.dataset.yzmOrganizerResident = 'true';
            residentCheck.setAttribute('aria-label', `${getRecordTitle(table, record)}常驻发送`);
            const heart = createIconNode(isAutoVectorResident(record) ? 'fa-solid fa-heart' : 'fa-regular fa-heart', '');
            resident.append(residentCheck, heart);
            row.appendChild(resident);
        }
        row.appendChild(handle);
        return row;
    }

    function formatPlotOrganizerTitle(entry) {
        const date = String(entry?.date || '').trim();
        const startTime = String(entry?.startTime || '').trim();
        const endTime = String(entry?.endTime || '').trim();
        const timeRange = startTime && startTime !== '—'
            ? [startTime, endTime && endTime !== '—' ? endTime : ''].filter(Boolean).join('-')
            : '';
        return [date, timeRange].filter(Boolean).join(' ') || entry?.title || '未记录时间';
    }

    function createPlotOrganizerRow(entry, index) {
        const row = document.createElement('div');
        row.className = entry.hidden ? 'yzm-organizer-row yzm-organizer-row-hidden' : 'yzm-organizer-row';
        row.dataset.yzmOrganizerRecordId = entry.id;
        const displayTitle = formatPlotOrganizerTitle(entry);
        const sourceFloorText = getPlotSourceFloorText(entry?.meta);

        const checkbox = document.createElement('input');
        checkbox.className = 'yzm-organizer-check';
        checkbox.type = 'checkbox';
        checkbox.setAttribute('aria-label', `选择 ${displayTitle}`);

        const indexNode = document.createElement('span');
        indexNode.className = 'yzm-organizer-index';
        indexNode.textContent = String(index + 1);

        const text = document.createElement('div');
        text.className = 'yzm-organizer-text';
        const title = document.createElement('strong');
        title.textContent = [displayTitle, sourceFloorText ? `楼层 ${sourceFloorText}` : ''].filter(Boolean).join(' · ');
        const meta = document.createElement('span');
        meta.textContent = entry.text || entry.raw || '未填写事件概要';
        text.append(title, meta);

        const handle = createIconButton('拖动排序', 'fa-solid fa-grip-lines', 'yzm-organizer-drag-handle');
        handle.dataset.yzmOrganizerDragHandle = 'true';
        handle.setAttribute('aria-label', `拖动 ${displayTitle} 排序`);

        row.append(checkbox, indexNode, text, handle);
        return row;
    }

    function renderRecordOrganizerList(list, table) {
        if (table?.id === 'plot_summary') {
            const record = getPlotSummaryRecord({ save: false });
            const entries = getPlotSummaryItemEntries(record, activePlotSummaryKind);
            if (!entries.length) {
                const empty = document.createElement('div');
                empty.className = 'yzm-organizer-empty';
                empty.append(createIconNode('fa-regular fa-folder-open', ''), document.createTextNode(`当前${getPlotSummaryLabel(activePlotSummaryKind)}暂无条目`));
                list.replaceChildren(empty);
                return;
            }
            list.replaceChildren(...entries.map((entry, index) => createPlotOrganizerRow(entry, index)));
            return;
        }

        const records = isTableAutoVectorizeEnabled(table.id)
            ? getPrimaryDisplayRecords(table.id)
            : getRecords(table.id);
        if (!records.length) {
            const empty = document.createElement('div');
            empty.className = 'yzm-organizer-empty';
            empty.append(createIconNode('fa-regular fa-folder-open', ''), document.createTextNode('当前表暂无条目'));
            list.replaceChildren(empty);
            return;
        }

        const ordered = table.id === FIXED_TABLE_ID ? getStorage().sortSummaryRecords(records) : records;
        list.replaceChildren(...ordered.map((record, index) => createRecordOrganizerRow(table, record, index)));
    }

    function bindRecordOrganizerDrag(root, table, list, rerenderOrganizer) {
        if (list.dataset.yzmDragBound === 'true') return;
        list.dataset.yzmDragBound = 'true';

        let dragState = null;
        const getRowIds = () => [...list.querySelectorAll('.yzm-organizer-row')]
            .map((row) => row.dataset.yzmOrganizerRecordId)
            .filter(Boolean);
        const saveDomOrder = () => {
            const orderedIds = getRowIds();
            const originalIds = dragState?.originalIds || [];
            if (orderedIds.join('\u0001') === originalIds.join('\u0001')) return false;

            if (table?.id === 'plot_summary') {
                const record = getPlotSummaryRecord({ save: false });
                const kind = activePlotSummaryKind;
                const field = getPlotSummaryField(kind);
                const lines = getPlotSummaryLines(record, kind);
                const hiddenStates = normalizePlotItemHiddenStates(record, kind, lines.length);
                const metaList = normalizePlotItemMeta(record, kind, lines.length);
                const indexes = orderedIds
                    .map((id) => getPlotOrganizerEntryIndex(id))
                    .filter((index) => index > -1 && index < lines.length);
                record.values = record.values && typeof record.values === 'object' ? record.values : {};
                record.values[field] = indexes.map((index) => lines[index]).filter(Boolean).join('\n');
                setPlotItemHiddenStates(record, kind, indexes.map((index) => hiddenStates[index]));
                setPlotItemMeta(record, kind, indexes.map((index) => metaList[index]).filter(Boolean));
                activePlotSummaryKind = getPlotSummaryKindKey(kind);
                return true;
            }

            if (table.id === FIXED_TABLE_ID) {
                const ordered = getStorage().setSummaryOrder(getRecords(table.id), orderedIds);
                if (!ordered) {
                    rerenderOrganizer();
                    return false;
                }
                getState().records[table.id] = ordered;
                return true;
            }
            const recordMap = new Map(getRecords(table.id).map((record) => [record.id, record]));
            getState().records[table.id] = orderedIds
                .map((id) => recordMap.get(id))
                .filter(Boolean);
            return true;
        };

        list.addEventListener('pointerdown', (event) => {
            const target = event.target instanceof Element ? event.target : null;
            const handle = target?.closest('[data-yzm-organizer-drag-handle]');
            const row = handle?.closest('.yzm-organizer-row');
            if (!handle || !row || dragState || event.button !== 0) return;

            event.preventDefault();
            event.stopPropagation();
            row.classList.add('yzm-organizer-row-dragging');
            // Moving the row can release pointer capture on its handle.
            list.setPointerCapture?.(event.pointerId);
            dragState = {
                pointerId: event.pointerId,
                row,
                frame: null,
                originalIds: getRowIds(),
            };
        });

        const moveRow = () => {
            if (!dragState || !list.isConnected) return;
            const { row, clientY } = dragState;
            dragState.frame = null;
            const bounds = list.getBoundingClientRect();
            const edge = Math.min(40, bounds.height / 4);
            const delta = clientY < bounds.top + edge ? -8 : clientY > bounds.bottom - edge ? 8 : 0;
            const previous = list.scrollTop;
            if (delta) list.scrollTop += delta;
            if (list.scrollTop !== previous) dragState.frame = requestAnimationFrame(moveRow);
            const rows = [...list.querySelectorAll('.yzm-organizer-row:not(.yzm-organizer-row-dragging)')];
            let placed = false;
            rows.some((targetRow) => {
                const rect = targetRow.getBoundingClientRect();
                if (clientY < rect.top + rect.height / 2) {
                    if (row.nextElementSibling !== targetRow) list.insertBefore(row, targetRow);
                    placed = true;
                    return true;
                }
                return false;
            });
            if (!placed && row.nextElementSibling) list.appendChild(row);
        };
        list.addEventListener('pointermove', (event) => {
            if (!dragState || event.pointerId !== dragState.pointerId) return;
            event.preventDefault();
            dragState.clientY = event.clientY;
            if (dragState.frame === null) moveRow();
        });

        const finishDrag = (event) => {
            if (!dragState || event.pointerId !== dragState.pointerId) return;
            event.preventDefault();

            const { row, frame } = dragState;
            if (frame !== null) cancelAnimationFrame(frame);
            row.classList.remove('yzm-organizer-row-dragging');

            if (saveDomOrder()) {
                refreshAfterRecordOrganizerChange(root, table);
                rerenderOrganizer();
            }
            dragState = null;
        };

        list.addEventListener('pointerup', finishDrag);
        const cancelDrag = (event) => {
            if (!dragState || event.pointerId !== dragState.pointerId) return;
            if (dragState.frame !== null) cancelAnimationFrame(dragState.frame);
            dragState.row.classList.remove('yzm-organizer-row-dragging');
            dragState = null;
            rerenderOrganizer();
        };
        list.addEventListener('pointercancel', cancelDrag);
        list.addEventListener('lostpointercapture', cancelDrag);
    }

    function getSelectedOrganizerRecordIds(dialog) {
        return [...dialog.querySelectorAll('.yzm-organizer-row .yzm-organizer-check:checked')]
            .map((checkbox) => checkbox.closest('.yzm-organizer-row')?.dataset?.yzmOrganizerRecordId)
            .filter(Boolean);
    }

    function getOrganizerToggleMode(table, ids) {
        if (table?.id === 'plot_summary') {
            const idSet = new Set(ids);
            const record = getPlotSummaryRecord({ save: false });
            const entries = getPlotSummaryItemEntries(record, activePlotSummaryKind).filter((entry) => idSet.has(entry.id));
            if (!entries.length) return 'hide';
            return entries.some((entry) => !entry.hidden) ? 'hide' : 'show';
        }

        const idSet = new Set(ids);
        const records = getRecords(table.id).filter((record) => idSet.has(record.id));
        if (!records.length) return 'hide';
        return records.some((record) => !record.hidden) ? 'hide' : 'show';
    }

    function applyPlotOrganizerBatch(root, table, action, ids) {
        const record = getPlotSummaryRecord({ save: false });
        if (!record || !ids.length) return;

        const kind = getPlotSummaryKindKey(activePlotSummaryKind);
        const field = getPlotSummaryField(kind);
        const lines = getPlotSummaryLines(record, kind);
        const hiddenStates = normalizePlotItemHiddenStates(record, kind, lines.length);
        const metaList = normalizePlotItemMeta(record, kind, lines.length);
        const selectedIndexes = [...new Set(ids
            .map((id) => getPlotOrganizerEntryIndex(id))
            .filter((index) => index > -1 && index < lines.length))]
            .sort((a, b) => a - b);
        if (!selectedIndexes.length) return;

        if (action === 'delete') {
            if (!window.confirm(`确定删除选中的 ${selectedIndexes.length} 个${getPlotSummaryLabel(kind)}条目吗？`)) return;
            record.values = record.values && typeof record.values === 'object' ? record.values : {};
            const selectedSet = new Set(selectedIndexes);
            YuzukiMemory.BranchSnapshot?.markDeletedPlotItems?.(record, selectedIndexes.map((index) => ({
                kind,
                index,
                raw: lines[index],
                meta: metaList[index] || null,
            })));
            record.values[field] = lines.filter((_, index) => !selectedSet.has(index)).join('\n');
            setPlotItemHiddenStates(record, kind, hiddenStates.filter((_, index) => !selectedSet.has(index)));
            setPlotItemMeta(record, kind, metaList.filter((_, index) => !selectedSet.has(index)));
        } else {
            const nextAction = action === 'toggle' ? getOrganizerToggleMode(table, ids) : action;
            selectedIndexes.forEach((index) => {
                hiddenStates[index] = nextAction === 'hide';
            });
            setPlotItemHiddenStates(record, kind, hiddenStates);
        }

        activePlotSummaryKind = kind;
        refreshAfterRecordOrganizerChange(root, table);
    }

    function updateRecordOrganizerSelection(dialog) {
        const table = getActiveTable();
        const autoVectorEnabled = isTableAutoVectorizeEnabled(table?.id);
        const rows = [...dialog.querySelectorAll('.yzm-organizer-row')];
        const selectedCount = rows.filter((row) => row.querySelector('.yzm-organizer-check')?.checked).length;
        const count = dialog.querySelector('.yzm-organizer-selected-count');
        const selectAll = dialog.querySelector('.yzm-organizer-select-all');
        const batchButtons = dialog.querySelectorAll('[data-yzm-organizer-batch]');
        const toggleButton = dialog.querySelector('[data-yzm-organizer-batch="toggle"]');
        const vectorizeButton = dialog.querySelector('[data-yzm-organizer-batch="vectorize"]');

        if (count) count.textContent = `已选 ${selectedCount} 项`;
        if (selectAll) {
            selectAll.checked = rows.length > 0 && selectedCount === rows.length;
            selectAll.indeterminate = selectedCount > 0 && selectedCount < rows.length;
        }
        batchButtons.forEach((button) => {
            button.disabled = selectedCount === 0;
        });
        if (toggleButton && table) {
            const mode = getOrganizerToggleMode(table, getSelectedOrganizerRecordIds(dialog));
            const icon = toggleButton.querySelector('i');
            const label = toggleButton.querySelector('span');
            if (icon) {
                icon.classList.toggle('fa-eye', mode === 'show');
                icon.classList.toggle('fa-eye-slash', mode === 'hide');
            }
            if (label) label.textContent = '显/隐';
            toggleButton.title = mode === 'show' ? '显示选中条目' : '隐藏选中条目';
            toggleButton.setAttribute('aria-label', toggleButton.title);
            if (autoVectorEnabled) {
                toggleButton.disabled = true;
                toggleButton.title = '自动向量化开启时，请使用爱心设置常驻发送';
                toggleButton.setAttribute('aria-label', toggleButton.title);
            }
        }
        if (vectorizeButton) {
            vectorizeButton.hidden = !['character_profile', 'item_tracking', 'world_setting'].includes(table?.id);
            vectorizeButton.disabled = selectedCount === 0;
            vectorizeButton.title = '手动向量化选中条目';
            vectorizeButton.setAttribute('aria-label', vectorizeButton.title);
        }
    }

    function openRecordOrganizer(root) {
        const table = getActiveTable();
        if (!table) return;

        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-record-organizer-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-record-organizer-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-record-organizer-dialog';
        dialog.setAttribute('aria-label', '条目整理');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = table.id === 'plot_summary' ? `${getPlotSummaryLabel(activePlotSummaryKind)} · 条目整理` : `${table.name} · 条目整理`;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭条目整理');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const toolbar = document.createElement('div');
        toolbar.className = 'yzm-organizer-toolbar';

        const selectLabel = document.createElement('label');
        selectLabel.className = 'yzm-organizer-select-label';
        const selectAll = document.createElement('input');
        selectAll.className = 'yzm-organizer-select-all';
        selectAll.type = 'checkbox';
        const selectedCount = document.createElement('span');
        selectedCount.className = 'yzm-organizer-selected-count';
        selectedCount.textContent = '已选 0 项';
        selectLabel.append(selectAll, selectedCount);

        const actions = document.createElement('div');
        actions.className = 'yzm-organizer-actions';
        const toggleButton = createIconButton('显/隐', 'fa-solid fa-eye-slash', 'yzm-organizer-action yzm-organizer-toggle');
        toggleButton.dataset.yzmOrganizerBatch = 'toggle';
        const autoVectorControl = document.createElement('div');
        autoVectorControl.className = 'yzm-organizer-auto-vector';
        autoVectorControl.hidden = !getManagedVectorTableConfig(table.id);
        const autoVectorLabel = document.createElement('span');
        autoVectorLabel.textContent = '自动';
        const autoVectorSwitch = createConfigSwitch(isTableAutoVectorizeEnabled(table.id));
        autoVectorSwitch.classList.add('yzm-organizer-auto-vector-switch');
        autoVectorSwitch.dataset.yzmOrganizerAutoVector = table.id;
        autoVectorSwitch.title = '自动向量化未标记爱心的条目';
        autoVectorSwitch.setAttribute('aria-label', '自动向量化');
        autoVectorControl.append(autoVectorLabel, autoVectorSwitch);
        const vectorizeButton = createIconButton('向量化', 'fa-solid fa-diagram-project', 'yzm-organizer-action yzm-organizer-vectorize');
        vectorizeButton.dataset.yzmOrganizerBatch = 'vectorize';
        vectorizeButton.hidden = !['character_profile', 'item_tracking', 'world_setting'].includes(table.id);
        const deleteButton = createIconButton('删除', 'fa-solid fa-trash-can', 'yzm-organizer-action yzm-organizer-danger');
        deleteButton.dataset.yzmOrganizerBatch = 'delete';
        const replayButton = createIconButton('重放', 'fa-solid fa-rotate-left', 'yzm-organizer-action');
        replayButton.hidden = table.id !== 'plot_summary';
        actions.append(replayButton, toggleButton, autoVectorControl, vectorizeButton, deleteButton);
        toolbar.append(selectLabel, actions);

        const list = document.createElement('div');
        list.className = 'yzm-organizer-list';
        renderRecordOrganizerList(list, table);

        const hint = document.createElement('div');
        hint.className = 'yzm-structure-hint';
        const resetOrder = createIconButton('恢复自动排序', 'fa-solid fa-rotate-left', 'yzm-organizer-action');
        const updateHint = () => {
            if (table.id === FIXED_TABLE_ID) {
                const manual = getStorage().hasManualSummaryOrder(getRecords(table.id));
                hint.textContent = manual ? '手动排序中，按列表顺序发送。 ' : '自动按篇章和楼层排序。拖动右侧双横线可调整发送顺序。';
                if (manual) hint.appendChild(resetOrder);
                return;
            }
            hint.textContent = isTableAutoVectorizeEnabled(table.id)
                ? '自动向量化已开启：未点亮爱心的条目会自动入库；点击向量化按钮时，仍按当前勾选项执行手动向量化。'
                : '隐藏会让选中条目不再通过表格变量注入；不会删除条目，也不会写入全局配置。';
        };
        updateHint();

        dialog.append(header, toolbar, list, hint);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);
        updateRecordOrganizerSelection(dialog);

        const closeModal = () => removePluginElement(overlay);
        const rerenderOrganizer = (selectedIds = null) => {
            renderRecordOrganizerList(list, table);
            if (selectedIds?.size) {
                list.querySelectorAll('.yzm-organizer-row').forEach((row) => {
                    row.querySelector('.yzm-organizer-check').checked = selectedIds.has(row.dataset.yzmOrganizerRecordId);
                });
            }
            updateRecordOrganizerSelection(dialog);
            updateHint();
        };
        resetOrder.onclick = () => {
            getState().records[table.id] = getStorage().setSummaryOrder(getRecords(table.id));
            refreshAfterRecordOrganizerChange(root, table);
            rerenderOrganizer();
        };
        replayButton.onclick = () => {
            const input = window.prompt('重放剧情摘要（主线和支线）：请输入楼层范围（含首尾），例如 0-50。缺失楼层自动跳过。', '0-50');
            if (input === null) return;
            try {
                const storage = getStorage();
                if (storage?.isSessionSwitching?.() || storage?.getCurrentSessionId?.() !== loadedSessionId) {
                    throw new Error('聊天正在切换，请稍后重新打开整理窗口。');
                }
                const result = YuzukiMemory.MemoryTagParser.preparePlotReplay(getState(), input);
                if (!result.added) {
                    window.alert(result.overlaps ? `发现 ${result.overlaps} 条重叠摘要，已全部跳过。` : '指定范围内没有可重放的剧情摘要。');
                    return;
                }
                if (result.overlaps && !window.confirm(`发现 ${result.overlaps} 条重叠摘要，将跳过；继续重放其余 ${result.added} 条吗？`)) return;
                getState().records[table.id] = result.records;
                if (refreshAfterRecordOrganizerChange(root, table)) {
                    rerenderOrganizer();
                    window.alert(`已从 ${result.foundFloors} 个楼层重放主线 ${result.addedByKind.main} 条、支线 ${result.addedByKind.branch} 条，保留来源楼层号。${result.overlaps ? `已跳过 ${result.overlaps} 条重叠摘要。` : ''}`);
                }
            } catch (error) {
                window.alert(String(error?.message || error));
            }
        };
        bindRecordOrganizerDrag(root, table, list, rerenderOrganizer);
        const applyBatch = async (action, ids) => {
            if (!ids.length) return;
            if (table.id === 'plot_summary') {
                applyPlotOrganizerBatch(root, table, action, ids);
                rerenderOrganizer();
                return;
            }

            const idSet = new Set(ids);
            const records = getRecords(table.id);

            if (action === 'delete') {
                if (!window.confirm(`确定删除选中的 ${ids.length} 个条目吗？`)) return;
                getState().records[table.id] = records.filter((record) => !idSet.has(record.id));
            } else if (action === 'vectorize' && getManagedVectorTableConfig(table.id)) {
                let removedVectorCount = 0;
                let restoredResidentCount = 0;
                const vectorConfig = getManagedVectorTableConfig(table.id);
                const isWorldSetting = table.id === 'world_setting';
                const isItemTracking = table.id === 'item_tracking';
                const syncFlag = vectorConfig.syncFlag;
                const itemLabel = vectorConfig.label;
                const selectedVectorChunks = records
                    .filter((record) => idSet.has(record.id))
                    .map((record) => recordToVectorChunk(table, record))
                    .filter(Boolean);
                const previousVectorStates = new Map(records.map((record) => [record.id, {
                    hasHidden: Object.prototype.hasOwnProperty.call(record, 'hidden'),
                    hidden: record.hidden,
                    hasSyncFlag: Object.prototype.hasOwnProperty.call(record, syncFlag),
                    syncFlag: record[syncFlag],
                    hasResident: Object.prototype.hasOwnProperty.call(record, 'autoVectorResident'),
                    resident: record.autoVectorResident,
                }]));
                const restorePreviousVectorStates = () => {
                    getRecords(table.id).forEach((record) => {
                        const previous = previousVectorStates.get(record.id);
                        if (!previous) return;
                        if (previous.hasHidden) record.hidden = previous.hidden;
                        else delete record.hidden;
                        if (previous.hasSyncFlag) record[syncFlag] = previous.syncFlag;
                        else delete record[syncFlag];
                        if (previous.hasResident) record.autoVectorResident = previous.resident;
                        else delete record.autoVectorResident;
                    });
                };
                records.forEach((record) => {
                    if (idSet.has(record.id)) {
                        if (record.autoVectorResident === true) restoredResidentCount += 1;
                        record.autoVectorResident = false;
                        record.hidden = true;
                        record[syncFlag] = true;
                        return;
                    }
                    if (record?.[syncFlag] === true) {
                        record.hidden = false;
                        record[syncFlag] = false;
                        removedVectorCount += 1;
                    }
                });
                if (!refreshAfterRecordOrganizerChange(root, table)) return;
                rerenderOrganizer();
                vectorizeButton.disabled = true;
                try {
                    const syncResult = isWorldSetting
                        ? await syncWorldSettingsToVectorBook({ vectorize: false })
                        : (isItemTracking
                            ? await syncItemTrackingToVectorBook({ vectorize: false })
                            : await syncCharacterProfilesToVectorBook({ vectorize: false }));
                    if (!syncResult?.success) {
                        throw new Error(syncResult?.error || `${itemLabel}向量书同步失败`);
                    }
                    const store = await ensureVectorStoreReady();
                    if (!store?.vectorizeBookChunks) throw new Error('向量书模块不支持选中条目向量化');
                    const vectorizeResult = await store.vectorizeBookChunks(syncResult.bookId, selectedVectorChunks);
                    if (!vectorizeResult.matched) throw new Error('所选条目没有可向量化内容');
                    if (vectorizeResult.pending > 0) {
                        const detail = String(vectorizeResult.error || '').trim();
                        throw new Error(`选中条目仍有 ${vectorizeResult.pending} 个分段未完成向量化${detail ? `：${detail}` : ''}`);
                    }
                    const added = vectorizeResult.count || 0;
                    const completedText = `已确认 ${vectorizeResult.done}/${vectorizeResult.matched} 个选中分段完成`;
                    const restoredText = restoredResidentCount ? `，其中 ${restoredResidentCount} 个已取消爱心常驻` : '';
                    const removedText = removedVectorCount ? `，已恢复 ${removedVectorCount} 个未选中的旧向量化${itemLabel}` : '';
                    window.alert(`已手动向量化选中的 ${ids.length} 个${itemLabel}，${completedText}，新增向量化 ${added} 条${restoredText}${removedText}。`);
                } catch (error) {
                    restorePreviousVectorStates();
                    if (refreshAfterRecordOrganizerChange(root, table)) {
                        scheduleManagedVectorTableSync(table.id, { force: true, delay: 0 });
                    }
                    rerenderOrganizer();
                    window.alert(String(error?.message || error || `${itemLabel}向量化失败`));
                } finally {
                    updateRecordOrganizerSelection(dialog);
                    if (activeWorkspaceView === 'vector') renderVectorWorkspace(root);
                }
                return;
            } else {
                const nextAction = action === 'toggle' ? getOrganizerToggleMode(table, ids) : action;
                records.forEach((record) => {
                    if (!idSet.has(record.id)) return;
                    record.hidden = nextAction === 'hide';
                    if (table.id === 'character_profile' && nextAction === 'show') {
                        record.characterVectorSynced = false;
                    }
                    if (table.id === 'item_tracking' && nextAction === 'show') {
                        record.itemTrackingVectorSynced = false;
                    }
                    if (table.id === 'world_setting' && nextAction === 'show') {
                        record.worldSettingVectorSynced = false;
                    }
                });
            }

            const saved = refreshAfterRecordOrganizerChange(root, table);
            if (saved && table.id === 'character_profile') scheduleCharacterVectorSync({ force: true });
            if (saved && table.id === 'item_tracking') scheduleItemTrackingVectorSync({ force: true });
            if (saved && table.id === 'world_setting') scheduleWorldSettingVectorSync({ force: true });
            rerenderOrganizer();
        };

        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => {
            event.stopPropagation();
            const target = event.target instanceof Element ? event.target : null;
            const autoSwitch = target?.closest('[data-yzm-organizer-auto-vector]');
            if (autoSwitch) {
                const enabled = setTableAutoVectorizeEnabled(table.id, !isTableAutoVectorizeEnabled(table.id));
                setConfigSwitchState(autoSwitch, enabled);
                if (!refreshAfterRecordOrganizerChange(root, table)) {
                    setConfigSwitchState(autoSwitch, isTableAutoVectorizeEnabled(table.id));
                    return;
                }
                rerenderOrganizer();
                scheduleManagedVectorTableSync(table.id, { force: true, delay: 0 });
                return;
            }
            const batchButton = target?.closest('[data-yzm-organizer-batch]');
            if (batchButton) {
                applyBatch(batchButton.dataset.yzmOrganizerBatch, getSelectedOrganizerRecordIds(dialog));
                return;
            }
        });
        dialog.addEventListener('change', (event) => {
            const target = event.target instanceof Element ? event.target : null;
            if (target?.matches('[data-yzm-organizer-resident]')) {
                const recordId = target.closest('.yzm-organizer-row')?.dataset?.yzmOrganizerRecordId || '';
                const record = getRecords(table.id).find((entry) => entry.id === recordId);
                const vectorConfig = getManagedVectorTableConfig(table.id);
                if (!record || !vectorConfig || !isTableAutoVectorizeEnabled(table.id)) {
                    rerenderOrganizer();
                    return;
                }
                const selectedIds = new Set(getSelectedOrganizerRecordIds(dialog));
                record.autoVectorResident = target.checked === true;
                if (record.autoVectorResident) {
                    record[vectorConfig.syncFlag] = false;
                    record.hidden = false;
                }
                if (refreshAfterRecordOrganizerChange(root, table)) {
                    scheduleManagedVectorTableSync(table.id, { force: true, delay: 0 });
                }
                rerenderOrganizer(selectedIds);
                return;
            }
            if (target?.classList.contains('yzm-organizer-select-all')) {
                dialog.querySelectorAll('.yzm-organizer-row .yzm-organizer-check').forEach((checkbox) => {
                    checkbox.checked = target.checked;
                });
            }
            updateRecordOrganizerSelection(dialog);
        });
    }

    function openAddTableDialog(root) {
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-add-table-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-add-table-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-add-table-dialog';
        dialog.setAttribute('aria-label', '新增表');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = '新增表';

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭新增表');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const nameInput = document.createElement('input');
        nameInput.className = 'yzm-structure-name-input';
        nameInput.type = 'text';
        nameInput.placeholder = '表名';
        nameInput.setAttribute('aria-label', '表名');

        const confirm = createButton('创建', 'yzm-add-table-confirm');

        header.append(title, close);
        dialog.append(header, nameInput, confirm);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());

        confirm.addEventListener('click', () => {
            const name = nameInput.value.trim();
            if (!name) return;

            const table = {
                id: `custom_${Date.now()}`,
                name,
                icon: getDefaultCustomTableIconId(),
                columns: ['名称', '内容'],
                hidden: false,
            };
            upsertGlobalCustomTable(table);
            getTables().push(table);
            getState().activeTableId = table.id;
            const saved = saveState();
            if (!saved) {
                window.alert('当前会话尚未就绪，新增表格未保存。');
                memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
                renderPanelState(root);
                closeModal();
                return;
            }
            renderPanelState(root);
            closeModal();
        });

        focusEditorControlOnDesktop(nameInput);
    }

    function openAddSummaryDialog(root, table) {
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-add-summary-modal');
        const isPlotSummary = table?.id === 'plot_summary';
        const summaryLabel = isPlotSummary ? '摘要' : '总结';

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-add-summary-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-add-summary-dialog';
        dialog.setAttribute('aria-label', `新增${summaryLabel}`);

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = `新增${summaryLabel}`;

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', `关闭新增${summaryLabel}`);
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const choices = document.createElement('div');
        choices.className = 'yzm-summary-add-choices';
        choices.append(
            createSummaryChoiceButton('新增主线', 'fa-solid fa-book-open', 'main'),
            createSummaryChoiceButton('新增支线', 'fa-solid fa-code-branch', 'branch')
        );

        header.append(title, close);
        dialog.append(header, choices);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        const addSummary = (kind) => {
            const record = createSummaryRecord(table, kind);
            getRecords(table.id).push(record);
            setActiveRecordId(table.id, record.id);
            if (!persistStateOrReload(root, '当前会话尚未就绪，新增总结未保存。', {
                tableId: table.id,
                recordId: record.id,
                values: record.values,
            })) return;
            renderWorkspaceList(root);
            renderTableWorkspace(root);
            bindPanelInteractions(root);
            closeMoreMenu(root);
            closeModal();
        };

        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        choices.addEventListener('click', (event) => {
            const target = event.target instanceof Element ? event.target : null;
            const button = target?.closest('.yzm-summary-choice-button');
            if (!button) return;
            addSummary(button.dataset.yzmSummaryKind || 'main');
        });
    }

    function openPromptSchemeEditorDialog(root, sourceTextarea) {
        if (!sourceTextarea) return;
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-scheme-editor-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-scheme-editor-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-scheme-editor-dialog';
        dialog.setAttribute('aria-label', '展开编辑提示词');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = sourceTextarea.dataset.yzmSchemeTitle || '提示词编辑';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭提示词编辑');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const textarea = document.createElement('textarea');
        textarea.className = 'yzm-scheme-modal-textarea';
        textarea.value = sourceTextarea.value || '';
        textarea.placeholder = sourceTextarea.placeholder || '';
        textarea.spellcheck = false;
        textarea.readOnly = sourceTextarea.readOnly === true;

        const footer = document.createElement('div');
        footer.className = 'yzm-scheme-modal-footer';
        const counter = document.createElement('span');
        counter.className = 'yzm-scheme-modal-counter';
        const updateCounter = () => {
            counter.textContent = `字数统计：${textarea.value.length} / 50000`;
        };
        updateCounter();
        const cancel = createButton('取消', 'yzm-api-button');
        const apply = createIconButton('应用到当前框', 'fa-regular fa-circle-check', 'yzm-api-button yzm-api-button-primary');
        if (textarea.readOnly) {
            cancel.textContent = '关闭';
            apply.hidden = true;
        }
        footer.append(counter, cancel, apply);

        dialog.append(header, textarea, footer);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);
        focusEditorControlOnDesktop(textarea);

        const closeModal = () => removePluginElement(overlay);
        textarea.addEventListener('input', updateCounter);
        close.onclick = closeModal;
        cancel.onclick = closeModal;
        apply.onclick = () => {
            sourceTextarea.value = textarea.value;
            const fieldId = sourceTextarea.dataset.yzmSchemeField || '';
            const sourceCounter = root.querySelector(`[data-yzm-scheme-counter="${escapeSelectorValue(fieldId)}"]`);
            if (sourceCounter) sourceCounter.textContent = `字数统计：${sourceTextarea.value.length} / 50000`;
            sourceTextarea.dispatchEvent(new Event('input', { bubbles: true }));
            closeModal();
        };
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
    }

    function openRecordTextEditorDialog(root, sourceTextarea) {
        if (!sourceTextarea) return;
        const fieldLabel = sourceTextarea.dataset.yzmRecordField || '文本内容';
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-record-expanded-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-record-expanded-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-record-expanded-dialog';
        dialog.setAttribute('aria-label', `展开编辑${fieldLabel}`);

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = `编辑${fieldLabel}`;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', `关闭${fieldLabel}展开编辑`);
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const textarea = document.createElement('textarea');
        textarea.className = 'yzm-record-expanded-textarea';
        textarea.value = sourceTextarea.value || '';
        textarea.placeholder = sourceTextarea.placeholder || '';
        textarea.spellcheck = sourceTextarea.spellcheck;

        const footer = document.createElement('div');
        footer.className = 'yzm-record-expanded-footer';
        const counter = document.createElement('span');
        counter.className = 'yzm-record-expanded-counter';
        const updateCounter = () => {
            counter.textContent = `${textarea.value.length.toLocaleString()} 字`;
        };
        updateCounter();
        const cancel = createButton('取消', 'yzm-api-button');
        const apply = createIconButton('应用到总结内容', 'fa-regular fa-circle-check', 'yzm-api-button yzm-api-button-primary');
        footer.append(counter, cancel, apply);

        dialog.append(header, textarea, footer);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => {
            removePluginElement(overlay);
            document.removeEventListener('keydown', handleKeydown);
        };
        const handleKeydown = (event) => {
            if (event.key === 'Escape') closeModal();
        };
        textarea.addEventListener('input', updateCounter);
        close.onclick = closeModal;
        cancel.onclick = closeModal;
        apply.onclick = () => {
            sourceTextarea.value = textarea.value;
            sourceTextarea.dispatchEvent(new Event('input', { bubbles: true }));
            closeModal();
        };
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        document.addEventListener('keydown', handleKeydown);
        focusEditorControlOnDesktop(textarea);
    }

    function createSummaryChoiceButton(label, iconClassName, kind) {
        const button = createIconButton(label, iconClassName, 'yzm-summary-choice-button');
        button.dataset.yzmSummaryKind = kind;
        return button;
    }

    function createRecordInput(label, value = '', multiline = false, options = {}) {
        const hasMobileExpand = multiline && options.mobileExpand === true;
        const hasPersonalityToggle = typeof options.skipPersonality === 'boolean';
        const field = document.createElement(hasMobileExpand || hasPersonalityToggle ? 'div' : 'label');
        field.className = multiline ? 'yzm-record-field yzm-record-field-wide' : 'yzm-record-field';

        const text = document.createElement('span');
        text.className = 'yzm-record-field-label';
        text.textContent = label;

        const input = multiline ? document.createElement('textarea') : document.createElement('input');
        input.className = multiline ? 'yzm-record-input yzm-record-textarea' : 'yzm-record-input';
        if (!multiline) input.type = 'text';
        input.value = value;
        if (options.placeholder) input.placeholder = options.placeholder;
        input.dataset.yzmRecordField = label;
        input.setAttribute('aria-label', label);
        preparePluginTextControl(input);

        if (hasPersonalityToggle) {
            const toggle = createButton('', 'yzm-personality-toggle');
            toggle.setAttribute('aria-label', '允许填写此角色的性格');
            const heart = createIconNode('fa-solid fa-heart');
            toggle.appendChild(heart);
            let draft = input.value;
            const update = (skip) => {
                if (skip) draft = input.value;
                input.disabled = skip;
                input.value = skip ? '' : draft;
                input.placeholder = skip ? (draft ? '保存后清空，停止填写' : '已留空，停止填写') : '';
                toggle.setAttribute('aria-pressed', String(!skip));
                toggle.title = skip ? '点击恢复填写性格' : '点击留空性格，保存后清空并停止填写';
                heart.className = skip ? 'fa-regular fa-heart' : 'fa-solid fa-heart';
            };
            toggle.onclick = () => update(!input.disabled);
            update(options.skipPersonality);
            text.appendChild(toggle);
            field.append(text, input);
        } else if (hasMobileExpand) {
            const heading = document.createElement('div');
            heading.className = 'yzm-record-field-heading';
            const expand = createIconButton('展开编辑', 'fa-solid fa-up-right-and-down-left-from-center', 'yzm-record-expand-button');
            expand.dataset.yzmRecordExpand = 'true';
            expand.setAttribute('aria-label', `展开编辑${label}`);
            expand.title = `展开编辑${label}`;
            heading.append(text, expand);
            field.append(heading, input);
        } else {
            field.append(text, input);
        }
        return field;
    }

    function createCharacterTodoPriorityField(priority = '') {
        const field = document.createElement('label');
        field.className = 'yzm-record-field';

        const label = document.createElement('span');
        label.className = 'yzm-record-field-label';
        label.textContent = '优先级';

        const select = document.createElement('select');
        select.className = 'yzm-record-input yzm-character-todo-priority-select';
        select.dataset.yzmTodoPriority = 'true';
        [
            ['', '无'],
            ['高', '高'],
            ['中', '中'],
            ['低', '低'],
        ].forEach(([value, text]) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = text;
            option.selected = value === priority;
            select.appendChild(option);
        });

        field.append(label, select);
        return field;
    }

    function openCharacterTodoEditor(root, options = {}) {
        const table = getTables().find((entry) => entry.id === options.tableId);
        const record = table ? getRecords(table.id).find((entry) => entry.id === options.recordId) : null;
        const fieldName = cleanColumnName(options.fieldName || '待办事项');
        const sourceIndex = Number.parseInt(options.sourceIndex, 10);
        const currentValue = record ? getRecordValue(record, fieldName) : '';
        const items = YuzukiMemory.TodoManager?.parseTodoItems?.(currentValue) || [];
        const item = Number.isInteger(sourceIndex) ? items[sourceIndex] : null;
        if (table?.id !== 'character_profile' || !record || !item) return;

        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-record-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-record-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-record-dialog yzm-character-todo-dialog';
        dialog.setAttribute('aria-label', '编辑待办事项');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = '编辑待办事项';

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭待办事项编辑');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const fields = document.createElement('div');
        fields.className = 'yzm-record-fields yzm-character-todo-fields';
        fields.append(
            createRecordInput('日期时间', item.dateTime, false, { placeholder: 'YYYY-MM-DD HH:mm' }),
            createCharacterTodoPriorityField(item.priority),
            createRecordInput('待办内容', item.text || item.rawContent, true, { placeholder: '填写待办事项内容' })
        );

        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions yzm-character-todo-editor-actions';
        const deleteCurrent = createIconButton('删除', 'fa-regular fa-trash-can', 'yzm-api-button yzm-api-button-danger yzm-character-todo-delete');
        const save = createButton('保存', 'yzm-add-table-confirm yzm-record-save');
        actions.append(deleteCurrent, save);

        header.append(title, close);
        dialog.append(header, fields, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        const persistTodoChange = (nextValue, failureMessage) => {
            record.values = record.values && typeof record.values === 'object' ? record.values : {};
            record.values[fieldName] = nextValue;
            setActiveRecordId(table.id, record.id);
            if (!persistStateOrReload(root, failureMessage, {
                tableId: table.id,
                recordId: record.id,
                values: { [fieldName]: nextValue },
            })) return false;
            renderTableWorkspace(root);
            bindPanelInteractions(root);
            closeModal();
            return true;
        };

        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());

        deleteCurrent.addEventListener('click', () => {
            if (!window.confirm('确定删除这条待办事项吗？')) return;
            const result = YuzukiMemory.TodoManager?.deleteTodoItemAt?.(currentValue, sourceIndex);
            if (!result?.changed) {
                window.alert('未找到对应的待办事项，请刷新后重试。');
                return;
            }
            YuzukiMemory.TodoManager?.markTodoItemsDeleted?.(record, [result.removed]);
            persistTodoChange(result.value, '当前会话尚未就绪，待办事项未删除。');
        });

        save.addEventListener('click', () => {
            const dateTime = fields.querySelector('[data-yzm-record-field="日期时间"]')?.value || '';
            const text = fields.querySelector('[data-yzm-record-field="待办内容"]')?.value || '';
            const priority = fields.querySelector('[data-yzm-todo-priority]')?.value || '';
            const result = YuzukiMemory.TodoManager?.updateTodoItemAt?.(currentValue, sourceIndex, {
                dateTime,
                text,
                priority,
            });
            if (!result) return;
            if (result.error === 'invalid_datetime') {
                window.alert('日期时间格式无效，请填写 YYYY-MM-DD HH:mm、仅填写完整日期，或留空。');
                return;
            }
            if (result.error === 'empty_text') {
                window.alert('待办内容不能为空。');
                return;
            }
            if (result.error === 'duplicate') {
                window.alert('该日期时间已有待办事项，请调整时间后再保存。');
                return;
            }
            if (result.error) {
                window.alert('未找到对应的待办事项，请刷新后重试。');
                return;
            }
            if (!result.changed) {
                closeModal();
                return;
            }
            persistTodoChange(result.value, '当前会话尚未就绪，待办事项未保存。');
        });

        focusEditorControlOnDesktop(fields.querySelector('[data-yzm-record-field="待办内容"]'));
    }

    function createSummarySegmentEditorBlock(segment = {}, index = 0) {
        const block = document.createElement('section');
        block.className = 'yzm-summary-segment-editor';
        block.dataset.yzmSummarySegment = 'true';
        const floorScope = getStorage()?.normalizeFloorScope?.(segment?.floorScope, getCurrentFloorScope())
            || segment?.floorScope
            || getCurrentFloorScope();
        if (floorScope?.id) block.dataset.yzmFloorScopeId = floorScope.id;
        if (floorScope?.label) block.dataset.yzmFloorScopeLabel = floorScope.label;
        if (floorScope?.kind) block.dataset.yzmFloorScopeKind = floorScope.kind;

        const header = document.createElement('div');
        header.className = 'yzm-summary-segment-editor-header';
        const title = document.createElement('strong');
        const scopeLabel = getStorage()?.formatFloorScopeLabel?.(floorScope, getCurrentFloorScope()) || '';
        title.textContent = `总结片段 ${index + 1}${scopeLabel ? ` · ${scopeLabel}` : ''}`;
        const remove = createIconButton('删除', 'fa-solid fa-trash', 'yzm-summary-segment-remove');
        remove.type = 'button';
        header.append(title, remove);

        const floorField = createRecordInput('楼层数', segment.floor || '', false, { placeholder: '例如 0-100' });
        floorField.querySelector('.yzm-record-input')?.setAttribute('data-yzm-summary-segment-floor', 'true');
        const summaryField = createRecordInput('总结内容', segment.summary || '', true, {
            placeholder: '填写该楼层段对应的支线总结',
            mobileExpand: true,
        });
        summaryField.querySelector('.yzm-record-input')?.setAttribute('data-yzm-summary-segment-summary', 'true');

        block.append(header, floorField, summaryField);
        return block;
    }

    function createBranchSummaryRecordFields(table, record) {
        const fields = document.createElement('div');
        fields.className = 'yzm-record-fields yzm-summary-branch-record-fields';
        fields.append(
            createRecordInput('总结标题', getRecordValue(record, '总结标题'), false),
            createRecordInput('核心角色', getRecordValue(record, '核心角色'), true)
        );

        const segmentList = document.createElement('div');
        segmentList.className = 'yzm-summary-segment-editor-list';
        const segments = getSummarySegments(record);
        (segments.length ? segments : [{ floor: getSummaryFloorText(record), summary: getSummaryValue(record, ['总结内容']) }])
            .forEach((segment, index) => segmentList.appendChild(createSummarySegmentEditorBlock(segment, index)));

        const addSegment = createIconButton('新增片段', 'fa-solid fa-plus', 'yzm-summary-segment-add');
        addSegment.type = 'button';

        fields.append(segmentList, addSegment,
            createRecordInput('未解决问题', getRecordValue(record, '未解决问题'), true),
            createRecordInput('备注', getRecordValue(record, '备注'), true)
        );
        return fields;
    }

    function createMainSummaryRecordFields(table, record) {
        const fields = document.createElement('div');
        fields.className = 'yzm-record-fields yzm-summary-main-record-fields';
        ensureMemorySummaryColumns(table?.columns || [], 'main').forEach((column) => {
            const name = cleanColumnName(column);
            fields.appendChild(createRecordInput(
                name,
                getRecordValue(record, name),
                isRecordEditorMultilineField(table, name),
                { mobileExpand: name === '总结内容' },
            ));
        });
        return fields;
    }

    function refreshSummarySegmentEditorTitles(fields) {
        fields.querySelectorAll('.yzm-summary-segment-editor').forEach((block, index) => {
            const title = block.querySelector('.yzm-summary-segment-editor-header strong');
            const floorScope = getStorage()?.normalizeFloorScope?.({
                id: block.dataset.yzmFloorScopeId,
                label: block.dataset.yzmFloorScopeLabel,
                kind: block.dataset.yzmFloorScopeKind,
            }, getCurrentFloorScope());
            const scopeLabel = getStorage()?.formatFloorScopeLabel?.(floorScope, getCurrentFloorScope()) || '';
            if (title) title.textContent = `总结片段 ${index + 1}${scopeLabel ? ` · ${scopeLabel}` : ''}`;
        });
    }

    function getRecordEditorLabel(table) {
        if (table?.id === 'plot_summary') return '剧情摘要';
        if (table?.id === 'character_profile') return '角色';
        if (table?.id === 'character_status') return '角色状态';
        if (table?.id === 'item_tracking') return '物品';
        if (table?.id === 'world_setting') return '设定';
        if (table?.id === 'memory_summary') return '总结';
        return '记录';
    }

    function isRecordEditorMultilineField(table, column) {
        if (table?.id === 'plot_summary') return column === '主线' || column === '支线';
        if (table?.id === 'memory_summary') return ['核心角色', '总结内容', '未解决问题', '备注'].includes(cleanColumnName(column));
        if (table?.id === 'character_profile') return getCharacterDetailColumns(table).includes(cleanColumnName(column));
        if (table?.id === 'character_status') return isCharacterStatusTransactionColumn(column);
        const name = cleanColumnName(column);
        return name !== getPrimaryColumn(table) && !CHARACTER_MAIN_FIELDS.includes(name);
    }

    function openPlotSummaryKindChoiceDialog(root) {
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-add-summary-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-add-summary-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-add-summary-dialog';
        dialog.setAttribute('aria-label', '新增剧情摘要');

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = '新增剧情摘要';

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', '关闭新增剧情摘要');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const choices = document.createElement('div');
        choices.className = 'yzm-summary-add-choices';
        choices.append(
            createSummaryChoiceButton('新增主线摘要', 'fa-solid fa-timeline', 'main'),
            createSummaryChoiceButton('新增支线摘要', 'fa-solid fa-code-branch', 'branch')
        );

        header.append(title, close);
        dialog.append(header, choices);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        choices.addEventListener('click', (event) => {
            const target = event.target instanceof Element ? event.target : null;
            const button = target?.closest('.yzm-summary-choice-button');
            if (!button) return;
            const kind = button.dataset.yzmSummaryKind === 'branch' ? 'branch' : 'main';
            closeModal();
            openPlotSummaryFieldEditor(root, kind, { append: true });
        });
    }

    function openPlotSummaryFieldEditor(root, kind = activePlotSummaryKind, options = {}) {
        const table = getActiveTable();
        if (table?.id !== 'plot_summary') return;

        const normalizedKind = kind === 'branch' ? 'branch' : 'main';
        const field = normalizedKind === 'branch' ? '支线' : '主线';
        const label = normalizedKind === 'branch' ? '支线摘要' : '主线摘要';
        const record = getPlotSummaryRecord();
        const isAppend = !!options.append;
        const editIndex = Number.isInteger(options.index) ? options.index : -1;
        const currentLines = String(getRecordValue(record, field) || '')
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean);
        const currentValue = editIndex > -1 ? currentLines[editIndex] || '' : getRecordValue(record, field);
        const parsedValue = isAppend ? { time: '', content: '' } : parsePlotSummaryEditorValue(currentValue);

        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-record-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-record-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-record-dialog yzm-tall-text-editor-dialog';
        dialog.setAttribute('aria-label', `${isAppend ? '新增' : '编辑'}${label}`);

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = `${isAppend ? '新增' : '编辑'}${label}`;

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', `关闭${isAppend ? '新增' : '编辑'}${label}`);
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const fields = document.createElement('div');
        fields.className = 'yzm-record-fields yzm-tall-text-editor-fields';
        fields.append(
            createRecordInput('时间', parsedValue.time, false, { placeholder: 'xxxx年x月x日，hh:mm' }),
            createRecordInput(field, parsedValue.content, true, { placeholder: `填写${label}内容` })
        );

        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions yzm-plot-editor-actions';
        const save = createButton('保存', 'yzm-add-table-confirm yzm-record-save');
        const canDeleteEmptyKind = !isAppend && !currentLines.length && record.manualPlotKinds?.[normalizedKind] === true;
        const canDeleteCurrent = canDeleteEmptyKind || (!isAppend && editIndex > -1 && editIndex < currentLines.length);
        const deleteCurrent = canDeleteCurrent
            ? createIconButton(`删除当前${label}`, 'fa-regular fa-trash-can', 'yzm-api-button yzm-api-button-danger yzm-plot-summary-delete')
            : null;
        if (deleteCurrent) actions.appendChild(deleteCurrent);
        actions.appendChild(save);

        header.append(title, close);
        dialog.append(header, fields, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());

        const persistEditorChanges = (failureMessage) => {
            normalizePlotSummaryRecordValues(record, { save: false });
            setActiveRecordId(table.id, record.id);
            activePlotSummaryKind = normalizedKind;
            if (!persistStateOrReload(root, failureMessage, {
                tableId: table.id,
                recordId: record.id,
                values: record.values,
            })) return false;
            renderWorkspaceList(root);
            renderTableWorkspace(root);
            bindPanelInteractions(root);
            closeModal();
            return true;
        };

        deleteCurrent?.addEventListener('click', () => {
            if (!window.confirm(`确定删除当前${label}吗？`)) return;
            if (canDeleteEmptyKind) {
                delete record.manualPlotKinds[normalizedKind];
                persistEditorChanges('当前会话尚未就绪，剧情摘要未删除。');
                return;
            }
            const hiddenStates = normalizePlotItemHiddenStates(record, normalizedKind, currentLines.length);
            const metaList = normalizePlotItemMeta(record, normalizedKind, currentLines.length);
            YuzukiMemory.BranchSnapshot?.markDeletedPlotItems?.(record, [{
                kind: normalizedKind,
                index: editIndex,
                raw: currentLines[editIndex],
                meta: metaList[editIndex] || null,
            }]);
            const nextLines = currentLines.slice();
            nextLines.splice(editIndex, 1);
            hiddenStates.splice(editIndex, 1);
            metaList.splice(editIndex, 1);
            record.values = record.values && typeof record.values === 'object' ? record.values : {};
            record.values[field] = nextLines.join('\n');
            setPlotItemHiddenStates(record, normalizedKind, hiddenStates);
            setPlotItemMeta(record, normalizedKind, metaList);
            persistEditorChanges('当前会话尚未就绪，剧情摘要未删除。');
        });

        save.addEventListener('click', () => {
            const timeInput = fields.querySelector('[data-yzm-record-field="时间"]');
            const contentInput = fields.querySelector(`[data-yzm-record-field="${field}"]`);
            const nextValue = formatPlotSummaryEditorValue(timeInput?.value, contentInput?.value);
            record.manualPlotKinds = record.manualPlotKinds && typeof record.manualPlotKinds === 'object' ? record.manualPlotKinds : {};
            if (isAppend && !nextValue) record.manualPlotKinds[normalizedKind] = true;
            if (nextValue) delete record.manualPlotKinds[normalizedKind];
            const hiddenStates = normalizePlotItemHiddenStates(record, normalizedKind, currentLines.length);
            const metaList = normalizePlotItemMeta(record, normalizedKind, currentLines.length);
            record.values = record.values && typeof record.values === 'object' ? record.values : {};
            if (isAppend) {
                record.values[field] = [getRecordValue(record, field).trim(), nextValue].filter(Boolean).join('\n');
                setPlotItemHiddenStates(record, normalizedKind, nextValue ? hiddenStates.concat(false) : hiddenStates);
                setPlotItemMeta(record, normalizedKind, nextValue
                    ? metaList.concat({ id: createPlotLineId(), text: nextValue, source: 'manual', floorScope: getCurrentFloorScope(), createdAt: Date.now() })
                    : metaList);
            } else if (editIndex > -1) {
                const nextLines = currentLines.slice();
                nextLines[editIndex] = nextValue;
                const nextHiddenStates = hiddenStates.slice();
                const nextMetaList = metaList.slice();
                if (!nextValue) {
                    YuzukiMemory.BranchSnapshot?.markDeletedPlotItems?.(record, [{
                        kind: normalizedKind,
                        index: editIndex,
                        raw: currentLines[editIndex],
                        meta: metaList[editIndex] || null,
                    }]);
                    nextHiddenStates.splice(editIndex, 1);
                    nextMetaList.splice(editIndex, 1);
                } else {
                    nextMetaList[editIndex] = { ...(nextMetaList[editIndex] || {}), text: nextValue, editedAt: Date.now() };
                }
                record.values[field] = nextLines.filter(Boolean).join('\n');
                setPlotItemHiddenStates(record, normalizedKind, nextHiddenStates);
                setPlotItemMeta(record, normalizedKind, nextMetaList);
            } else {
                record.values[field] = nextValue;
                setPlotItemHiddenStates(record, normalizedKind, nextValue ? [false] : []);
                setPlotItemMeta(record, normalizedKind, nextValue ? [{ id: createPlotLineId(), text: nextValue, source: 'manual', floorScope: getCurrentFloorScope(), createdAt: Date.now() }] : []);
            }
            persistEditorChanges('当前会话尚未就绪，剧情摘要未保存。');
        });

        focusEditorControlOnDesktop(fields.querySelector('.yzm-record-input'));
    }

    function patchMemorySummaryContent(root, table) {
        const currentCard = root.querySelector('.yzm-summary-main-content-card');
        const nextCard = createMemorySummaryView(table).querySelector('.yzm-summary-main-content-card');
        if (!currentCard || !nextCard) {
            renderTableWorkspace(root);
            bindPanelInteractions(root);
            return;
        }
        currentCard.replaceWith(nextCard);
        bindPanelInteractions(root);
    }

    function openSummaryParagraphEditor(root, options = {}) {
        const table = getActiveTable();
        const record = table?.id === 'memory_summary' ? getActiveRecord(table) : null;
        if (!record) return;

        const lineIndex = Number.parseInt(options.lineIndex, 10);
        if (!Number.isInteger(lineIndex) || lineIndex < 0) return;

        const isBranch = getSummaryKind(record) === 'branch';
        const segmentIndex = Number.parseInt(options.segmentIndex, 10);
        const summarySegments = isBranch ? getSummarySegments(record) : [];
        if (isBranch && (!Number.isInteger(segmentIndex) || !summarySegments[segmentIndex])) return;

        const sourceText = isBranch
            ? summarySegments[segmentIndex].summary
            : getSummaryValue(record, ['总结内容']);
        const currentValue = splitSummaryLines(sourceText)[lineIndex] || '';
        const label = isBranch ? '支线总结段落' : '主线总结段落';
        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-record-modal');

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-record-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-record-dialog yzm-tall-text-editor-dialog yzm-summary-paragraph-dialog';
        dialog.setAttribute('aria-label', `编辑${label}`);

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';
        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = `编辑${label}`;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', `关闭编辑${label}`);
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        header.append(title, close);

        const fields = document.createElement('div');
        fields.className = 'yzm-record-fields yzm-tall-text-editor-fields yzm-summary-paragraph-fields';
        fields.appendChild(createRecordInput('段落内容', currentValue, true, { placeholder: '填写该段总结内容' }));

        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions yzm-plot-editor-actions';
        const deleteCurrent = currentValue
            ? createIconButton(`删除当前${label}`, 'fa-regular fa-trash-can', 'yzm-api-button yzm-api-button-danger yzm-plot-summary-delete')
            : null;
        const save = createButton('保存', 'yzm-add-table-confirm yzm-record-save');
        if (deleteCurrent) actions.appendChild(deleteCurrent);
        actions.appendChild(save);

        dialog.append(header, fields, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());

        const persistEditorChanges = (failureMessage) => {
            setActiveRecordId(table.id, record.id);
            if (!persistStateOrReload(root, failureMessage, {
                tableId: table.id,
                recordId: record.id,
                values: record.values,
            })) return false;
            closeModal();
            patchMemorySummaryContent(root, table);
            return true;
        };

        deleteCurrent?.addEventListener('click', () => {
            if (!window.confirm(`确定删除当前${label}吗？`)) return;

            record.values = record.values && typeof record.values === 'object' ? record.values : {};
            if (isBranch) {
                if (!Array.isArray(record.summarySegments) || !record.summarySegments.length) {
                    record.summarySegments = summarySegments.map((segment) => ({ ...segment }));
                }
                const targetSegment = record.summarySegments[segmentIndex];
                if (!targetSegment) return;
                targetSegment.summary = removeSummaryTimelineLine(targetSegment.summary, lineIndex);
                targetSegment.editedAt = Date.now();
                if (!targetSegment.summary.trim()
                    && !String(targetSegment.unresolved || '').trim()
                    && !String(targetSegment.remark || '').trim()) {
                    record.summarySegments.splice(segmentIndex, 1);
                }
                syncMergedBranchSummaryValues(record);
            } else {
                record.values.总结内容 = removeSummaryTimelineLine(record.values.总结内容, lineIndex);
            }

            persistEditorChanges('当前会话尚未就绪，总结段落未删除。');
        });

        save.addEventListener('click', () => {
            const input = fields.querySelector('[data-yzm-record-field="段落内容"]');
            const nextValue = normalizeSummaryParagraphValue(input?.value);
            if (!nextValue) {
                window.alert('段落内容不能为空。');
                input?.focus();
                return;
            }

            record.values = record.values && typeof record.values === 'object' ? record.values : {};
            if (isBranch) {
                if (!Array.isArray(record.summarySegments) || !record.summarySegments.length) {
                    record.summarySegments = summarySegments.map((segment) => ({ ...segment }));
                }
                const targetSegment = record.summarySegments[segmentIndex];
                if (!targetSegment) return;
                targetSegment.summary = replaceSummaryTimelineLine(targetSegment.summary, lineIndex, nextValue);
                targetSegment.editedAt = Date.now();
                syncMergedBranchSummaryValues(record);
            } else {
                record.values.总结内容 = replaceSummaryTimelineLine(record.values.总结内容, lineIndex, nextValue);
            }

            persistEditorChanges('当前会话尚未就绪，总结段落未保存。');
        });

        focusEditorControlOnDesktop(fields.querySelector('.yzm-record-input'));
    }

    function openRecordEditor(root) {
        const table = getActiveTable();
        if (!table) return;

        const modalHost = getModalHost(root);
        removeModal(root, '.yzm-record-modal');

        let record = getActiveRecord(table);
        const isNewRecord = !record;
        if (!record) record = createRecord(table);
        const editorLabel = getRecordEditorLabel(table);

        const overlay = document.createElement('div');
        overlay.className = 'yzm-structure-modal yzm-record-modal';

        const dialog = document.createElement('section');
        dialog.className = 'yzm-structure-dialog yzm-record-dialog';
        dialog.setAttribute('aria-label', `编辑${editorLabel}`);

        const header = document.createElement('div');
        header.className = 'yzm-structure-header';

        const title = document.createElement('strong');
        title.className = 'yzm-structure-title';
        title.textContent = `编辑${editorLabel}`;

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'yzm-structure-close';
        close.setAttribute('aria-label', `关闭编辑${editorLabel}`);
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const isMemorySummaryRecord = table.id === 'memory_summary';
        const isBranchSummaryRecord = isMemorySummaryRecord && getSummaryKind(record) === 'branch';
        const fields = isBranchSummaryRecord
            ? createBranchSummaryRecordFields(table, record)
            : (isMemorySummaryRecord ? createMainSummaryRecordFields(table, record) : document.createElement('div'));
        if (!isBranchSummaryRecord && !isMemorySummaryRecord) {
            fields.className = 'yzm-record-fields';
            const primary = getPrimaryColumn(table);
            table.columns.forEach((column) => {
                const name = cleanColumnName(column);
                const options = isAliasAwareTable(table) && name === primary
                    ? { placeholder: getAliasPrimaryPlaceholder(table) }
                    : {};
                if (table.id === 'character_profile' && name === '性格' && name !== primary) {
                    options.skipPersonality = !!record.skipPersonality;
                }
                fields.appendChild(createRecordInput(name, getRecordValue(record, name), isRecordEditorMultilineField(table, name), options));
            });
        }

        const actions = document.createElement('div');
        actions.className = 'yzm-record-actions';
        const save = createButton('保存', 'yzm-add-table-confirm yzm-record-save');
        actions.appendChild(save);

        header.append(title, close);
        dialog.append(header, fields, actions);
        overlay.appendChild(dialog);
        modalHost.appendChild(overlay);

        const closeModal = () => removePluginElement(overlay);
        close.onclick = closeModal;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) closeModal();
        });
        dialog.addEventListener('click', (event) => event.stopPropagation());
        if (isMemorySummaryRecord) {
            fields.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const expand = target?.closest('[data-yzm-record-expand]');
                if (!expand) return;
                event.preventDefault();
                event.stopPropagation();
                const sourceTextarea = expand.closest('.yzm-record-field')?.querySelector('textarea[data-yzm-record-field]');
                openRecordTextEditorDialog(root, sourceTextarea);
            });
        }
        if (isBranchSummaryRecord) {
            fields.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                if (target?.closest('.yzm-summary-segment-add')) {
                    event.preventDefault();
                    const list = fields.querySelector('.yzm-summary-segment-editor-list');
                    list?.appendChild(createSummarySegmentEditorBlock({}, list.children.length));
                    refreshSummarySegmentEditorTitles(fields);
                    return;
                }
                if (target?.closest('.yzm-summary-segment-remove')) {
                    event.preventDefault();
                    const block = target.closest('.yzm-summary-segment-editor');
                    const list = fields.querySelector('.yzm-summary-segment-editor-list');
                    if (block && list && list.children.length > 1) block.remove();
                    else if (block) {
                        const floorInput = block.querySelector('[data-yzm-summary-segment-floor]');
                        const summaryInput = block.querySelector('[data-yzm-summary-segment-summary]');
                        if (floorInput) floorInput.value = '';
                        if (summaryInput) summaryInput.value = '';
                        const currentFloorScope = getCurrentFloorScope();
                        block.dataset.yzmFloorScopeId = currentFloorScope?.id || '';
                        block.dataset.yzmFloorScopeLabel = currentFloorScope?.label || '';
                        block.dataset.yzmFloorScopeKind = currentFloorScope?.kind || 'session';
                    }
                    refreshSummarySegmentEditorTitles(fields);
                }
            });
        }

        const saveRecord = (event) => {
            event?.preventDefault?.();
            event?.stopPropagation?.();
            console.log('[yuzuki-Memory] Record editor save clicked.', {
                tableId: table.id,
                recordId: record.id,
                loadedSessionId,
                currentSessionId: getStorage()?.getCurrentSessionId?.() || '',
            });
            const values = {};
            fields.querySelectorAll('[data-yzm-record-field]').forEach((input) => {
                if (input.hasAttribute('data-yzm-summary-segment-floor') || input.hasAttribute('data-yzm-summary-segment-summary')) return;
                values[input.dataset.yzmRecordField] = input.value.trim();
            });
            if (isBranchSummaryRecord) {
                const floors = [];
                const summaries = [];
                const segments = [];
                fields.querySelectorAll('.yzm-summary-segment-editor').forEach((block) => {
                    const floor = block.querySelector('[data-yzm-summary-segment-floor]')?.value?.trim() || '';
                    const summary = block.querySelector('[data-yzm-summary-segment-summary]')?.value?.trim() || '';
                    if (!floor && !summary) return;
                    const floorScope = getStorage()?.normalizeFloorScope?.({
                        id: block.dataset.yzmFloorScopeId,
                        label: block.dataset.yzmFloorScopeLabel,
                        kind: block.dataset.yzmFloorScopeKind,
                    }, getCurrentFloorScope()) || getCurrentFloorScope();
                    floors.push(floor);
                    summaries.push(summary);
                    segments.push({
                        floor,
                        summary,
                        range: parseSummaryFloorRange(floor),
                        floorScope,
                        summaryType: 'manual',
                        createdAt: Date.now(),
                    });
                });
                values.楼层数 = floors.join('\n');
                values.总结内容 = summaries.join('\n');
                record.summarySegments = segments;
            }

            const primary = getPrimaryColumn(table);
            if (isAliasAwareTable(table) && YuzukiMemory.CharacterNameMatcher?.formatNames) {
                values[primary] = YuzukiMemory.CharacterNameMatcher.formatNames(values[primary]);
            }
            if (table.id !== 'plot_summary' && !values[primary]) {
                window.alert(`${primary}不能为空。`);
                return;
            }

            const toggle = fields.querySelector('.yzm-personality-toggle');
            if (toggle?.getAttribute('aria-pressed') === 'false') {
                record.skipPersonality = true;
                values.性格 = '';
            } else if (toggle) {
                delete record.skipPersonality;
            }
            const recordColumns = isMemorySummaryRecord
                ? ensureMemorySummaryColumns(table.columns || [], isBranchSummaryRecord ? 'branch' : 'main')
                : (table.columns || []);
            record.values = Object.fromEntries(recordColumns.map((column) => {
                const name = cleanColumnName(column);
                return [name, values[name] || ''];
            }));
            if (isMemorySummaryRecord && !isBranchSummaryRecord) record.values.核心角色 = '';
            const records = getRecords(table.id);
            if (isNewRecord) records.push(record);
            const mergedRecord = isBranchSummaryRecord
                ? mergeBranchSummaryIntoExisting(table, record)
                : mergeAliasAwareRecordIntoExisting(table, record);
            if (mergedRecord) record = mergedRecord;
            setActiveRecordId(table.id, record.id);
            if (!persistStateOrReload(root, '当前会话尚未就绪，记录修改未保存。', {
                tableId: table.id,
                recordId: record.id,
                values: record.values,
            })) return;
            renderWorkspaceList(root);
            renderTableWorkspace(root);
            bindPanelInteractions(root);
            closeModal();
        };
        save.onclick = saveRecord;
        dialog.addEventListener('click', (event) => {
            const target = event.target instanceof Element ? event.target : null;
            if (!target?.closest('.yzm-record-save')) return;
            saveRecord(event);
        });

        const firstInput = fields.querySelector('.yzm-record-input');
        focusEditorControlOnDesktop(firstInput);
    }

    function bindPanelInteractions(root) {
        bindPluginTextControlIsolation(root);
        const shellBody = root.querySelector('.yzm-shell-body');
        const workspace = root.querySelector('.yzm-workspace');
        const sidebarToggle = root.querySelector('.yzm-sidebar-toggle');
        const primaryToggle = root.querySelector('.yzm-primary-toggle');
        applyLayoutWidths(root.querySelector('.yzm-shell'));

        const emptyStatusAdd = root.querySelector('.yzm-character-status-empty-add');
        if (emptyStatusAdd && emptyStatusAdd.dataset.yzmBound !== 'true') {
            emptyStatusAdd.dataset.yzmBound = 'true';
            emptyStatusAdd.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openRecordEditor(root);
            });
        }

        bindColumnResizeHandle(root, sidebarToggle, {
            area: 'sidebar',
            getPane: () => root.querySelector('.yzm-sidebar'),
        });
        bindColumnResizeHandle(root, primaryToggle, {
            area: 'primary',
            getPane: () => root.querySelector('.yzm-primary-pane'),
        });

        if (root.dataset.yzmCloseBound !== 'true') {
            root.dataset.yzmCloseBound = 'true';
            root.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const closeButton = target?.closest('.yzm-structure-close');
                if (!target?.closest('.yzm-vector-more')) {
                    root.querySelectorAll('.yzm-vector-more-menu').forEach((menu) => {
                        menu.hidden = true;
                    });
                }
                if (!closeButton) {
                    if (!target?.closest('.yzm-record-action-menu, .yzm-primary-item, .yzm-nav-table')) closeRecordActionMenu(root);
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                const modal = closeButton.closest('.yzm-structure-modal');
                closeModalElement(modal);
            }, true);
        }

        const moreButton = root.querySelector('.yzm-top-more-button');
        const moreMenu = root.querySelector('.yzm-top-more-menu');
        const storyDirectorButton = root.querySelector('[data-yzm-story-director-replan]');
        if (storyDirectorButton && storyDirectorButton.dataset.yzmBound !== 'true') {
            storyDirectorButton.dataset.yzmBound = 'true';
            storyDirectorButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                closeMoreMenu(root);
                void runManualStoryDirector(storyDirectorButton);
            });
        }

        const characterGraphButton = root.querySelector('.yzm-top-character-graph');
        if (characterGraphButton && characterGraphButton.dataset.yzmBound !== 'true') {
            characterGraphButton.dataset.yzmBound = 'true';
            characterGraphButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                closeMoreMenu(root);
                YuzukiMemory.CharacterGraphWindow?.open?.();
            });
        }

        if (moreButton && moreMenu && moreButton.dataset.yzmBound !== 'true') {
            moreButton.dataset.yzmBound = 'true';
            moreButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();

                const shouldOpen = moreMenu.hidden;
                const rangeDeleteButton = moreMenu.querySelector('.yzm-top-delete-floor-range');
                if (rangeDeleteButton) rangeDeleteButton.hidden = activeWorkspaceView !== 'table'
                    || !['memory_summary', 'plot_summary'].includes(getActiveTable()?.id);
                moreMenu.hidden = !shouldOpen;
                moreButton.setAttribute('aria-expanded', String(shouldOpen));
            });

            document.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                if (!target || target.closest('.yzm-top-more')) return;

                moreMenu.hidden = true;
                moreButton.setAttribute('aria-expanded', 'false');
            });
        }

        const addRecordButton = root.querySelector('.yzm-top-add-record');
        if (addRecordButton && addRecordButton.dataset.yzmBound !== 'true') {
            addRecordButton.dataset.yzmBound = 'true';
            addRecordButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();

                const table = getActiveTable();
                if (!table) return;

                if (table.id === 'plot_summary') {
                    getPlotSummaryRecord();
                    openPlotSummaryKindChoiceDialog(root);
                    closeMoreMenu(root);
                    return;
                }

                if (isSummaryLikeTable(table.id)) {
                    openAddSummaryDialog(root, table);
                    return;
                }

                const record = createEmptyRecordForTable(table);
                getRecords(table.id).push(record);
                setActiveRecordId(table.id, record.id);
                if (!persistStateOrReload(root, '当前会话尚未就绪，新增记录未保存。', {
                    tableId: table.id,
                    recordId: record.id,
                    values: record.values,
                })) return;
                renderWorkspaceList(root);
                renderTableWorkspace(root);
                bindPanelInteractions(root);
                closeMoreMenu(root);
            });
        }

        const resetStructureButton = root.querySelector('.yzm-top-reset-structure');
        if (resetStructureButton && resetStructureButton.dataset.yzmBound !== 'true') {
            resetStructureButton.dataset.yzmBound = 'true';
            resetStructureButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                resetCurrentChatState(root);
            });
        }

        const cleanCacheButton = root.querySelector('.yzm-top-clean-cache');
        if (cleanCacheButton && cleanCacheButton.dataset.yzmBound !== 'true') {
            cleanCacheButton.dataset.yzmBound = 'true';
            cleanCacheButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                cleanupMemoryCache(root);
            });
        }

        const exportMemoryButton = root.querySelector('.yzm-top-export-memory');
        if (exportMemoryButton && exportMemoryButton.dataset.yzmBound !== 'true') {
            exportMemoryButton.dataset.yzmBound = 'true';
            exportMemoryButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                exportCurrentMemoryTables(root);
            });
        }

        const importMemoryButton = root.querySelector('.yzm-top-import-memory');
        if (importMemoryButton && importMemoryButton.dataset.yzmBound !== 'true') {
            importMemoryButton.dataset.yzmBound = 'true';
            importMemoryButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                closeMoreMenu(root);
                openMemoryImportPicker(root);
            });
        }

        const deleteFloorRangeButton = root.querySelector('.yzm-top-delete-floor-range');
        if (deleteFloorRangeButton && deleteFloorRangeButton.dataset.yzmBound !== 'true') {
            deleteFloorRangeButton.dataset.yzmBound = 'true';
            deleteFloorRangeButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                closeMoreMenu(root);
                openDeleteFloorRangeDialog(root);
            });
        }

        const clearTableButton = root.querySelector('.yzm-top-clear-table');
        if (clearTableButton && clearTableButton.dataset.yzmBound !== 'true') {
            clearTableButton.dataset.yzmBound = 'true';
            clearTableButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                closeMoreMenu(root);
                openClearTableDialog(root);
            });
        }

        const organizeStructureButton = root.querySelector('.yzm-top-organize-structure');
        if (organizeStructureButton && organizeStructureButton.dataset.yzmBound !== 'true') {
            organizeStructureButton.dataset.yzmBound = 'true';
            organizeStructureButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                closeMoreMenu(root);
                if (activeWorkspaceView === 'scheme') {
                    openPromptSchemeOrganizer(root);
                    return;
                }
                openRecordOrganizer(root);
            });
        }

        if (shellBody && sidebarToggle && sidebarToggle.dataset.yzmBound !== 'true') {
            sidebarToggle.dataset.yzmBound = 'true';
            sidebarToggle.addEventListener('click', () => {
                const isCollapsed = shellBody.classList.toggle('yzm-sidebar-collapsed');
                sidebarToggle.setAttribute('aria-pressed', String(!isCollapsed));
                sidebarToggle.querySelector('i')?.classList.toggle('fa-chevron-right', isCollapsed);
                sidebarToggle.querySelector('i')?.classList.toggle('fa-chevron-left', !isCollapsed);
            });
        }

        if (workspace && primaryToggle && primaryToggle.dataset.yzmBound !== 'true') {
            primaryToggle.dataset.yzmBound = 'true';
            primaryToggle.addEventListener('click', () => {
                const isCollapsed = workspace.classList.toggle('yzm-primary-collapsed');
                if (isMobileLayout()) root.querySelector('.yzm-shell')?.classList.toggle('yzm-mobile-detail-open', isCollapsed);
                primaryToggle.setAttribute('aria-pressed', String(!isCollapsed));
                primaryToggle.querySelector('i')?.classList.toggle('fa-chevron-right', isCollapsed);
                primaryToggle.querySelector('i')?.classList.toggle('fa-chevron-left', !isCollapsed);
            });
        }

        const addTableButton = root.querySelector('.yzm-add-table-trigger');
        if (addTableButton && addTableButton.dataset.yzmBound !== 'true') {
            addTableButton.dataset.yzmBound = 'true';
            addTableButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openAddTableDialog(root);
            });
        }

        root.querySelectorAll('.yzm-nav-table').forEach((item) => {
            if (item.dataset.yzmBound === 'true') return;
            item.dataset.yzmBound = 'true';
            let tableLongPressTimer = null;
            let tableLongPressOpened = false;
            const clearTableLongPress = () => {
                window.clearTimeout(tableLongPressTimer);
                tableLongPressTimer = null;
            };
            const openTableMenuFromEvent = (event) => {
                const tableId = item.dataset.yzmTableId;
                if (!tableId) return;
                openTableActionMenu(root, tableId, event.clientX, event.clientY);
            };

            item.querySelector('.yzm-nav-table-name')?.addEventListener('click', () => {
                if (tableLongPressOpened) {
                    tableLongPressOpened = false;
                    return;
                }
                activeWorkspaceView = 'table';
                root.querySelectorAll('.yzm-nav-item-active, .yzm-nav-table-active').forEach((node) => {
                    node.classList.remove('yzm-nav-item-active', 'yzm-nav-table-active');
                });
                clearSidebarActionActive(root);
                item.classList.add('yzm-nav-table-active');
                setActiveTable(item.dataset.yzmTableId);
                setMobileDetailOpen(root, false);
                renderWorkspaceList(root);
                renderTableWorkspace(root);
                renderActiveTableTitle(root);
                bindPanelInteractions(root);
            });
            item.addEventListener('contextmenu', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openTableMenuFromEvent(event);
            });
            item.addEventListener('pointerdown', (event) => {
                if (!isMobileLayout() || event.button !== 0) return;
                clearTableLongPress();
                tableLongPressOpened = false;
                tableLongPressTimer = window.setTimeout(() => {
                    tableLongPressOpened = true;
                    openTableMenuFromEvent(event);
                }, 600);
            });
            item.addEventListener('pointerup', clearTableLongPress);
            item.addEventListener('pointercancel', clearTableLongPress);
            item.addEventListener('pointerleave', clearTableLongPress);
        });

        const configButton = root.querySelector('.yzm-sidebar-action[data-yzm-action="config"]');
        if (configButton && configButton.dataset.yzmBound !== 'true') {
            configButton.dataset.yzmBound = 'true';
            configButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                activeWorkspaceView = 'config';
                setMobileDetailOpen(root, false);
                root.querySelectorAll('.yzm-nav-item-active, .yzm-nav-table-active').forEach((node) => {
                    node.classList.remove('yzm-nav-item-active', 'yzm-nav-table-active');
                });
                clearSidebarActionActive(root);
                configButton.classList.add('yzm-sidebar-action-active');
                renderConfigWorkspace(root);
                updateWorkspaceMode(root);
                refreshTagPresetSelect(root);
            });
        }

        const traceButton = root.querySelector('.yzm-sidebar-action[data-yzm-action="trace"]');
        if (traceButton && traceButton.dataset.yzmBound !== 'true') {
            traceButton.dataset.yzmBound = 'true';
            traceButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                activeWorkspaceView = 'trace';
                setMobileDetailOpen(root, false);
                root.querySelectorAll('.yzm-nav-item-active, .yzm-nav-table-active').forEach((node) => {
                    node.classList.remove('yzm-nav-item-active', 'yzm-nav-table-active');
                });
                clearSidebarActionActive(root);
                traceButton.classList.add('yzm-sidebar-action-active');
                renderTraceWorkspace(root);
                updateWorkspaceMode(root);
            });
        }

        const summaryToolButton = root.querySelector('.yzm-sidebar-action[data-yzm-action="summaryTool"]');
        if (summaryToolButton && summaryToolButton.dataset.yzmBound !== 'true') {
            summaryToolButton.dataset.yzmBound = 'true';
            summaryToolButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                activeWorkspaceView = 'summaryTool';
                setMobileDetailOpen(root, false);
                root.querySelectorAll('.yzm-nav-item-active, .yzm-nav-table-active').forEach((node) => {
                    node.classList.remove('yzm-nav-item-active', 'yzm-nav-table-active');
                });
                clearSidebarActionActive(root);
                summaryToolButton.classList.add('yzm-sidebar-action-active');
                renderSummaryToolWorkspace(root);
                updateWorkspaceMode(root);
            });
        }

        const apiButton = root.querySelector('.yzm-sidebar-action[data-yzm-action="api"]');
        if (apiButton && apiButton.dataset.yzmBound !== 'true') {
            apiButton.dataset.yzmBound = 'true';
            apiButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                activeWorkspaceView = 'api';
                setMobileDetailOpen(root, false);
                root.querySelectorAll('.yzm-nav-item-active, .yzm-nav-table-active').forEach((node) => {
                    node.classList.remove('yzm-nav-item-active', 'yzm-nav-table-active');
                });
                clearSidebarActionActive(root);
                apiButton.classList.add('yzm-sidebar-action-active');
                renderApiWorkspace(root);
                updateWorkspaceMode(root);
            });
        }

        const vectorButton = root.querySelector('.yzm-sidebar-action[data-yzm-action="vector"]');
        if (vectorButton && vectorButton.dataset.yzmBound !== 'true') {
            vectorButton.dataset.yzmBound = 'true';
            vectorButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                activeWorkspaceView = 'vector';
                setMobileDetailOpen(root, false);
                root.querySelectorAll('.yzm-nav-item-active, .yzm-nav-table-active').forEach((node) => {
                    node.classList.remove('yzm-nav-item-active', 'yzm-nav-table-active');
                });
                clearSidebarActionActive(root);
                vectorButton.classList.add('yzm-sidebar-action-active');
                updateWorkspaceMode(root);
                getVectorStore()?.whenReady?.().then(async () => {
                    await syncCurrentManagedVectorBookNames({ force: true, render: false });
                    renderVectorWorkspace(root, { selectFirstVisible: true });
                });
            });
        }

        const schemeButton = root.querySelector('.yzm-sidebar-action[data-yzm-action="scheme"]');
        if (schemeButton && schemeButton.dataset.yzmBound !== 'true') {
            schemeButton.dataset.yzmBound = 'true';
            schemeButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                activeWorkspaceView = 'scheme';
                setMobileDetailOpen(root, false);
                root.querySelectorAll('.yzm-nav-item-active, .yzm-nav-table-active').forEach((node) => {
                    node.classList.remove('yzm-nav-item-active', 'yzm-nav-table-active');
                });
                clearSidebarActionActive(root);
                schemeButton.classList.add('yzm-sidebar-action-active');
                renderPromptSchemeWorkspace(root);
                updateWorkspaceMode(root);
            });
        }

        if (root.dataset.yzmVectorBound !== 'true') {
            root.dataset.yzmVectorBound = 'true';
            let vectorLongPressTimer = null;
            let vectorLongPressOpened = false;
            const clearVectorLongPress = () => {
                window.clearTimeout(vectorLongPressTimer);
                vectorLongPressTimer = null;
            };

            root.addEventListener('click', async (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const actionButton = target?.closest('[data-yzm-vector-action]');
                const bookButton = target?.closest('[data-yzm-vector-book-id]');
                const segmentRow = target?.closest('[data-yzm-vector-segment-index]');
                const pager = target?.closest('[data-yzm-vector-page]');

                if (actionButton) {
                    event.preventDefault();
                    event.stopPropagation();
                    await handleVectorAction(root, actionButton.dataset.yzmVectorAction);
                    return;
                }

                if (bookButton) {
                    event.preventDefault();
                    event.stopPropagation();
                    if (vectorLongPressOpened) {
                        vectorLongPressOpened = false;
                        return;
                    }
                    const store = await ensureVectorStoreReady();
                    if (!store) return;
                    store.selectBook(bookButton.dataset.yzmVectorBookId);
                    vectorUiState.segmentPage = 1;
                    renderVectorWorkspace(root);
                    return;
                }

                if (segmentRow) {
                    event.preventDefault();
                    event.stopPropagation();
                    openVectorSegmentEditor(root, segmentRow.dataset.yzmVectorSegmentIndex);
                    return;
                }

                if (pager) {
                    event.preventDefault();
                    event.stopPropagation();
                    const delta = Number(pager.dataset.yzmVectorPageDelta) || 0;
                    if (pager.dataset.yzmVectorPage === 'segment') vectorUiState.segmentPage += delta;
                    const book = getVectorStore()?.getBook?.();
                    if (book) root.querySelector('.yzm-vector-segment-panel')?.replaceWith(createVectorSegmentPanel(book));
                    updateVectorProgressView(root);
                }
            });

            root.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                const target = event.target instanceof Element ? event.target : null;
                const segmentRow = target?.closest('[data-yzm-vector-segment-index]');
                if (!segmentRow) return;
                event.preventDefault();
                event.stopPropagation();
                openVectorSegmentEditor(root, segmentRow.dataset.yzmVectorSegmentIndex);
            });

            root.addEventListener('contextmenu', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const bookButton = target?.closest('[data-yzm-vector-book-id]');
                if (!bookButton) return;
                event.preventDefault();
                event.stopPropagation();
                openVectorBookActionMenu(root, bookButton.dataset.yzmVectorBookId, event.clientX, event.clientY);
            });

            root.addEventListener('pointerdown', (event) => {
                if (!isMobileLayout() || event.button !== 0) return;
                const target = event.target instanceof Element ? event.target : null;
                const bookButton = target?.closest('[data-yzm-vector-book-id]');
                if (!bookButton) return;
                clearVectorLongPress();
                vectorLongPressOpened = false;
                vectorLongPressTimer = window.setTimeout(() => {
                    vectorLongPressOpened = true;
                    openVectorBookActionMenu(root, bookButton.dataset.yzmVectorBookId, event.clientX, event.clientY);
                }, 600);
            });
            root.addEventListener('pointerup', clearVectorLongPress);
            root.addEventListener('pointercancel', clearVectorLongPress);
            root.addEventListener('pointerleave', clearVectorLongPress);

            root.addEventListener('input', (event) => {
                const target = event.target;
                if (target?.closest?.('.yzm-vector-book-search')) {
                    vectorUiState.bookQuery = target.value || '';
                    window.clearTimeout(vectorSearchTimer);
                    vectorSearchTimer = window.setTimeout(() => renderVectorWorkspace(root), 120);
                    return;
                }

                if (target?.closest?.('.yzm-vector-segment-search')) {
                    vectorUiState.segmentQuery = target.value || '';
                    vectorUiState.segmentPage = 1;
                    window.clearTimeout(vectorSearchTimer);
                    vectorSearchTimer = window.setTimeout(() => renderVectorWorkspace(root), 120);
                }
            });

            root.addEventListener('change', (event) => {
                const target = event.target;
                if (!target?.matches?.('[data-yzm-vector-file]')) return;
                handleVectorFileImport(root, target);
            });
        }

        if (root.dataset.yzmRequestProbeBound !== 'true') {
            root.dataset.yzmRequestProbeBound = 'true';
            window.addEventListener('yzm-memory-request-probe-updated', () => {
                if (activeWorkspaceView !== 'api' || activeApiSectionId !== 'requestProbe') return;
                renderApiWorkspace(root);
            });
        }

        if (root.dataset.yzmPhoneWechatAvatarBound !== 'true') {
            root.dataset.yzmPhoneWechatAvatarBound = 'true';
            let avatarRefreshTimer = null;
            const scheduleAvatarRefresh = () => {
                const shell = root.querySelector('.yzm-shell');
                if (shell?.hidden) return;
                window.clearTimeout(avatarRefreshTimer);
                avatarRefreshTimer = window.setTimeout(() => refreshPhoneWechatCharacterAvatars(root), 120);
            };
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') scheduleAvatarRefresh();
            });
            window.addEventListener('focus', scheduleAvatarRefresh);
            window.addEventListener('phone:panelVisibility', scheduleAvatarRefresh);
            window.addEventListener('phone:updateGlobalBadge', scheduleAvatarRefresh);
            window.setInterval(scheduleAvatarRefresh, 2500);
        }

        if (root.dataset.yzmApiActionBound !== 'true') {
            root.dataset.yzmApiActionBound = 'true';
            root.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const apiActionButton = target?.closest?.('.yzm-api-view [data-yzm-api-action]');
                if (!apiActionButton) return;

                event.preventDefault();
                event.stopPropagation();

                const action = apiActionButton.dataset.yzmApiAction;
                if (action === 'newLlmPreset') startNewLlmApiPreset(root);
                if (action === 'renameLlmPreset') renameCurrentLlmApiPreset(root);
                if (action === 'saveLlmPreset') saveCurrentLlmApiPreset(root);
                if (action === 'deleteLlmPreset') deleteCurrentLlmApiPreset(root);
                if (action === 'testLlmConnection') void testLlmConnection(root, apiActionButton);
                if (action === 'fetchLlmModels') void fetchLlmModels(root, apiActionButton);
                if (action === 'saveVectorSearchSettings') saveVectorSearchSettingsFromForm(root);
                if (action === 'saveEmbeddingSettings') saveEmbeddingSettingsFromForm(root);
                if (action === 'testEmbeddingConnection') void testEmbeddingConnection(root, apiActionButton);
                if (action === 'fetchEmbeddingModels') void fetchEmbeddingModels(root, apiActionButton);
                if (action === 'saveRerankSettings') saveRerankSettingsFromForm(root);
                if (action === 'testRerankConnection') void testRerankConnection(root, apiActionButton);
                if (action === 'fetchRerankModels') void fetchRerankModels(root, apiActionButton);
            }, true);
        }

        root.querySelectorAll('.yzm-config-nav-item').forEach((item) => {
            if (item.dataset.yzmBound === 'true') return;
            item.dataset.yzmBound = 'true';
            item.addEventListener('click', () => {
                activeConfigSectionId = item.dataset.yzmConfigSectionId || 'init';
                root.querySelectorAll('.yzm-config-nav-item-active').forEach((node) => {
                    node.classList.remove('yzm-config-nav-item-active');
                });
                item.classList.add('yzm-config-nav-item-active');
                renderConfigWorkspace(root);
                if (activeConfigSectionId === 'init') refreshTagPresetSelect(root);
            });
        });

        root.querySelectorAll('.yzm-api-nav-item').forEach((item) => {
            if (item.dataset.yzmBound === 'true') return;
            item.dataset.yzmBound = 'true';
            item.addEventListener('click', () => {
                activeApiSectionId = item.dataset.yzmApiSectionId || 'llm';
                root.querySelectorAll('.yzm-api-nav-item-active').forEach((node) => {
                    node.classList.remove('yzm-api-nav-item-active');
                });
                item.classList.add('yzm-api-nav-item-active');
                renderApiWorkspace(root);
            });
        });

        root.querySelectorAll('.yzm-trace-nav-item').forEach((item) => {
            if (item.dataset.yzmBound === 'true') return;
            item.dataset.yzmBound = 'true';
            item.addEventListener('click', () => {
                activeTraceSectionId = item.dataset.yzmTraceSectionId || 'manual';
                root.querySelectorAll('.yzm-trace-nav-item-active').forEach((node) => {
                    node.classList.remove('yzm-trace-nav-item-active');
                });
                item.classList.add('yzm-trace-nav-item-active');
                renderTraceWorkspace(root);
            });
        });

        root.querySelectorAll('.yzm-summary-tool-nav-item').forEach((item) => {
            if (item.dataset.yzmBound === 'true') return;
            item.dataset.yzmBound = 'true';
            item.addEventListener('click', () => {
                activeSummaryToolSectionId = item.dataset.yzmSummaryToolSectionId || 'manual';
                root.querySelectorAll('.yzm-summary-tool-nav-item-active').forEach((node) => {
                    node.classList.remove('yzm-summary-tool-nav-item-active');
                });
                item.classList.add('yzm-summary-tool-nav-item-active');
                renderSummaryToolWorkspace(root);
            });
        });

        const traceView = root.querySelector('.yzm-trace-view');
        if (traceView && traceView.dataset.yzmTraceBound !== 'true') {
            traceView.dataset.yzmTraceBound = 'true';
            traceView.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const actionButton = target?.closest('[data-yzm-trace-action]');
                const taskButton = target?.closest('[data-yzm-task-action]');
                const batchSwitch = target?.closest('[data-yzm-task-batch-enabled]');
                const optimizeContextSwitch = target?.closest('[data-yzm-optimize-context-toggle]');
                if (!actionButton && !taskButton && !batchSwitch && !optimizeContextSwitch) return;
                event.preventDefault();
                event.stopPropagation();
                if (actionButton?.dataset.yzmTraceAction === 'editPointer') openTracePointerDialog(root);
                if (optimizeContextSwitch) {
                    toggleConfigSwitch(optimizeContextSwitch);
                    return;
                }
                if (batchSwitch) {
                    updateTaskBatchEnabled(batchSwitch);
                    return;
                }
                if (taskButton) void runTaskFromPanel(root, taskButton, taskButton.dataset.yzmTaskAction || '');
            });
            traceView.addEventListener('change', (event) => {
                const target = event.target instanceof HTMLInputElement ? event.target : null;
                if (target?.matches('[data-yzm-task-batch-size]')) {
                    updateTaskBatchSize(target);
                    return;
                }
                if (!target || target.name !== 'yzm-trace-run-mode') return;
                const panel = target.closest('.yzm-trace-panel');
                panel?.querySelectorAll('.yzm-trace-radio-active').forEach((node) => {
                    node.classList.remove('yzm-trace-radio-active');
                });
                target.closest('.yzm-trace-radio')?.classList.add('yzm-trace-radio-active');
                updatePluginSetting('traceRunMode', target.value === 'silent' ? 'silent' : 'confirm');
            });
            traceView.addEventListener('blur', (event) => {
                const target = event.target instanceof HTMLInputElement ? event.target : null;
                if (target?.matches('[data-yzm-task-batch-size]')) updateTaskBatchSize(target);
            }, true);
        }

        const summaryToolView = root.querySelector('.yzm-summary-tool-view');
        if (summaryToolView && summaryToolView.dataset.yzmSummaryToolBound !== 'true') {
            summaryToolView.dataset.yzmSummaryToolBound = 'true';
            summaryToolView.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const actionButton = target?.closest('[data-yzm-trace-action]');
                const taskButton = target?.closest('[data-yzm-task-action]');
                const batchSwitch = target?.closest('[data-yzm-task-batch-enabled]');
                const targetPicker = target?.closest('.yzm-summary-optimize-open-picker');
                if (!actionButton && !taskButton && !batchSwitch && !targetPicker) return;
                event.preventDefault();
                event.stopPropagation();
                if (targetPicker) {
                    openSummaryOptimizeTargetDialog(root);
                    return;
                }
                if (actionButton?.dataset.yzmTraceAction === 'editSummaryPointer') openSummaryPointerDialog(root);
                if (actionButton?.dataset.yzmTraceAction === 'editHistorySummaryPointer') openHistorySummaryPointerDialog(root);
                if (batchSwitch) {
                    updateTaskBatchEnabled(batchSwitch);
                    return;
                }
                if (taskButton) void runTaskFromPanel(root, taskButton, taskButton.dataset.yzmTaskAction || '');
            });
            summaryToolView.addEventListener('change', (event) => {
                const changed = event.target instanceof Element ? event.target : null;
                if (changed?.matches('[data-yzm-summary-optimize-target]')) {
                    refreshSummaryOptimizeTargets(changed.closest('.yzm-summary-tool-panel'));
                    return;
                }
                const target = event.target instanceof HTMLInputElement ? event.target : null;
                if (target?.matches('[data-yzm-task-batch-size]')) {
                    updateTaskBatchSize(target);
                    return;
                }
                if (!target || target.name !== 'yzm-summary-run-mode') return;
                const panel = target.closest('.yzm-summary-tool-panel');
                panel?.querySelectorAll('.yzm-trace-radio-active').forEach((node) => {
                    node.classList.remove('yzm-trace-radio-active');
                });
                target.closest('.yzm-trace-radio')?.classList.add('yzm-trace-radio-active');
                updatePluginSetting('summaryRunMode', target.value === 'silent' ? 'silent' : 'confirm');
            });
            summaryToolView.addEventListener('blur', (event) => {
                const target = event.target instanceof HTMLInputElement ? event.target : null;
                if (target?.matches('[data-yzm-task-batch-size]')) updateTaskBatchSize(target);
            }, true);
        }

        root.querySelectorAll('.yzm-scheme-nav-item').forEach((item) => {
            if (item.dataset.yzmBound === 'true') return;
            item.dataset.yzmBound = 'true';
            item.addEventListener('click', () => {
                activePromptSchemeSectionId = item.dataset.yzmSchemeSectionId || 'info';
                root.querySelectorAll('.yzm-scheme-nav-item-active').forEach((node) => {
                    node.classList.remove('yzm-scheme-nav-item-active');
                });
                item.classList.add('yzm-scheme-nav-item-active');
                renderPromptSchemeWorkspace(root);
            });
        });

        const schemeView = root.querySelector('.yzm-scheme-view');
        if (schemeView && schemeView.dataset.yzmSchemeBound !== 'true') {
            schemeView.dataset.yzmSchemeBound = 'true';
            schemeView.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const menuButton = target?.closest('[data-yzm-scheme-menu]');
                const schemeAction = target?.closest('[data-yzm-scheme-action]');
                const schemeIoAction = target?.closest('[data-yzm-scheme-io-action]');
                const modeButton = target?.closest('[data-yzm-scheme-mode]');
                const autoLoadToggle = target?.closest('[data-yzm-scheme-autoload-toggle]');
                const expandButton = target?.closest('[data-yzm-scheme-expand]');
                const timedPromptToggle = target?.closest('[data-yzm-timed-prompt-toggle]');
                const timedPromptAdd = target?.closest('[data-yzm-timed-prompt-add]');
                const timedPromptEdit = target?.closest('[data-yzm-timed-prompt-edit]');
                const timedPromptDelete = target?.closest('[data-yzm-timed-prompt-delete]');
                const timedPromptSave = target?.closest('[data-yzm-timed-prompt-save]');
                const historianPromptAction = target?.closest('[data-yzm-historian-prompt-action]');
                const characterStatusPromptAction = target?.closest('[data-yzm-character-status-prompt-action]');
                const storyDirectorPromptAction = target?.closest('[data-yzm-story-director-prompt-action]');
                if (schemeIoAction) {
                    event.preventDefault();
                    event.stopPropagation();
                    const action = schemeIoAction.dataset.yzmSchemeIoAction;
                    if (action === 'import') choosePromptSchemeImportFile(root);
                    if (action === 'export-current') exportPromptSchemes('current');
                    if (action === 'export-all') exportPromptSchemes('all');
                    return;
                }
                if (autoLoadToggle) {
                    event.preventDefault();
                    event.stopPropagation();
                    const isOn = toggleConfigSwitch(autoLoadToggle);
                    togglePromptSchemeAutoLoad(root, isOn);
                    return;
                }
                if (historianPromptAction) {
                    event.preventDefault();
                    event.stopPropagation();
                    const action = historianPromptAction.dataset.yzmHistorianPromptAction || '';
                    if (action === 'newHistorianPrompt') startNewHistorianPrompt(root);
                    if (action === 'saveHistorianPrompt') saveActiveHistorianPrompt(root);
                    if (action === 'deleteHistorianPrompt') deleteActiveHistorianPrompt(root);
                    return;
                }
                if (characterStatusPromptAction) {
                    event.preventDefault();
                    event.stopPropagation();
                    const action = characterStatusPromptAction.dataset.yzmCharacterStatusPromptAction || '';
                    if (action === 'newCharacterStatusPrompt') startNewCharacterStatusPrompt(root);
                    if (action === 'saveCharacterStatusPrompt') saveActiveCharacterStatusPrompt(root);
                    if (action === 'deleteCharacterStatusPrompt') deleteActiveCharacterStatusPrompt(root);
                    return;
                }
                if (storyDirectorPromptAction) {
                    event.preventDefault();
                    event.stopPropagation();
                    const action = storyDirectorPromptAction.dataset.yzmStoryDirectorPromptAction || '';
                    if (action === 'newStoryDirectorPrompt') void startNewStoryDirectorPrompt(root);
                    if (action === 'saveStoryDirectorPrompt') void saveActiveStoryDirectorPrompt(root);
                    if (action === 'deleteStoryDirectorPrompt') void deleteActiveStoryDirectorPrompt(root);
                    return;
                }
                if (timedPromptToggle) {
                    event.preventDefault();
                    event.stopPropagation();
                    const isOn = toggleConfigSwitch(timedPromptToggle);
                    if (timedPromptToggle.dataset.yzmTimedPromptToggle === 'global') {
                        setTimedPromptGlobalEnabled(isOn);
                    } else {
                        setTimedPromptRuleEnabled(timedPromptToggle.dataset.yzmTimedPromptRuleId || '', isOn);
                    }
                    return;
                }
                if (timedPromptAdd) {
                    event.preventDefault();
                    event.stopPropagation();
                    addTimedPromptRule(root);
                    return;
                }
                if (timedPromptEdit) {
                    event.preventDefault();
                    event.stopPropagation();
                    editTimedPromptRule(root, timedPromptEdit.dataset.yzmTimedPromptEdit || '');
                    return;
                }
                if (timedPromptDelete) {
                    event.preventDefault();
                    event.stopPropagation();
                    deleteTimedPromptRule(root, timedPromptDelete.dataset.yzmTimedPromptDelete || '');
                    return;
                }
                if (timedPromptSave) {
                    event.preventDefault();
                    event.stopPropagation();
                    saveTimedPromptInjectionSettings(root);
                    return;
                }
                if (modeButton) {
                    event.preventDefault();
                    event.stopPropagation();
                    const sectionId = modeButton.dataset.yzmSchemeModeSection || '';
                    const modeId = modeButton.dataset.yzmSchemeMode || '';
                    if (sectionId === 'trace') saveFillModeSetting(modeId);
                    updateActivePromptSchemeMode(sectionId, modeId);
                    modeButton.closest('[data-yzm-scheme-mode-group]')?.querySelectorAll('.yzm-scheme-mode-button').forEach((button) => {
                        button.classList.toggle('yzm-scheme-mode-button-active', button === modeButton);
                    });
                    renderPromptSchemeWorkspace(root);
                    return;
                }
                if (schemeAction && !menuButton) {
                    event.preventDefault();
                    event.stopPropagation();
                    const action = schemeAction.dataset.yzmSchemeAction;
                    if (action === 'new') startNewPromptScheme(root);
                    if (action === 'rename') renameActivePromptScheme(root);
                    if (action === 'delete') deleteActivePromptScheme(root);
                    if (action === 'save') saveActivePromptScheme(root);
                    return;
                }
                if (menuButton) {
                    event.preventDefault();
                    event.stopPropagation();
                    const menu = menuButton.closest('.yzm-scheme-current-menu')?.querySelector('.yzm-scheme-current-menu-list');
                    const shouldOpen = !!menu?.hidden;
                    schemeView.querySelectorAll('.yzm-scheme-current-menu-list').forEach((node) => {
                        node.hidden = true;
                    });
                    schemeView.querySelectorAll('[data-yzm-scheme-menu]').forEach((node) => {
                        node.setAttribute('aria-expanded', 'false');
                    });
                    if (menu) menu.hidden = !shouldOpen;
                    menuButton.setAttribute('aria-expanded', String(shouldOpen));
                    return;
                }
                if (!expandButton) return;
                event.preventDefault();
                event.stopPropagation();
                const card = expandButton.closest('[data-yzm-scheme-editor-card]');
                if (!card) return;
                openPromptSchemeEditorDialog(root, card.querySelector('.yzm-scheme-textarea'));
            });
            schemeView.addEventListener('input', (event) => {
                const target = event.target;
                if (target?.matches?.('[data-yzm-historian-prompt-field]')) {
                    updateActiveHistorianPromptField(
                        target.dataset.yzmHistorianPromptField || '',
                        target.value,
                    );
                    const counter = root.querySelector('[data-yzm-historian-prompt-counter]');
                    if (counter && target.dataset.yzmHistorianPromptField === 'prompt') {
                        counter.textContent = `字数统计：${target.value.length} / 50000`;
                    }
                    return;
                }
                if (target?.matches?.('[data-yzm-character-status-prompt-field]')) {
                    updateActiveCharacterStatusPromptField(
                        target.dataset.yzmCharacterStatusPromptField || '',
                        target.value,
                    );
                    return;
                }
                if (target?.matches?.('[data-yzm-story-director-prompt-field]')) {
                    updateActiveStoryDirectorPromptField(
                        target.dataset.yzmStoryDirectorPromptField || '',
                        target.value,
                    );
                    const counter = root.querySelector('[data-yzm-story-director-prompt-counter]');
                    if (counter && target.dataset.yzmStoryDirectorPromptField === 'prompt') {
                        counter.textContent = `字数统计：${target.value.length} / 50000`;
                    }
                    return;
                }
                if (target?.matches?.('[data-yzm-timed-prompt-field]')) {
                    updateTimedPromptRuleField(
                        target.dataset.yzmTimedPromptRuleId || '',
                        target.dataset.yzmTimedPromptField || '',
                        target.value,
                    );
                    return;
                }
                if (!target?.matches?.('.yzm-scheme-textarea[data-yzm-scheme-field]')) return;
                updateActivePromptSchemeDraftPrompt(target.dataset.yzmSchemeField, target.value);
                const counter = root.querySelector(`[data-yzm-scheme-counter="${escapeSelectorValue(target.dataset.yzmSchemeField)}"]`);
                if (counter) counter.textContent = `字数统计：${target.value.length} / 50000`;
            });
            schemeView.addEventListener('change', (event) => {
                const target = event.target;
                if (target?.matches?.('[data-yzm-historian-prompt-select]')) {
                    applyHistorianPromptSelection(root, target.value);
                    return;
                }
                if (target?.matches?.('[data-yzm-character-status-prompt-select]')) {
                    applyCharacterStatusPromptSelection(root, target.value);
                    return;
                }
                if (target?.matches?.('[data-yzm-story-director-prompt-select]')) {
                    void applyStoryDirectorPromptSelection(root, target.value);
                    return;
                }
                if (!target?.matches?.('[data-yzm-scheme-select]')) return;
                applyPromptSchemeSelection(root, target.value);
            });
            document.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                if (target?.closest?.('.yzm-scheme-current-menu')) return;
                schemeView.querySelectorAll('.yzm-scheme-current-menu-list').forEach((node) => {
                    node.hidden = true;
                });
                schemeView.querySelectorAll('[data-yzm-scheme-menu]').forEach((node) => {
                    node.setAttribute('aria-expanded', 'false');
                });
            });
        }

        const apiView = root.querySelector('.yzm-api-view');
        if (apiView && apiView.dataset.yzmApiBound !== 'true') {
            apiView.dataset.yzmApiBound = 'true';
            apiView.addEventListener('click', (event) => {
                const target = event.target instanceof Element ? event.target : null;
                const configSwitch = target?.closest?.('.yzm-config-switch');
                const secretButton = target?.closest?.('.yzm-api-icon-button');
                const apiChoice = target?.closest?.('.yzm-api-choice');
                const requestProbeRefresh = target?.closest?.('.yzm-request-probe-refresh');
                const requestProbeJump = target?.closest?.('[data-yzm-request-probe-jump]');
                const requestProbeSourceButton = target?.closest?.('[data-yzm-request-probe-source]');

                if (requestProbeSourceButton) {
                    requestProbeSource = requestProbeSourceButton.dataset.yzmRequestProbeSource === 'storyDirector'
                        ? 'storyDirector'
                        : 'request';
                    requestProbeSearchQuery = '';
                    renderApiWorkspace(root);
                    return;
                }

                if (requestProbeRefresh) {
                    requestProbeSearchQuery = root.querySelector('[data-yzm-request-probe-search]')?.value || requestProbeSearchQuery;
                    renderApiWorkspace(root);
                    return;
                }

                if (requestProbeJump) {
                    jumpToRequestProbeKeyword(root);
                    return;
                }

                if (configSwitch) {
                    toggleConfigSwitch(configSwitch);
                    return;
                }

                if (apiChoice) {
                    apiChoice.closest('.yzm-api-choice-group')?.querySelectorAll('.yzm-api-choice').forEach((choice) => {
                        const isActive = choice === apiChoice;
                        choice.classList.toggle('yzm-api-choice-active', isActive);
                        choice.querySelector('i')?.classList.toggle('fa-solid', isActive);
                        choice.querySelector('i')?.classList.toggle('fa-regular', !isActive);
                        choice.querySelector('i')?.classList.toggle('fa-circle-dot', isActive);
                        choice.querySelector('i')?.classList.toggle('fa-circle', !isActive);
                    });
                    if (apiChoice.dataset.yzmApiField === 'llmMode') {
                        const mode = apiChoice.dataset.yzmApiValue || 'tavern';
                        saveGlobalLlmApiMode(mode);
                        syncLlmApiModeVisibility(apiView, mode);
                    }
                    return;
                }

                if (secretButton) {
                    event.preventDefault();
                    const input = secretButton.closest('.yzm-api-secret-wrap')?.querySelector('.yzm-api-input');
                    if (!input) return;
                    const isMasked = input.classList.toggle('yzm-api-secret-masked');
                    secretButton.querySelector('i')?.classList.toggle('fa-eye', isMasked);
                    secretButton.querySelector('i')?.classList.toggle('fa-eye-slash', !isMasked);
                }
            });
            apiView.addEventListener('input', (event) => {
                const target = event.target;
                if (target?.matches?.('[data-yzm-request-probe-search]')) {
                    requestProbeSearchQuery = target.value || '';
                    filterRequestProbeItems(root, target.value || '');
                    return;
                }
                if (!target?.matches?.('[data-yzm-vector-search-setting]')) return;
                syncVectorSearchSettingInput(target);
            });
            apiView.addEventListener('change', (event) => {
                const target = event.target;
                if (target?.matches?.('[data-yzm-llm-task-route]')) {
                    const routeKind = target.dataset.yzmLlmTaskRoute;
                    const routes = getLlmApiTaskRoutes();
                    saveLlmApiTaskRoutes({ ...routes, [routeKind]: target.value || '' });
                    return;
                }
                if (target?.matches?.('[data-yzm-vector-search-setting]')) {
                    normalizeVectorSearchInput(target);
                    return;
                }
                if (target?.matches?.('[data-yzm-api-field="provider"]')) {
                    syncLlmProviderDefaults(root, { force: true });
                    return;
                }
                if (target?.matches?.('[data-yzm-api-field="embeddingProvider"]')) {
                    const settings = YuzukiMemory.EmbeddingClient?.activateProvider?.(target.value);
                    if (settings) applyEmbeddingApiForm(root, settings);
                    else syncEmbeddingProviderDefaults(root, { force: true, clearApiKey: true });
                    return;
                }
                if (!target?.matches?.('[data-yzm-llm-preset-select]')) return;
                const preset = getLlmApiPresets().find((entry) => entry.id === target.value);
                saveActiveLlmApiPresetId(preset?.id || '');
                applyLlmApiPreset(root, preset || createEmptyLlmApiPreset());
            });
            apiView.addEventListener('blur', (event) => {
                const target = event.target;
                if (!target?.matches?.('[data-yzm-vector-search-setting]')) return;
                normalizeVectorSearchInput(target);
            }, true);
            apiView.addEventListener('keydown', (event) => {
                const target = event.target;
                if (event.key !== 'Enter' || !target?.matches?.('[data-yzm-request-probe-search]')) return;
                event.preventDefault();
                jumpToRequestProbeKeyword(root);
            });
        }

        const configView = root.querySelector('.yzm-config-view');
        if (configView && configView.dataset.yzmPresetBound !== 'true') {
            configView.dataset.yzmPresetBound = 'true';
            configView.addEventListener('input', (event) => {
                const target = event.target;
                if (target?.matches?.('[data-yzm-log-viewer-search]')) {
                    filterLogViewerItems(root);
                }
            });
            configView.addEventListener('change', (event) => {
                const target = event.target;
                if (target?.matches?.('[data-yzm-story-director-interval]')) {
                    saveStoryDirectorIntervalInput(target);
                    return;
                }
                if (!target?.matches?.('[data-yzm-preset-select]')) return;
                applyTagPreset(root, target.value);
            });
            configView.addEventListener('click', (event) => {
                const target = event.target;
                const newButton = target?.closest?.('.yzm-preset-new');
                const saveButton = target?.closest?.('.yzm-preset-save');
                const deleteButton = target?.closest?.('.yzm-preset-delete');
                const quickTag = target?.closest?.('[data-yzm-quick-tag]');
                const tagFilterHelpButton = target?.closest?.('.yzm-tag-filter-help-button');
                const tagDiagnosticButton = target?.closest?.('.yzm-tag-diagnostic-button');
                const fillModeButton = target?.closest?.('[data-yzm-fill-mode]');
                const configSwitch = target?.closest?.('.yzm-config-switch');
                const autoSummaryReset = target?.closest?.('.yzm-auto-summary-reset');
                const autoSummaryCheck = target?.closest?.('.yzm-auto-summary-check');
                const autoSummaryVectorButton = target?.closest?.('.yzm-auto-summary-vector-button');
                const autoSummaryWorldbookButton = target?.closest?.('.yzm-auto-summary-worldbook-button');
                const logViewerRefresh = target?.closest?.('.yzm-log-viewer-refresh');
                const logViewerCopy = target?.closest?.('.yzm-log-viewer-copy');
                const logViewerClear = target?.closest?.('.yzm-log-viewer-clear');
                const logFilter = target?.closest?.('[data-yzm-log-level]');
                const updateNoticeButton = target?.closest?.('[data-yzm-action="showUpdateNotice"]');
                const worldbookRefresh = target?.closest?.('.yzm-task-worldbook-refresh');
                const worldbookEntryButton = target?.closest?.('.yzm-task-worldbook-entry-trigger');
                const floatingIconOption = target?.closest?.('[data-yzm-floating-icon-style]');

                if (floatingIconOption) {
                    event.preventDefault();
                    event.stopPropagation();
                    const nextStyle = normalizeFloatingIconStyle(floatingIconOption.dataset.yzmFloatingIconStyle);
                    updatePluginSetting('floatingIconStyle', nextStyle);
                    floatingIconOption.closest('.yzm-floating-icon-picker-grid')?.querySelectorAll('[data-yzm-floating-icon-style]').forEach((button) => {
                        const isActive = button === floatingIconOption;
                        button.classList.toggle('yzm-floating-icon-option-active', isActive);
                        button.setAttribute('aria-checked', String(isActive));
                    });
                    return;
                }

                if (updateNoticeButton) {
                    event.preventDefault();
                    event.stopPropagation();
                    openUpdateNoticeDialog(root, { markSeen: false });
                    return;
                }

                if (worldbookRefresh) {
                    event.preventDefault();
                    event.stopPropagation();
                    void refreshTaskWorldbookList(root, { force: true });
                    return;
                }

                if (worldbookEntryButton) {
                    event.preventDefault();
                    event.stopPropagation();
                    const source = taskWorldbookSourcesById.get(String(worldbookEntryButton.dataset.yzmTaskWorldbookSourceId || ''));
                    if (source) void chooseTaskWorldbookEntries(root, source);
                    return;
                }

                if (newButton) {
                    createNewTagPreset(root);
                    return;
                }

                if (saveButton) {
                    saveCurrentTagPreset(root);
                    return;
                }

                if (deleteButton) {
                    deleteCurrentTagPreset(root);
                    return;
                }

                if (quickTag) {
                    appendTagToInput(root, quickTag.closest('[data-yzm-tag-row]')?.dataset.yzmTagRow, quickTag.dataset.yzmQuickTag);
                    quickTag.classList.add('yzm-tag-chip-flash');
                    window.setTimeout(() => quickTag.classList.remove('yzm-tag-chip-flash'), 200);
                    return;
                }

                if (tagFilterHelpButton) {
                    openTagFilterHelpDialog(root);
                    return;
                }

                if (tagDiagnosticButton) {
                    void runTagDiagnostic(root, tagDiagnosticButton);
                    return;
                }

                if (fillModeButton) {
                    const mode = saveFillModeSetting(fillModeButton.dataset.yzmFillMode);
                    root.querySelectorAll('[data-yzm-fill-mode]').forEach((button) => {
                        button.classList.toggle('yzm-fill-mode-choice-active', button === fillModeButton);
                    });
                    root.querySelectorAll('.yzm-fill-batch-settings').forEach((panel) => {
                        panel.hidden = mode !== 'batch';
                    });
                    return;
                }

                if (autoSummaryVectorButton) {
                    void syncAutoSummaryVectorBook(root, autoSummaryVectorButton);
                    return;
                }

                if (autoSummaryWorldbookButton) {
                    void syncAutoSummaryWorldbook(autoSummaryWorldbookButton);
                    return;
                }

                if (autoSummaryReset) {
                    resetAutoSummarySettings();
                    renderConfigWorkspace(root);
                    return;
                }

                if (autoSummaryCheck) {
                    const settingKey = autoSummaryCheck.dataset.yzmAutoSummarySetting;
                    const isOn = !autoSummaryCheck.classList.contains('yzm-auto-summary-check-on');
                    autoSummaryCheck.classList.toggle('yzm-auto-summary-check-on', isOn);
                    autoSummaryCheck.replaceChildren();
                    if (isOn) autoSummaryCheck.appendChild(createIconNode('fa-solid fa-check', ''));
                    if (settingKey) updateAutoSummarySetting(settingKey, isOn);
                    if (settingKey === 'hideSummaryFloors' && isOn) {
                        applySummaryHiddenFloorsFromSettings();
                    }
                    return;
                }

                if (logViewerRefresh) {
                    renderConfigWorkspace(root);
                    return;
                }

                if (logViewerCopy) {
                    copyLogViewerLogs(root, logViewerCopy);
                    return;
                }

                if (logViewerClear) {
                    clearLogViewerLogs(root);
                    return;
                }

                if (logFilter) {
                    root.querySelectorAll('.yzm-log-stat-active').forEach((node) => node.classList.remove('yzm-log-stat-active'));
                    logFilter.classList.add('yzm-log-stat-active');
                    filterLogViewerItems(root);
                    return;
                }

                if (configSwitch) {
                    const isOn = toggleConfigSwitch(configSwitch);
                    const autoSummarySettingKey = configSwitch.dataset.yzmAutoSummarySetting;
                    const pluginSettingKey = configSwitch.dataset.yzmPluginSetting;
                    if (pluginSettingKey === 'storyDirectorEnabled') {
                        if (!updateStoryDirectorEnabled(isOn)) {
                            setConfigSwitchState(configSwitch, !isOn);
                            showTaskToast('当前会话尚未就绪，自动剧情规划开关未保存。', 'error');
                        }
                    } else if (pluginSettingKey === 'taskWorldbookEnabled') {
                        const saved = saveTaskWorldbookSelection({ enabled: isOn, initialized: getTaskWorldbookSelection().initialized });
                        if (!saved) {
                            setConfigSwitchState(configSwitch, getTaskWorldbookSelection().enabled);
                            showTaskToast('当前聊天尚未就绪，任务世界书开关未保存。', 'error');
                        }
                        void refreshTaskWorldbookList(root);
                    } else if (autoSummarySettingKey) {
                        updateAutoSummarySetting(autoSummarySettingKey, isOn);
                        if (isOn && autoSummarySettingKey === 'autoVectorizeAfterHistory') {
                            setConfigSwitchState(root.querySelector('[data-yzm-auto-summary-setting="autoSyncSummaryWorldbook"]'), false);
                        } else if (isOn && autoSummarySettingKey === 'autoSyncSummaryWorldbook') {
                            setConfigSwitchState(root.querySelector('[data-yzm-auto-summary-setting="autoVectorizeAfterHistory"]'), false);
                        }
                        const status = configSwitch.closest('.yzm-auto-summary-control-row')?.querySelector('.yzm-auto-summary-status');
                        if (status) status.textContent = isOn ? '已启用' : '未启用';
                        if (autoSummarySettingKey === 'hideSummaryFloors' && isOn) {
                            applySummaryHiddenFloorsFromSettings();
                        }
                    } else if (pluginSettingKey) {
                        updatePluginSetting(pluginSettingKey, isOn);
                        if (pluginSettingKey === 'mobileWorldInfoSelect2Compat') {
                            YuzukiMemory.MobileWorldInfoCompat?.setEnabled?.(isOn);
                        }
                        if (pluginSettingKey === 'hideFloorsEnabled' && isOn) {
                            applyHiddenFloorsFromSettings();
                        }
                        if (pluginSettingKey === 'keepFirstFloorVisible' && isOn) {
                            void YuzukiMemory.FloorHider?.ensureFirstFloorVisible?.();
                        }
                        if (pluginSettingKey === 'enableFilling') {
                            configSwitch.closest('.yzm-fill-mode-card')?.querySelectorAll('.yzm-fill-settings-body').forEach((panel) => {
                                panel.hidden = !isOn;
                            });
                        }
                    }
                }
            });
            configView.addEventListener('change', (event) => {
                const target = event.target;
                if (target?.matches?.('.yzm-task-worldbook-choice')) {
                    const source = taskWorldbookSourcesById.get(String(target.value || ''));
                    if (!source) {
                        void refreshTaskWorldbookList(root);
                        return;
                    }
                    if (target.checked) {
                        void chooseTaskWorldbookEntries(root, source);
                    } else {
                        if (!saveTaskWorldbookSourceSelection(source, false)) {
                            showTaskToast('当前聊天尚未就绪，任务世界书选择未保存。', 'error');
                        }
                        void refreshTaskWorldbookList(root);
                    }
                    return;
                }
                if (target?.matches?.('.yzm-auto-summary-number-input[data-yzm-auto-summary-setting]')) {
                    normalizeAutoSummaryNumberInput(target);
                    updateAutoSummarySetting(target.dataset.yzmAutoSummarySetting, Number(target.value));
                    return;
                }
                if (target instanceof HTMLInputElement && target.name === 'yzm-config-trace-run-mode') {
                    const panel = target.closest('.yzm-fill-batch-settings');
                    panel?.querySelectorAll('.yzm-trace-radio-active').forEach((node) => {
                        node.classList.remove('yzm-trace-radio-active');
                    });
                    target.closest('.yzm-trace-radio')?.classList.add('yzm-trace-radio-active');
                    updatePluginSetting('traceRunMode', target.value === 'silent' ? 'silent' : 'confirm');
                    return;
                }
                if (!target?.matches?.('.yzm-config-number-input[data-yzm-plugin-setting]')) return;
                const value = normalizePluginNumberSettingValue(target.dataset.yzmPluginSetting, target.value);
                target.value = String(value);
                updatePluginSetting(target.dataset.yzmPluginSetting, value);
                if (target.dataset.yzmPluginSetting === 'hiddenFloorCount') {
                    applyHiddenFloorsFromSettings();
                }
            });
            configView.addEventListener('blur', (event) => {
                const target = event.target;
                if (target?.matches?.('[data-yzm-story-director-interval]')) {
                    if (target.value !== String(YuzukiMemory.StoryDirectorRuntime?.getAutoPlanInterval?.() || 1)) {
                        saveStoryDirectorIntervalInput(target);
                    }
                    return;
                }
                if (target?.matches?.('.yzm-auto-summary-number-input[data-yzm-auto-summary-setting]')) {
                    normalizeAutoSummaryNumberInput(target);
                    updateAutoSummarySetting(target.dataset.yzmAutoSummarySetting, Number(target.value));
                    return;
                }
                if (!target?.matches?.('.yzm-config-number-input[data-yzm-plugin-setting]')) return;
                const value = normalizePluginNumberSettingValue(target.dataset.yzmPluginSetting, target.value);
                target.value = String(value);
                updatePluginSetting(target.dataset.yzmPluginSetting, value);
                if (target.dataset.yzmPluginSetting === 'hiddenFloorCount') {
                    applyHiddenFloorsFromSettings();
                }
            }, true);
        }

        const currentTableEdit = root.querySelector('.yzm-current-table-edit');
        if (currentTableEdit && currentTableEdit.dataset.yzmBound !== 'true') {
            currentTableEdit.dataset.yzmBound = 'true';
            currentTableEdit.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openTableEditor(root);
            });
        }

        root.querySelectorAll('.yzm-character-nearby-tag[data-yzm-nearby-record-id]').forEach((button) => {
            if (button.dataset.yzmBound === 'true') return;
            button.dataset.yzmBound = 'true';
            button.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openSurroundingCharacterProfile(root, button.dataset.yzmNearbyRecordId);
            });
        });

        root.querySelectorAll('.yzm-character-todo-marker[data-yzm-todo-source-index]').forEach((button) => {
            if (button.dataset.yzmBound === 'true') return;
            button.dataset.yzmBound = 'true';
            button.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openCharacterTodoEditor(root, {
                    tableId: button.dataset.yzmTodoTableId,
                    recordId: button.dataset.yzmTodoRecordId,
                    fieldName: button.dataset.yzmTodoFieldName,
                    sourceIndex: button.dataset.yzmTodoSourceIndex,
                });
            });
        });

        root.querySelectorAll('.yzm-summary-timeline-dot-editable').forEach((button) => {
            if (button.dataset.yzmBound === 'true') return;
            button.dataset.yzmBound = 'true';
            button.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openSummaryParagraphEditor(root, {
                    lineIndex: button.dataset.yzmSummaryLineIndex,
                    segmentIndex: button.dataset.yzmSummarySegmentIndex,
                });
            });
        });

        root.querySelectorAll('.yzm-plot-marker').forEach((button) => {
            if (button.dataset.yzmBound === 'true') return;
            button.dataset.yzmBound = 'true';
            const openEditor = (event) => {
                event.preventDefault();
                event.stopPropagation();
                const index = Number.parseInt(button.dataset.yzmPlotIndex || '', 10);
                openPlotSummaryFieldEditor(root, button.dataset.yzmPlotKind || activePlotSummaryKind, {
                    index: Number.isInteger(index) ? index : -1,
                });
            };
            button.addEventListener('click', openEditor);
            button.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') openEditor(event);
            });
        });

        root.querySelectorAll('.yzm-plot-day-header[data-yzm-plot-day-toggle]').forEach((button) => {
            if (button.dataset.yzmBound === 'true') return;
            button.dataset.yzmBound = 'true';
            button.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                const expanded = button.getAttribute('aria-expanded') === 'true';
                setPlotDayExpanded(button.dataset.yzmPlotKind || activePlotSummaryKind, button.dataset.yzmPlotDay || '', !expanded);
                renderTableWorkspace(root);
                bindPanelInteractions(root);
            });
        });

        root.querySelectorAll('.yzm-character-avatar, .yzm-character-status-avatar, .yzm-item-avatar, .yzm-world-avatar, .yzm-summary-avatar, .yzm-generic-table-avatar').forEach((avatar) => {
            if (avatar.dataset.yzmBound === 'true') return;
            avatar.dataset.yzmBound = 'true';
            const openEditor = (event) => {
                event.preventDefault();
                event.stopPropagation();
                openRecordEditor(root);
            };
            avatar.addEventListener('click', openEditor);
            avatar.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') openEditor(event);
            });
        });

        root.querySelectorAll('.yzm-primary-item').forEach((item) => {
            if (item.dataset.yzmBound === 'true') return;
            item.dataset.yzmBound = 'true';
            let longPressTimer = null;
            let longPressOpened = false;
            const clearLongPress = () => {
                window.clearTimeout(longPressTimer);
                longPressTimer = null;
            };
            const openMenuFromEvent = (event) => {
                const table = getActiveTable();
                if (table?.id === 'plot_summary') return;
                if (!table || !item.dataset.yzmRecordId) return;

                setActiveRecordId(table.id, item.dataset.yzmRecordId);
                refreshPrimaryListSelection(root, table, item.dataset.yzmRecordId);
                renderTableWorkspace(root);
                bindPanelInteractions(root);
                openRecordActionMenu(root, table.id, item.dataset.yzmRecordId, event.clientX, event.clientY);
            };

            item.addEventListener('click', () => {
                if (longPressOpened) {
                    longPressOpened = false;
                    return;
                }
                closeRecordActionMenu(root);
                const table = getActiveTable();
                if (table?.id === 'plot_summary' && item.dataset.yzmPlotKind) {
                    activePlotSummaryKind = item.dataset.yzmPlotKind === 'branch' ? 'branch' : 'main';
                    renderPrimaryList(root);
                    renderTableWorkspace(root);
                    bindPanelInteractions(root);
                    return;
                }
                if (!table || !item.dataset.yzmRecordId) return;
                setActiveRecordId(table.id, item.dataset.yzmRecordId);
                refreshPrimaryListSelection(root, table, item.dataset.yzmRecordId);
                renderTableWorkspace(root);
                bindPanelInteractions(root);
            });
            item.addEventListener('contextmenu', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openMenuFromEvent(event);
            });
            item.addEventListener('pointerdown', (event) => {
                if (!isMobileLayout() || event.button !== 0) return;
                clearLongPress();
                longPressOpened = false;
                longPressTimer = window.setTimeout(() => {
                    longPressOpened = true;
                    openMenuFromEvent(event);
                }, 600);
            });
            item.addEventListener('pointerup', clearLongPress);
            item.addEventListener('pointercancel', clearLongPress);
            item.addEventListener('pointerleave', clearLongPress);
        });

        const primaryList = root.querySelector('.yzm-primary-list');
        if (primaryList && primaryList.dataset.yzmProgressiveBound !== 'true') {
            primaryList.dataset.yzmProgressiveBound = 'true';
            primaryList.addEventListener('click', (event) => {
                const button = event.target?.closest?.('[data-yzm-primary-load-more]');
                if (!button) return;
                event.preventDefault();
                loadMorePrimaryRecords(root);
            });
            primaryList.addEventListener('scroll', () => {
                if (primaryList.dataset.yzmLoadScheduled === 'true') return;
                const remaining = primaryList.scrollHeight - primaryList.scrollTop - primaryList.clientHeight;
                if (remaining > 160) return;
                primaryList.dataset.yzmLoadScheduled = 'true';
                window.requestAnimationFrame(() => {
                    primaryList.dataset.yzmLoadScheduled = 'false';
                    loadMorePrimaryRecords(root);
                });
            }, { passive: true });
        }

        const tableSearchInput = root.querySelector('.yzm-table-search .yzm-search-input');
        if (tableSearchInput && tableSearchInput.dataset.yzmBound !== 'true') {
            tableSearchInput.dataset.yzmBound = 'true';
            tableSearchInput.addEventListener('input', () => {
                const query = tableSearchInput.value.trim().toLowerCase();
                root.querySelectorAll('.yzm-nav-table').forEach((item) => {
                    const name = item.querySelector('[data-yzm-table-name]')?.textContent?.toLowerCase() || '';
                    item.hidden = !!query && !name.includes(query);
                });
            });
        }

        const primarySearchInput = root.querySelector('.yzm-primary-search .yzm-search-input');
        if (primarySearchInput && primarySearchInput.dataset.yzmBound !== 'true') {
            primarySearchInput.dataset.yzmBound = 'true';
            primarySearchInput.addEventListener('input', () => {
                const table = getActiveTable();
                if (table && isSummaryLikeTable(table.id)) {
                    clearSummarySearchHighlights(root);
                    resetSummarySearchJumpState(root, primarySearchInput.value);
                    renderPrimaryList(root);
                    bindPanelInteractions(root);
                    return;
                }
                if (isProgressivePrimaryTable(table)) {
                    const tableId = table.id;
                    const query = primarySearchInput.value;
                    window.clearTimeout(primarySearchTimer);
                    primarySearchTimer = window.setTimeout(() => {
                        if (getActiveTable()?.id !== tableId || primarySearchInput.value !== query) return;
                        renderPrimaryList(root, { resetProgressive: true });
                        bindPanelInteractions(root);
                    }, 90);
                    return;
                }
                applyPrimaryListSearch(root);
            });
            primarySearchInput.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter' || event.isComposing) return;
                const table = getActiveTable();
                if (!table || !isSummaryLikeTable(table.id)) return;
                event.preventDefault();
                jumpToSummaryKeyword(root);
            });
        }
    }

    function ensureRoot() {
        let root = document.getElementById(ROOT_ID);
        if (root) {
            bindHostCompatibilityObserver(root);
            bindHostToastContainerObserver(root);
            root.dataset.yzmTheme = root.querySelector('.yzm-shell')?.dataset?.yzmTheme || getSavedTheme();
            ensureStoryDirectorProgressIndicator(root);
            return root;
        }

        root = document.createElement('div');
        root.id = ROOT_ID;
        root.className = 'yzm-root';
        root.dataset.yzmTheme = getSavedTheme();
        bindHostCompatibilityObserver(root);

        const shell = document.createElement('section');
        shell.className = 'yzm-shell';
        shell.hidden = true;
        shell.dataset.yzmTheme = getSavedTheme();
        shell.setAttribute('aria-label', DISPLAY_NAME);
        applyLayoutWidths(shell);

        const bar = document.createElement('div');
        bar.className = 'yzm-shell-bar';

        const brand = document.createElement('div');
        brand.className = 'yzm-shell-brand';

        const logo = document.createElement('img');
        logo.className = 'yzm-shell-logo';
        logo.src = new URL('ui/yuzuki_log.png', YuzukiMemory.baseUrl || './').href;
        logo.alt = '';
        logo.setAttribute('aria-hidden', 'true');

        brand.appendChild(logo);

        const actions = document.createElement('div');
        actions.className = 'yzm-shell-actions';

        const topActions = createTopActions(shell);

        const close = createButton('', 'yzm-shell-close');
        close.setAttribute('aria-label', '关闭 yuzuki-Memory');
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

        const body = createPanelBody();

        const moveHandle = createButton('', 'yzm-shell-move-handle');
        moveHandle.title = '拖动窗口位置';
        moveHandle.setAttribute('aria-label', '拖动窗口位置；聚焦后可用方向键移动');
        moveHandle.innerHTML = '<span class="yzm-shell-move-glyph" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

        const resizeHandle = createButton('', 'yzm-shell-resize-handle');
        resizeHandle.title = '调整窗口大小';
        resizeHandle.setAttribute('aria-label', '调整窗口大小；聚焦后可用方向键调整');
        resizeHandle.innerHTML = '<span class="yzm-shell-resize-glyph" aria-hidden="true"><i></i><i></i><i></i></span>';

        actions.append(topActions, close);
        bar.append(brand, actions);
        shell.append(bar, body, moveHandle, resizeHandle);
        root.append(shell);
        ensureStoryDirectorProgressIndicator(root);
        document.body.appendChild(root);
        bindHostToastContainerObserver(root);

        bindDesktopShellGeometry(shell, moveHandle, resizeHandle);
        applySavedDesktopShellGeometry(shell);
        window.addEventListener('resize', () => {
            updateLayoutModeClasses(shell);
            applySavedDesktopShellGeometry(shell);
        }, { passive: true });

        close.addEventListener('click', () => {
            closeTagFilterHelpDialog(root);
            blurPluginFocus(shell);
            setMemoryShellOpen(root, shell, false);
            updateFloatingIconVisibility();
        });

        bindShellOpenInteractionGuard(root);
        bindPanelInteractions(root);
        return root;
    }

    function reloadStateForCurrentSession(nextSessionId, previousSessionId) {
        const root = ensureRoot();
        closeStoryDirectorCard();
        const loadRevision = ++sessionLoadRevision;
        sessionStateReady = false;
        if (memoryState && previousSessionId) {
            getStorage()?.saveState?.(memoryState, createDefaultState(), previousSessionId, { allowDuringSwitch: true });
        }

        memoryState = prepareLoadedState(createDefaultState());
        activeHistorianPromptDraft = null;
        activeCharacterStatusPromptDraft = null;
        activeStoryDirectorPromptDraft = null;
        refreshActiveWorkspace(root);

        window.setTimeout(() => {
            if (loadRevision !== sessionLoadRevision) return;
            const currentSessionId = getStorage()?.getCurrentSessionId?.() || null;
            if (nextSessionId && currentSessionId && nextSessionId !== currentSessionId) return;
            loadedSessionId = currentSessionId || nextSessionId || null;
            memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
            applyResolvedPromptSchemeToState({ save: false });
            refreshActiveWorkspace(root);
            getStorage()?.endSessionSwitch?.();
            sessionStateReady = Boolean(loadedSessionId);
            if (sessionStateReady) {
                window.dispatchEvent(new CustomEvent('yzm-memory-session-ready', {
                    detail: { sessionId: loadedSessionId },
                }));
                scheduleCharacterVectorSync();
                scheduleItemTrackingVectorSync();
                scheduleWorldSettingVectorSync();
                void syncExistingSummaryVectorBook();
            }
        }, 220);

        window.setTimeout(() => {
            if (loadRevision !== sessionLoadRevision) return;
            getStorage()?.endSessionSwitch?.();
        }, 1200);
    }

    function reloadStateFromStorage(event = null) {
        const root = ensureRoot();
        if (getStorage()?.isSessionSwitching?.()) return;
        if (taskRunnerBusy && event?.detail?.source === 'task-runner') {
            refreshActiveWorkspace(root);
            scheduleAllManagedVectorSyncs();
            void syncExistingSummaryVectorBook();
            return;
        }
        loadedSessionId = getStorage()?.getCurrentSessionId?.() || loadedSessionId;
        memoryState = prepareLoadedState(getStorage()?.loadState?.(createDefaultState(), loadedSessionId));
        // Saving a numeric preference must preserve the focused input and mobile keyboard.
        if (event?.detail?.source === 'story-director-interval') return;
        if (event?.detail?.source === 'story-director-toggle') {
            const intervalControl = root.querySelector('[data-yzm-story-director-interval-control]');
            if (intervalControl) intervalControl.hidden = memoryState?.storyDirector?.enabled !== true;
            return;
        }
        activeHistorianPromptDraft = null;
        activeCharacterStatusPromptDraft = null;
        activeStoryDirectorPromptDraft = null;
        sessionStateReady = Boolean(loadedSessionId);
        applyResolvedPromptSchemeToState({ save: false });
        refreshActiveWorkspace(root);
        scheduleAllManagedVectorSyncs();
        void syncExistingSummaryVectorBook();
    }

    function bindMemoryStateUpdateListener() {
        const previousHandler = window.yzmMemoryStateUpdateHandler;
        if (typeof previousHandler === 'function') {
            window.removeEventListener('yzm-memory-state-updated', previousHandler);
        }
        window.yzmMemoryStateUpdateHandler = reloadStateFromStorage;
        window.yzmMemoryStateUpdateBound = true;
        window.addEventListener('yzm-memory-state-updated', reloadStateFromStorage);
    }

    function bindCharacterGrowthCompletionListener() {
        const previousHandler = window.yzmCharacterGrowthCompletionHandler;
        if (typeof previousHandler === 'function') {
            window.removeEventListener('yzm-character-growth-tasks-completed', previousHandler);
        }
        window.yzmCharacterGrowthCompletionHandler = (event) => {
            const completions = Array.isArray(event?.detail?.completions) ? event.detail.completions : [];
            completions.forEach((completion) => {
                showTaskToast(
                    `${completion.characterName || '角色'}已完成“${completion.title || '成长任务'}”：${completion.attribute} +${completion.increase}，任务已清理。`,
                    'success',
                );
            });
        };
        window.addEventListener('yzm-character-growth-tasks-completed', window.yzmCharacterGrowthCompletionHandler);
    }

    function bindStoryDirectorErrorListener() {
        const previousHandler = window.yzmStoryDirectorErrorHandler;
        if (typeof previousHandler === 'function') {
            window.removeEventListener('yzm-story-director-error', previousHandler);
        }
        window.yzmStoryDirectorErrorHandler = (event) => {
            const errorText = String(event?.detail?.details || event?.detail?.error || '').trim();
            openStoryDirectorErrorDialog(ensureRoot(), errorText || '未知错误');
        };
        window.addEventListener('yzm-story-director-error', window.yzmStoryDirectorErrorHandler);
    }

    function bindStoryDirectorProgressListener() {
        const previousHandler = window.yzmStoryDirectorProgressHandler;
        if (typeof previousHandler === 'function') {
            window.removeEventListener(STORY_DIRECTOR_RUN_STATE_EVENT, previousHandler);
        }
        window.yzmStoryDirectorProgressViewportController?.abort?.();
        const viewportController = new AbortController();
        window.yzmStoryDirectorProgressViewportController = viewportController;
        const reposition = () => positionStoryDirectorProgressIndicator();
        window.addEventListener('resize', reposition, { passive: true, signal: viewportController.signal });
        window.visualViewport?.addEventListener?.('resize', reposition, { passive: true, signal: viewportController.signal });
        window.visualViewport?.addEventListener?.('scroll', reposition, { passive: true, signal: viewportController.signal });
        window.yzmStoryDirectorProgressHandler = (event) => {
            const running = event?.detail?.running === true;
            updateStoryDirectorProgressIndicator(running);
            updateStoryDirectorActionButtons(running);
        };
        window.addEventListener(STORY_DIRECTOR_RUN_STATE_EVENT, window.yzmStoryDirectorProgressHandler);
        updateStoryDirectorProgressIndicator();
        updateStoryDirectorActionButtons();
    }

    function bindChatContextRefresh() {
        if (!vectorLibraryRefreshBound) {
            vectorLibraryRefreshBound = true;
            window.addEventListener(VECTOR_LIBRARY_CHANGED_EVENT, () => {
                const root = document.getElementById(ROOT_ID);
                if (root && activeWorkspaceView === 'vector') renderVectorWorkspace(root, { selectFirstVisible: true });
            });
        }
        if (chatContextRefreshBound) return;
        const context = getContext();
        const eventSource = context?.eventSource || window.eventSource;
        const eventTypes = context?.eventTypes || context?.event_types || window.event_types;
        if (!eventSource || !eventTypes || typeof eventSource.on !== 'function') return;
        if (!eventTypes.CHAT_CHANGED && !eventTypes.MESSAGE_DELETED) return;

        chatContextRefreshBound = true;
        if (eventTypes.CHAT_CHANGED) {
            eventSource.on(eventTypes.CHAT_CHANGED, () => {
                const root = document.getElementById(ROOT_ID);
                if (!root) return;
                const revision = sessionLoadRevision;
                window.clearTimeout(chatReloadTimer);
                chatReloadTimer = window.setTimeout(() => {
                    // A changed session has its own load. Same-ID reloads still need a refresh.
                    if (revision === sessionLoadRevision) reloadStateFromStorage();
                }, 420);
            });
        }
        if (eventTypes.MESSAGE_DELETED) {
            eventSource.on(eventTypes.MESSAGE_DELETED, () => {
                window.setTimeout(() => {
                    const root = document.getElementById(ROOT_ID);
                    if (!root) return;
                    if (activeWorkspaceView === 'trace') renderTraceWorkspace(root);
                    if (activeWorkspaceView === 'summaryTool') renderSummaryToolWorkspace(root);
                }, 0);
            });
        }
    }

    function toggleShell(forceOpen = false) {
        const root = ensureRoot();
        const shell = root.querySelector('.yzm-shell');
        if (!shell) return;
        const opening = forceOpen || !isMemoryShellElementOpen(shell);
        if (!opening) {
            closeTagFilterHelpDialog(root);
            blurPluginFocus(shell);
        }
        setMemoryShellOpen(root, shell, opening);
        updateFloatingIconVisibility();
        if (isMemoryShellElementOpen(shell)) {
            if (workspaceRefreshPending) refreshActiveWorkspace(root);
            applySavedDesktopShellGeometry(shell);
            maybeShowUpdateNotice(root);
        }
    }

    function mount() {
        ensureRoot();
        applyResolvedPromptSchemeToState({ save: false });
        syncFloatingIcon();
        YuzukiMemory.TaskRunner?.bindAutoSummary?.({
            getState,
            saveState,
            saveTaskState(state, options = {}) {
                if (!state || state !== getState() || !isSessionStateReady()) return false;
                return !!getStorage()?.saveState?.(state, createDefaultState(), loadedSessionId, options);
            },
            isStateReady: isSessionStateReady,
            confirmAutoTask(task) {
                const root = document.getElementById(ROOT_ID);
                if (!root) return Promise.resolve({ action: 'cancel', postpone: 0 });
                return openAutoTaskConfirmDialog(root, task);
            },
            confirmTaskResult(result, task, confirmationOptions = {}) {
                const root = document.getElementById(ROOT_ID);
                if (!root) return Promise.resolve(false);
                const needsClosureConfirmation = result?.requiresMemoryClosureConfirmation === true
                    || confirmationOptions.reason === 'missing-memory-close';
                return openTaskResultConfirmDialog(root, {
                    title: needsClosureConfirmation
                        ? 'AI 返回缺少 </Memory> 闭合标签'
                        : `${task?.title || '自动任务'}结果确认`,
                    description: needsClosureConfirmation
                        ? '检测到 AI 已返回内容，但结尾缺少 </Memory> 闭合标签。请自行检查内容是被截断，还是仅遗漏闭合标签；可直接编辑后“强制写入”，也可点击“重试”重新请求。'
                        : '完成后未启用静默保存，确认后才会写入插件记忆。可先编辑结果再写入。',
                    result,
                    warning: needsClosureConfirmation,
                    confirmLabel: needsClosureConfirmation ? '强制写入' : '确认写入',
                    cancelLabel: needsClosureConfirmation ? '取消写入' : '',
                    retryLabel: needsClosureConfirmation ? '重试' : '',
                });
            },
            onAutoTaskFailure(payload = {}) {
                if (payload.toastOnly) {
                    showTaskToast(payload.message || '标签过滤设置与实际正文不匹配。', 'warning');
                    return true;
                }
                const root = document.getElementById(ROOT_ID);
                if (!root) return false;
                return openTaskResultConfirmDialog(root, {
                    title: `${payload.taskTitle || '自动任务'}失败`,
                    description: '以下为本次请求最终返回的错误信息，此次结果未写入。任务已停止，请自行决定是否点击“重试”。',
                    result: { text: String(payload.message || '未知错误') },
                    readOnly: true,
                    retryLabel: '重试',
                    confirmLabel: '确定',
                }).then((choice) => {
                    if (choice?.action !== 'retry') return choice;
                    const queued = YuzukiMemory.TaskRunner?.retryPendingAutoTask?.(payload.sessionId) === true;
                    showTaskToast(
                        queued
                            ? `${payload.taskTitle || '自动任务'}已重新加入后台队列。`
                            : '当前聊天已切换或尚未就绪，未能重新加入后台队列。',
                        queued ? 'info' : 'warning',
                    );
                    return choice;
                });
            },
            syncSummaryToVectorBook(options = {}) {
                return syncSummaryToVectorBook({ ...options, hideAfterSync: options.vectorize === true });
            },
            syncSummaryToWorldbook() {
                return syncSummaryToWorldbook();
            },
            onUpdate() {
                const root = document.getElementById(ROOT_ID);
                if (root) {
                    refreshAfterTask(root, { persist: false });
                    if (activeWorkspaceView === 'vector') renderVectorWorkspace(root);
                }
                scheduleAllManagedVectorSyncs({ delay: 0 });
                void syncExistingSummaryVectorBook();
            },
        });
        getStorage()?.bindSessionChange?.((nextSessionId, previousSessionId) => {
            reloadStateForCurrentSession(nextSessionId, previousSessionId);
        });
        bindChatContextRefresh();
        bindMemoryStateUpdateListener();
        bindCharacterGrowthCompletionListener();
        bindStoryDirectorErrorListener();
        bindStoryDirectorProgressListener();
        startManagedVectorBookNameSync();
        getVectorStore()?.whenReady?.().then(() => {
            const root = document.getElementById(ROOT_ID);
            if (root && activeWorkspaceView === 'vector') renderVectorWorkspace(root);
            scheduleAllManagedVectorSyncs();
            void syncExistingSummaryVectorBook();
        });

    }

    YuzukiMemory.MemoryWindow = Object.assign(YuzukiMemory.MemoryWindow || {}, {
        bindGlobalModalLayer,
        mount,
        toggle: toggleShell,
        setTheme,
        renderCharacterAvatarHtml,
        syncFloatingIcon: updateFloatingIconVisibility,
        applyHostCompatibilityClasses,
        openStoryDirectorCard,
        closeStoryDirectorCard,
        isStoryDirectorCardOpen,
    });
})();

// ============================================================================
// yuzuki-Memory memory tag parser.
// Parses memory updates and character-task completion tags from assistant
// replies, then applies both through one atomic state save.
// ============================================================================
(function () {
    'use strict';

    const YuzukiMemory = window.YuzukiMemory = window.YuzukiMemory || {};
    const MEMORY_TAG_PATTERN = /<(Memory|GaigaiMemory|memory|tableEdit|gaigaimemory|tableedit)>([\s\S]*?)<\/\1>/gi;
    const COMMENT_PATTERN = /<!--|-->/g;
    const GLOBAL_CUSTOM_TABLES_STORAGE_KEY = 'yzm_memory_global_custom_tables';
    const GLOBAL_DELETED_CUSTOM_TABLE_IDS_STORAGE_KEY = 'yzm_memory_global_deleted_custom_table_ids';
    const DEFAULT_STATE_REVISION = 16;
    const FIXED_SUMMARY_TABLE_ID = 'memory_summary';
    const PLOT_SUMMARY_TABLE_ID = 'plot_summary';
    let bound = false;
    let applying = false;
    let bindRetryTimer = null;
    const processedSignatures = new Set();
    const processedSignatureQueue = [];
    const pendingTimers = {};
    let generation = null;
    let backgroundDepth = 0;

    const DEFAULT_TABLES = [
        { id: 'plot_summary', name: '剧情摘要', icon: 'timeline', columns: ['#主线', '#支线'] },
        { id: 'character_profile', name: '角色档案', icon: 'person', columns: ['角色名', '年龄', '性别', '身份', '性格', '当前位置', '周围角色', '生理', '人际关系', '着装', '#待办事项', '约定'] },
        { id: 'character_status', name: '角色状态', icon: 'status', columns: ['角色名', '住址', '好感度', '疲劳值', '力量', '敏捷', '智力', '魅力', '幸运', '#奇遇'], characterStatusBreaks: [2, 4, 9] },
        { id: 'item_tracking', name: '物品追踪', icon: 'item', columns: ['物品名称', '物品描述', '物品位置', '持有者', '状态', '备注'] },
        { id: 'world_setting', name: '世界设定', icon: 'world', columns: ['设定名', '类型', '详细说明', '影响范围'] },
        { id: 'memory_summary', name: '记忆总结', icon: 'memory_book', columns: ['总结标题', '核心角色', '楼层数', '总结内容', '未解决问题', '备注'] },
    ];
    const DEFAULT_TABLE_IDS = new Set(DEFAULT_TABLES.map((table) => table.id).filter(Boolean));

    function uniqueColumns(columns = []) {
        const seen = new Set();
        return (Array.isArray(columns) ? columns : [])
            .map((column) => String(column || '').trim())
            .filter(Boolean)
            .filter((column) => {
                const key = cleanColumnName(column).toLowerCase();
                if (!key || seen.has(key)) return false;
                seen.add(key);
                return true;
            });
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

    function loadGlobalCustomTables() {
        try {
            const raw = YuzukiMemory.GlobalSettings?.get?.(GLOBAL_CUSTOM_TABLES_STORAGE_KEY, [])
                ?? JSON.parse(localStorage.getItem(GLOBAL_CUSTOM_TABLES_STORAGE_KEY) || '[]');
            const deletedIds = loadDeletedCustomTableIds();
            const seen = new Set();
            return (Array.isArray(raw) ? raw : [])
                .map((table, index) => {
                    const id = String(table?.id || '').trim();
                    if (!id || DEFAULT_TABLE_IDS.has(id) || deletedIds.has(id)) return null;
                    const columns = uniqueColumns(table.columns);
                    return {
                        id,
                        name: String(table.name || `自定义表${index + 1}`).trim() || `自定义表${index + 1}`,
                        icon: String(table.icon || 'note'),
                        columns: columns.length ? columns : ['名称', '内容'],
                        hidden: true,
                    };
                })
                .filter((table) => {
                    if (!table || seen.has(table.id)) return false;
                    seen.add(table.id);
                    return true;
                });
        } catch (error) {
            console.warn('[yuzuki-Memory] Failed to load global custom tables.', error);
            return [];
        }
    }

    function createDefaultState() {
        const customTables = loadGlobalCustomTables();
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
                    { id: 'summary_main_default', values: { 总结标题: '主线总结', 核心角色: '', 楼层数: '', 总结内容: '', 未解决问题: '', 备注: '' } },
                    { id: 'summary_branch_default', values: { 总结标题: '支线总结', 核心角色: '', 楼层数: '', 总结内容: '', 未解决问题: '', 备注: '' } },
                ],
            },
            promptPresetId: '',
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

    function getContext() {
        try {
            return typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function'
                ? SillyTavern.getContext()
                : null;
        } catch (_error) {
            return null;
        }
    }

    function cleanColumnName(column) {
        return String(column || '').trim().replace(/^[#*]+/, '').trim();
    }

    function getColumnModifiers(column) {
        const match = String(column || '').trim().match(/^[#*]+/);
        return match ? match[0] : '';
    }

    function isAppendColumn(column) {
        return getColumnModifiers(column).includes('#');
    }

    function isFillOnceColumn(column) {
        return getColumnModifiers(column).includes('*');
    }

    function normalizeName(value) {
        return String(value || '')
            .normalize('NFKC')
            .replace(/^[#*]+/, '')
            .replace(/\s+/g, '')
            .trim()
            .toLowerCase();
    }

    function normalizeSummaryLabel(value = '') {
        return normalizeName(value)
            .replace(/線/g, '线')
            .replace(/總/g, '总')
            .replace(/結/g, '结')
            .replace(/劇/g, '剧');
    }

    function getPrimaryColumn(table) {
        return table?.columns?.[0] || '名称';
    }

    function getPrimaryColumnName(table) {
        return cleanColumnName(getPrimaryColumn(table));
    }

    function findTable(state, tableName) {
        const key = normalizeName(tableName);
        const tables = Array.isArray(state?.tables) ? state.tables : [];
        return tables.find((table) => normalizeName(table.name) === key)
            || tables.find((table) => normalizeName(table.id) === key)
            || tables.find((table) => key && normalizeName(table.name).includes(key))
            || null;
    }

    function findColumn(table, fieldName) {
        const key = normalizeName(fieldName);
        return (Array.isArray(table?.columns) ? table.columns : []).find((column) => normalizeName(column) === key) || '';
    }

    function splitSegments(line) {
        const segments = [];
        let current = '';
        let squareBracketDepth = 0;
        for (const character of String(line || '')) {
            if (character === '[' || character === '【') squareBracketDepth += 1;
            if (character === ']' || character === '】') squareBracketDepth = Math.max(0, squareBracketDepth - 1);
            if (character === '|' && squareBracketDepth === 0) {
                if (current.trim()) segments.push(current.trim());
                current = '';
                continue;
            }
            current += character;
        }
        if (current.trim()) segments.push(current.trim());
        return segments;
    }

    function parseFieldSegment(segment) {
        const match = String(segment || '').match(/^([^:：]+)[:：]([\s\S]*)$/);
        if (!match) return null;
        return {
            field: match[1].trim(),
            value: match[2].trim().replace(/[;；]+$/, '').trim(),
        };
    }

    function getPlotKind(value = '') {
        const label = normalizeSummaryLabel(value);
        return /支线/.test(label) ? 'branch' : (/主线/.test(label) ? 'main' : '');
    }

    function isPlotTimeBracket(value = '') {
        const text = String(value || '').trim();
        return /(?:\d{1,4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[:：]\d{2}/.test(text);
    }

    function normalizePlotField(field = '') {
        const key = normalizeName(field);
        if (key === '标题' || key === '名称' || key === '摘要名称') return '摘要名称';
        if (key === '日期' || key === '时间') return '日期';
        if (key === '内容' || key === '摘要内容' || key === '总结内容') return '摘要内容';
        return String(field || '').trim();
    }

    function parsePlotValues(source = '', fallbackTitle = '') {
        const values = {};
        if (fallbackTitle) values['摘要名称'] = fallbackTitle;
        splitSegments(String(source || '').replace(/^[|:：]\s*/, '')).forEach((segment) => {
            const parsed = parseFieldSegment(segment);
            if (!parsed || !parsed.field) return;
            values[normalizePlotField(parsed.field)] = parsed.value;
        });

        const loosePattern = /(摘要名称|标题|名称|日期|时间|摘要内容|总结内容|内容)\s*[:：]\s*([\s\S]*?)(?=(?:[|，,；;]\s*)?(?:摘要名称|标题|名称|日期|时间|摘要内容|总结内容|内容)\s*[:：]|$)/g;
        let match;
        while ((match = loosePattern.exec(String(source || ''))) !== null) {
            const field = normalizePlotField(match[1]);
            const value = String(match[2] || '').replace(/^[|，,；;\s]+|[|，,；;\s]+$/g, '').trim();
            if (value) values[field] = value;
        }
        return values;
    }

    function splitPlotSummaryEntries(source = '') {
        const text = String(source || '').trim();
        if (!text) return [];
        const entries = [];
        const pattern = /\[[^\]]+\]\s*\|\s*内容\s*[:：][\s\S]*?(?=(?:[;；]\s*)?\[[^\]]+\]\s*\|\s*内容\s*[:：]|$)/g;
        let match;
        while ((match = pattern.exec(text)) !== null) {
            const value = String(match[0] || '').replace(/^[;；]\s*/, '').trim();
            if (value) entries.push(value);
        }
        if (entries.length) return entries;
        return text.split(/[;；](?=\s*\[[^\]]+\]\s*\|)/).map((entry) => entry.trim()).filter(Boolean);
    }

    function expandPlotRows(kind, source = '', fallbackTitle = '') {
        const normalizedKind = kind === 'branch' ? 'branch' : 'main';
        const entries = splitPlotSummaryEntries(source);
        if (!entries.length) return [createPlotRow(normalizedKind, source, fallbackTitle)];
        const rows = [];
        let batchDate = entries.map((entry) => {
            const match = entry.match(/^\[([^\]]+)\]\s*\|\s*(?:内容|摘要内容|总结内容)\s*[:：]\s*([\s\S]*)$/);
            return match ? getPlotDateFromTimeText(match[1].trim()) : '';
        }).find(Boolean) || '';
        entries.forEach((entry) => {
            const bracketMatch = entry.match(/^\[([^\]]+)\]\s*\|\s*(?:内容|摘要内容|总结内容)\s*[:：]\s*([\s\S]*)$/);
            if (!bracketMatch) {
                rows.push(createPlotRow(normalizedKind, entry, fallbackTitle));
                return;
            }
            const rawTime = bracketMatch[1].trim();
            const content = bracketMatch[2].trim();
            const explicitDate = getPlotDateFromTimeText(rawTime);
            if (explicitDate) batchDate = explicitDate;
            const resolvedTime = explicitDate || !batchDate ? rawTime : `${batchDate},${rawTime}`;
            rows.push(createPlotRow(normalizedKind, `日期:${resolvedTime}|内容:${content}`, fallbackTitle));
        });
        return rows;
    }

    function createPlotRow(kind, source = '', fallbackTitle = '') {
        const normalizedKind = kind === 'branch' ? 'branch' : 'main';
        const values = parsePlotValues(source, fallbackTitle);
        if (!values['摘要内容'] && String(source || '').trim() && !Object.keys(values).length) {
            values['摘要内容'] = String(source || '').trim();
        }
        return {
            table: '剧情摘要',
            primaryValue: normalizedKind === 'branch' ? '支线摘要' : '主线摘要',
            values,
        };
    }

    function isExplicitNonNarrativePlotText(value = '') {
        const source = String(value || '').trim();
        if (!source) return false;
        if (/^>\s*/.test(source) || /^<blockquote(?:\s|>)/i.test(source)) return true;

        const unwrapped = source.replace(/^(?:\*\*|__)\s*/, '').trim();
        return /^(?:[【\[(（]\s*OOC(?:助手解答|说明|回复|答复)?\s*[】\])）]|OOC(?:助手解答|说明|回复|答复)?\s*[:：])/i.test(unwrapped)
            || /^(?:[【\[(（]\s*(?:原文)?引用(?:块|内容)?\s*[】\])）]|(?:原文)?引用(?:块|内容)?\s*[:：])/i.test(unwrapped)
            || /^(?:[【\[(（]\s*(?:quoted?|citation)\s*[】\])）]|(?:quoted?|citation)\s*[:：])/i.test(unwrapped);
    }

    function isExcludedPlotSummaryRow(row) {
        const values = row?.values || {};
        return isExplicitNonNarrativePlotText(values['摘要名称'] || values['标题'])
            || isExplicitNonNarrativePlotText(values['摘要内容'] || values['内容'] || values['总结内容']);
    }

    function splitPlotTimeAndContent(text = '') {
        const source = String(text || '').trim();
        if (!source) return { time: '', content: '' };
        const pattern = /^(.+?(?:\d{1,2}[:：]\d{2})(?:\s*[-~－—至到]\s*\d{1,2}[:：]\d{2})?)\s*[，,、:：\s]\s*([\s\S]+)$/;
        const match = source.match(pattern);
        if (!match) return { time: '', content: source };
        const time = match[1].replace(/：/g, ':').trim();
        const content = match[2].trim();
        return { time, content };
    }

    function parseMemoryText(text) {
        const cleanText = String(text || '').replace(COMMENT_PATTERN, '\n');
        const rows = [];
        let currentTable = '';
        let currentPlotKind = '';
        const knownTableNames = [
            '剧情摘要',
            '主线摘要',
            '支线摘要',
            '角色档案',
            '角色状态',
            '物品追踪',
            '世界设定',
            '记忆总结',
        ];
        const parseInlineTableLine = (line) => {
            const parts = splitSegments(line);
            if (parts.length < 2) return false;
            const tableToken = parts[0].replace(/^#+/, '').trim();
            const matchedTable = knownTableNames.find((name) => normalizeSummaryLabel(name) === normalizeSummaryLabel(tableToken));
            if (!matchedTable) return false;
            const keyPartIndex = parts.findIndex((part, index) => index > 0 && /^\[[^\]]+\]$/.test(part.trim()));
            if (keyPartIndex < 0) return false;
            const primaryValue = parts[keyPartIndex].trim().replace(/^\[|\]$/g, '').trim();
            const body = parts.slice(keyPartIndex + 1).join('|').trim().replace(/^内容\s*[:：]\s*/, '');
            const plotKind = getPlotKind(matchedTable) || getPlotKind(primaryValue);
            if (plotKind || normalizeSummaryLabel(matchedTable) === normalizeSummaryLabel('剧情摘要')) {
                rows.push(...expandPlotRows(plotKind || 'main', body, primaryValue));
                return true;
            }
            const values = {};
            splitSegments(body).forEach((segment) => {
                const parsed = parseFieldSegment(segment);
                if (!parsed || !parsed.field) return;
                const fieldName = parsed.field.replace(/^[#*]+/, '').trim();
                values[fieldName] = parsed.value;
            });
            rows.push({
                table: matchedTable,
                primaryValue,
                values,
            });
            return true;
        };
        // Some gateways insert blank lines between response chunks, even inside field names.
        const logicalLines = [];
        for (const chunk of cleanText.split(/\r?\n(?:[ \t]*\r?\n)+/)) {
            const lines = chunk.split(/\r?\n/);
            const previous = logicalLines[logicalLines.length - 1]?.trim() || '';
            const first = lines[0].trim();
            const brokenHeading = previous.startsWith('#') && knownTableNames.some((name) =>
                (previous + first).replace(/^#+\s*/, '') === name);
            const continuation = previous.startsWith('[') && !/^[#\[<>]/.test(first)
                && !knownTableNames.includes(first.split('|', 1)[0].trim())
                && !isExplicitNonNarrativePlotText(first);
            if (first && (brokenHeading || continuation)) {
                logicalLines[logicalLines.length - 1] = previous + lines.shift().trim();
            }
            logicalLines.push(...lines);
        }
        logicalLines.forEach((rawLine) => {
            const line = rawLine.trim();
            if (!line) return;
            if (parseInlineTableLine(line)) return;
            if (line.startsWith('#')) {
                const plotHeaderMatch = line.match(/^#+\s*((?:主[线線]|支[线線])摘要)([\s\S]*)$/);
                if (plotHeaderMatch) {
                    currentTable = '剧情摘要';
                    currentPlotKind = getPlotKind(plotHeaderMatch[1]);
                    const rest = String(plotHeaderMatch[2] || '').trim();
                    if (rest) rows.push(...expandPlotRows(currentPlotKind, rest));
                    return;
                }
                currentTable = line.replace(/^#+/, '').trim();
                currentPlotKind = getPlotKind(currentTable);
                return;
            }
            if (normalizeSummaryLabel(currentTable) === normalizeSummaryLabel('剧情摘要')) {
                const keyMatch = line.match(/^\[([^\]]+)\]\s*(?:\||$)([\s\S]*)$/);
                const bracketValue = keyMatch ? keyMatch[1].trim() : '';
                const bracketIsPlotTime = isPlotTimeBracket(bracketValue);
                const linePlotKind = !bracketIsPlotTime ? getPlotKind(bracketValue) : '';
                // Unclassified plot summaries belong to the main storyline.
                const targetKind = linePlotKind || currentPlotKind || 'main';
                if (targetKind) {
                    const source = keyMatch && !bracketIsPlotTime ? keyMatch[2] : line;
                    const fallbackTitle = keyMatch && !linePlotKind && !bracketIsPlotTime ? bracketValue : '';
                    rows.push(...expandPlotRows(targetKind, source, fallbackTitle));
                    return;
                }
            }
            const keyMatch = line.match(/^\[([^\]]+)\]\s*(?:\||$)([\s\S]*)$/);
            if (!keyMatch || !currentTable) return;
            const primaryValue = keyMatch[1].trim();
            const values = {};
            splitSegments(keyMatch[2]).forEach((segment) => {
                const parsed = parseFieldSegment(segment);
                if (!parsed || !parsed.field) return;
                const fieldName = parsed.field.replace(/^[#*]+/, '').trim();
                values[fieldName] = parsed.value;
            });
            rows.push({
                table: currentTable,
                primaryValue,
                values,
            });
        });
        return rows.filter((row) => !isExcludedPlotSummaryRow(row));
    }

    function extractMemoryRows(text) {
        const rows = [];
        let match;
        MEMORY_TAG_PATTERN.lastIndex = 0;
        while ((match = MEMORY_TAG_PATTERN.exec(String(text || ''))) !== null) {
            rows.push(...parseMemoryText(match[2]));
        }
        return rows;
    }

    function createRecord(table, values = {}) {
        return {
            id: `record_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            hidden: false,
            values: Object.fromEntries((table?.columns || []).map((column) => [cleanColumnName(column), String(values[cleanColumnName(column)] ?? '')])),
        };
    }

    function appendCellValue(current, next) {
        const currentText = String(current || '').trim();
        const nextText = String(next || '').trim();
        if (!nextText) return currentText;
        if (!currentText) return nextText;
        return `${currentText}；${nextText}`;
    }

    function appendMultilineValue(current, next) {
        const currentText = String(current || '').trim();
        const nextText = String(next || '').trim();
        if (!nextText) return currentText;
        if (!currentText) return nextText;
        return `${currentText}\n${nextText}`;
    }

    function trackAliasMerge(stats, table, sourceRecords, record) {
        if (!stats || typeof stats !== 'object') return;
        stats.mergedGroupCount = Math.max(0, Number(stats.mergedGroupCount) || 0) + 1;
        stats.removedRecordCount = Math.max(0, Number(stats.removedRecordCount) || 0) + sourceRecords.length;
        stats.createdRecordCount = Math.max(0, Number(stats.createdRecordCount) || 0) + 1;
        stats.tableIds = Array.isArray(stats.tableIds) ? stats.tableIds : [];
        if (table?.id && !stats.tableIds.includes(table.id)) stats.tableIds.push(table.id);
        stats.createdRecordIds = Array.isArray(stats.createdRecordIds) ? stats.createdRecordIds : [];
        if (record?.id) stats.createdRecordIds.push(record.id);
    }

    function mergeAliasDuplicateRecords(state, table, incomingPrimaryValue, options = {}) {
        const matcher = YuzukiMemory.CharacterNameMatcher;
        if (!state || !table || !matcher?.isAliasAwareTable?.(table) || !matcher?.findMatchingRecords) return null;
        const incomingNames = matcher.parseNames?.(incomingPrimaryValue) || [];
        if (incomingNames.length < 2) return null;

        state.records = state.records && typeof state.records === 'object' ? state.records : {};
        state.records[table.id] = Array.isArray(state.records[table.id]) ? state.records[table.id] : [];
        const records = state.records[table.id];
        const primaryName = getPrimaryColumnName(table);
        const sourceRecords = matcher.findMatchingRecords(records, primaryName, incomingPrimaryValue);
        if (sourceRecords.length < 2) return null;
        const deletedTodoIdentities = table.id === 'character_profile'
            ? (YuzukiMemory.TodoManager?.mergeDeletedTodoIdentities?.(
                ...sourceRecords.map((sourceRecord) => sourceRecord?.deletedTodoIdentities)
            ) || [])
            : [];

        const sourceSet = new Set(sourceRecords);
        const sourceIndexes = records
            .map((record, index) => sourceSet.has(record) ? index : -1)
            .filter((index) => index >= 0);
        const insertIndex = Math.min(...sourceIndexes);
        const mergedValues = Object.fromEntries((table.columns || []).map((column) => [cleanColumnName(column), '']));
        sourceRecords.forEach((sourceRecord) => {
            (table.columns || []).forEach((column) => {
                const name = cleanColumnName(column);
                if (!name || name === primaryName) return;
                const nextValue = String(sourceRecord?.values?.[name] ?? sourceRecord?.values?.[column] ?? '').trim();
                if (!nextValue) return;
                const currentValue = String(mergedValues[name] || '').trim();
                if (!currentValue) {
                    mergedValues[name] = nextValue;
                } else if (isAppendColumn(column) && currentValue !== nextValue) {
                    mergedValues[name] = appendCellValue(currentValue, nextValue);
                }
            });
        });
        mergedValues[primaryName] = matcher.formatNames?.(incomingPrimaryValue) || String(incomingPrimaryValue || '').trim();

        const record = createRecord(table, mergedValues);
        if (table.id === 'character_profile' && sourceRecords.some(source => source.skipPersonality)) {
            record.skipPersonality = true;
            record.values.性格 = '';
        }
        if (deletedTodoIdentities.length) {
            YuzukiMemory.TodoManager?.setDeletedTodoIdentities?.(record, deletedTodoIdentities);
        }
        const sourceIds = new Set(sourceRecords.map((sourceRecord) => String(sourceRecord?.id || '')).filter(Boolean));
        for (let index = records.length - 1; index >= 0; index -= 1) {
            if (sourceSet.has(records[index])) records.splice(index, 1);
        }
        records.splice(Math.min(insertIndex, records.length), 0, record);

        state.activeRecordIds = state.activeRecordIds && typeof state.activeRecordIds === 'object'
            ? state.activeRecordIds
            : {};
        if (sourceIds.has(String(state.activeRecordIds[table.id] || ''))) {
            state.activeRecordIds[table.id] = record.id;
        }
        trackAliasMerge(options.mergeStats, table, sourceRecords, record);
        return { record, sourceRecords, removedCount: sourceRecords.length };
    }

    function getPlotDateFromTimeText(timeText = '') {
        const normalized = String(timeText || '').trim();
        if (!normalized) return '';
        const sharedDate = YuzukiMemory.PlotSummary?.getDateToken?.(normalized);
        if (sharedDate) return sharedDate;
        const match = normalized.match(/(?:\d{1,4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/);
        return match ? match[0].replace(/\s+/g, '') : '';
    }

    function getPlotClockSortValue(timeText = '') {
        const match = String(timeText || '').match(/(\d{1,2})[:：](\d{2})/);
        if (!match) return 999999;
        return Number(match[1]) * 60 + Number(match[2]);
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

    function normalizePlotStoredLines(lines = []) {
        if (typeof YuzukiMemory.PlotSummary?.normalizeStoredLines === 'function') {
            return YuzukiMemory.PlotSummary.normalizeStoredLines(lines);
        }
        let lastDate = '';
        const items = lines
            .map((line, index) => {
                const parsed = splitPlotTimeAndContent(line);
                const text = parsed.time ? `${parsed.time}\t${parsed.content}` : String(line || '').trim();
                const tabIndex = text.indexOf('\t');
                const fixed = movePlotDatePrefixFromContent(
                    (tabIndex > -1 ? text.slice(0, tabIndex) : '').replace(/：/g, ':').trim(),
                    (tabIndex > -1 ? text.slice(tabIndex + 1) : text).trim()
                );
                const content = stripPlotDisplayStatus(fixed.content);
                if (!fixed.time || !content) return null;
                const date = getPlotDateFromTimeText(fixed.time) || lastDate;
                if (date) lastDate = date;
                const fullTime = getPlotDateFromTimeText(fixed.time) ? fixed.time : (date ? `${date},${fixed.time}` : fixed.time);
                return {
                    raw: `${fullTime}\t${content}`,
                    date: getPlotDateFromTimeText(fullTime) || '',
                    sort: getPlotClockSortValue(fullTime),
                    content,
                    index,
                };
            })
            .filter(Boolean);
        const seen = new Set();
        return items
            .filter((item) => {
                const key = `${item.date}|${item.sort}|${item.content}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            })
            .sort((a, b) => String(a.date).localeCompare(String(b.date), 'zh-Hans-CN', { numeric: true }) || a.sort - b.sort || a.index - b.index)
            .map((item) => item.raw)
            .join('\n');
    }

    function createPlotLineId() {
        return `plot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function normalizeRangeMeta(range) {
        const start = Math.max(0, Math.round(Number(range?.start) || 0));
        const end = Math.max(start, Math.round(Number(range?.end) || 0));
        return end > start ? { start, end } : null;
    }

    function isSameFloorScope(left, right) {
        if (!left || !right) return true;
        if (typeof YuzukiMemory.Storage?.isSameFloorScope === 'function') {
            return YuzukiMemory.Storage.isSameFloorScope(left, right);
        }
        const leftId = String(left?.id || left || '').trim();
        const rightId = String(right?.id || right || '').trim();
        return !!leftId && leftId === rightId;
    }

    function removeRealtimePlotItemsForRange(state, range, floorScope = null) {
        const targetRange = normalizeRangeMeta(range);
        const table = state?.tables?.find((entry) => entry.id === PLOT_SUMMARY_TABLE_ID);
        const record = state?.records?.[PLOT_SUMMARY_TABLE_ID]?.[0];
        if (!targetRange || !table || table.hidden || !record) return 0;

        const targetScope = YuzukiMemory.Storage?.normalizeFloorScope?.(
            floorScope,
            YuzukiMemory.Storage?.getCurrentFloorScope?.()
        ) || floorScope || null;
        let removed = 0;

        [
            { kind: 'main', field: '主线' },
            { kind: 'branch', field: '支线' },
        ].forEach(({ kind, field }) => {
            const lines = String(record.values?.[field] || '').split(/\n+/).map((line) => line.trim()).filter(Boolean);
            const metadata = Array.isArray(record.plotItemMeta?.[kind]) ? record.plotItemMeta[kind] : [];
            const hiddenStates = Array.isArray(record.hiddenPlotItems?.[kind]) ? record.hiddenPlotItems[kind] : [];
            const keptLines = [];
            const keptMetadata = [];
            const keptHiddenStates = [];

            lines.forEach((line, index) => {
                const meta = metadata[index];
                const sourceRange = normalizeRangeMeta(meta?.sourceRange);
                const shouldRemove = meta?.source === 'realtime'
                    && sourceRange?.start === targetRange.start
                    && sourceRange?.end === targetRange.end
                    && isSameFloorScope(meta?.floorScope, targetScope);
                if (shouldRemove) {
                    removed += 1;
                    return;
                }
                keptLines.push(line);
                keptMetadata.push(meta || null);
                keptHiddenStates.push(!!hiddenStates[index]);
            });

            if (keptLines.length === lines.length) return;
            record.values = record.values && typeof record.values === 'object' ? record.values : {};
            record.plotItemMeta = record.plotItemMeta && typeof record.plotItemMeta === 'object' ? record.plotItemMeta : {};
            record.hiddenPlotItems = record.hiddenPlotItems && typeof record.hiddenPlotItems === 'object' ? record.hiddenPlotItems : {};
            record.values[field] = keptLines.join('\n');
            record.plotItemMeta[kind] = keptMetadata;
            record.hiddenPlotItems[kind] = keptHiddenStates;
        });

        return removed;
    }

    function normalizePlotLineText(line = '') {
        return normalizePlotStoredLines([line]).split(/\n+/).map((entry) => entry.trim()).filter(Boolean)[0] || String(line || '').trim();
    }

    function syncPlotItemMetadata(record, kind, previousLines, nextLines, options = {}, lineKeys = new Map()) {
        if (!record) return;
        const key = kind === 'branch' ? 'branch' : 'main';
        record.plotItemMeta = record.plotItemMeta && typeof record.plotItemMeta === 'object' ? record.plotItemMeta : {};
        record.hiddenPlotItems = record.hiddenPlotItems && typeof record.hiddenPlotItems === 'object' ? record.hiddenPlotItems : {};

        const previousMeta = Array.isArray(record.plotItemMeta[key]) ? record.plotItemMeta[key] : [];
        const previousHidden = Array.isArray(record.hiddenPlotItems[key]) ? record.hiddenPlotItems[key].map(Boolean) : [];
        const metaByLine = new Map();
        const hiddenByLine = new Map();
        const getLineKey = (line) => {
            if (!lineKeys.has(line)) lineKeys.set(line, normalizePlotLineText(line));
            return lineKeys.get(line);
        };
        previousLines.forEach((line, index) => {
            const normalized = getLineKey(line);
            if (!normalized) return;
            if (!metaByLine.has(normalized)) metaByLine.set(normalized, []);
            metaByLine.get(normalized).push(previousMeta[index] || null);
            if (!hiddenByLine.has(normalized)) hiddenByLine.set(normalized, []);
            hiddenByLine.get(normalized).push(!!previousHidden[index]);
        });

        const sourceRange = normalizeRangeMeta(options.range);
        const floorScope = YuzukiMemory.Storage?.normalizeFloorScope?.(
            options.floorScope,
            YuzukiMemory.Storage?.getCurrentFloorScope?.()
        ) || options.floorScope || null;
        record.plotItemMeta[key] = nextLines.map((line) => {
            const normalized = getLineKey(line);
            const existing = metaByLine.get(normalized)?.shift();
            if (existing) return existing;
            const metadata = {
                id: createPlotLineId(),
                text: normalized,
            };
            if (!sourceRange) return metadata;
            return {
                ...metadata,
                source: options.source || 'realtime',
                sourceRange,
                floorScope,
                createdAt: Date.now(),
            };
        });
        record.hiddenPlotItems[key] = nextLines.map((line) => {
            const normalized = getLineKey(line);
            return hiddenByLine.get(normalized)?.shift() || false;
        });
    }

    function plotRowToText(row) {
        const values = row?.values || {};
        let title = String(values['摘要名称'] || values['标题'] || '').trim();
        if (/^(主线|支线)摘要$/.test(normalizeSummaryLabel(title))) title = '';
        let date = String(values['日期'] || values['时间'] || '').replace(/：/g, ':').trim();
        let content = String(values['摘要内容'] || values['内容'] || values['总结内容'] || '').trim();
        if (!date && content) {
            const parsed = splitPlotTimeAndContent(content);
            date = parsed.time;
            content = parsed.content;
        }
        const fixed = movePlotDatePrefixFromContent(date, content);
        date = fixed.time;
        content = fixed.content;
        const body = [title, content].filter(Boolean).join('：');
        return [date, body].filter(Boolean).join('\t').trim();
    }

    // An explicitly dated, already canonical row has the same meaning in isolation
    // and after any earlier row. Let the ledger verify these histories in one batch.
    function collectIndependentPlotItems(state, entries) {
        const plot = YuzukiMemory.PlotSummary;
        if (!plot?.normalizeStoredItems) return null;
        const groups = { main: [], branch: [] };
        for (const { rows, floor, floorScope } of entries) {
            for (const row of rows) {
                if (findTable(state, row.table)?.id !== PLOT_SUMMARY_TABLE_ID || isExcludedPlotSummaryRow(row)) continue;
                const text = plotRowToText(row);
                if (!text) continue;
                const parsed = plot.normalizeStoredItems([text]);
                if (parsed.length !== 1 || !parsed[0].date || parsed[0].raw !== text) return null;
                const kind = getPlotKind(row.primaryValue) === 'branch' ? 'branch' : 'main';
                groups[kind].push({
                    kind, line: text,
                    meta: {
                        id: createPlotLineId(), text, source: 'realtime',
                        sourceRange: { start: floor, end: floor + 1 },
                        floorScope: YuzukiMemory.Storage?.normalizeFloorScope?.(
                            floorScope, YuzukiMemory.Storage?.getCurrentFloorScope?.()
                        ) || floorScope || null,
                        createdAt: Date.now(),
                    },
                });
            }
        }
        const items = [];
        for (const group of Object.values(groups)) {
            const sorted = plot.normalizeStoredItems(group.map((item) => item.line));
            if (sorted.length !== group.length) return null;
            for (const item of sorted) items.push(group[item.metaIndex]);
        }
        return items;
    }

    function writePlotRows(state, table, kind, texts, options, lineKeys) {
        const field = kind === 'branch' ? '支线' : '主线';
        state.records = state.records && typeof state.records === 'object' ? state.records : {};
        state.records[table.id] = Array.isArray(state.records[table.id]) ? state.records[table.id] : [];
        let record = state.records[table.id][0];
        if (!record) {
            record = createRecord(table, {});
            state.records[table.id].push(record);
        }
        record.values = record.values && typeof record.values === 'object' ? record.values : {};
        const previousLines = String(record.values[field] || '').split(/\n+/).map((line) => line.trim()).filter(Boolean);
        const nextText = normalizePlotStoredLines([...previousLines, ...texts]);
        record.values[field] = nextText;
        const nextLines = nextText.split(/\n+/).map((line) => line.trim()).filter(Boolean);
        syncPlotItemMetadata(record, kind, previousLines, nextLines, options, lineKeys);
        YuzukiMemory.BranchSnapshot?.applyDeletedPlotPolicy?.(record);
    }

    function applyMemoryRow(state, row, options, table) {
        if (!table || table.hidden || table.id === FIXED_SUMMARY_TABLE_ID) return false;

        state.records = state.records && typeof state.records === 'object' ? state.records : {};
        state.records[table.id] = Array.isArray(state.records[table.id]) ? state.records[table.id] : [];
        const records = state.records[table.id];
        const primaryName = getPrimaryColumnName(table);
        const primaryValue = String(row.primaryValue || '').trim();
        if (!primaryValue) return false;
        const rowValues = YuzukiMemory.CharacterStatus?.filterAiUpdateValues?.(table, row.values || {})
            || row.values
            || {};
        let validUpdates = Object.entries(rowValues)
            .map(([field, value]) => {
                const column = findColumn(table, field);
                if (!column) return null;
                const nextValue = String(value || '').trim();
                if (!nextValue) return null;
                return { column, value: nextValue };
            })
            .filter(Boolean);
        if (!validUpdates.length) return false;

        const aliasAware = YuzukiMemory.CharacterNameMatcher?.isAliasAwareTable
            ? YuzukiMemory.CharacterNameMatcher.isAliasAwareTable(table)
            : table.id === 'character_profile';
        const primaryKeyMatcher = aliasAware ? YuzukiMemory.CharacterNameMatcher : null;
        const mergeResult = primaryKeyMatcher && options.mergeAliasDuplicates === true
            ? mergeAliasDuplicateRecords(state, table, primaryValue, { mergeStats: options.mergeStats })
            : null;
        const mergedForOptimize = !!mergeResult;
        let record = mergeResult?.record || (primaryKeyMatcher?.findMatchingRecord
            ? primaryKeyMatcher.findMatchingRecord(records, primaryName, primaryValue)
            : records.find((entry) => String(entry?.values?.[primaryName] || '').trim() === primaryValue));
        if (table.id === 'character_profile' && record?.skipPersonality) {
            validUpdates = validUpdates.filter(({ column }) => cleanColumnName(column) !== '性格');
            if (!validUpdates.length) return mergedForOptimize;
        }
        if (!record) {
            const storedPrimaryValue = primaryKeyMatcher?.formatNames
                ? primaryKeyMatcher.formatNames(primaryValue)
                : primaryValue;
            record = createRecord(table, { [primaryName]: storedPrimaryValue });
            records.push(record);
        }
        record.values = record.values && typeof record.values === 'object' ? record.values : {};
        if (table.id === 'character_profile') {
            YuzukiMemory.TodoManager?.applyDeletedTodoPolicy?.(record);
        }
        if (!primaryKeyMatcher) record.values[primaryName] = primaryValue;

        validUpdates.forEach(({ column, value }) => {
            const columnName = cleanColumnName(column);
            if (primaryKeyMatcher && columnName === primaryName) return;
            const currentValue = String(record.values[columnName] || '').trim();
            if (!mergedForOptimize && isFillOnceColumn(column) && currentValue) return;
            const shouldAppend = isAppendColumn(column);
            if (table.id === 'character_profile' && columnName === '待办事项') {
                const datedTodoValue = YuzukiMemory.TodoManager?.fillMissingTodoDates?.(value, options.storyTime) || value;
                const dedupedTodoValue = YuzukiMemory.TodoManager?.dedupeTodoText?.(datedTodoValue) || datedTodoValue;
                const deletedIdentities = YuzukiMemory.TodoManager?.getDeletedTodoIdentities?.(record) || [];
                const todoValue = YuzukiMemory.TodoManager?.filterDeletedTodoText?.(
                    dedupedTodoValue,
                    deletedIdentities,
                ) ?? dedupedTodoValue;
                record.values[columnName] = mergedForOptimize
                    ? todoValue
                    : shouldAppend
                    ? (YuzukiMemory.TodoManager?.mergeTodoTexts?.(record.values[columnName], todoValue, {
                        deletedIdentities,
                    })
                        || appendCellValue(record.values[columnName], todoValue))
                    : todoValue;
                return;
            }
            record.values[columnName] = mergedForOptimize
                ? value
                : (shouldAppend ? appendCellValue(record.values[columnName], value) : value);
        });
        return true;
    }

    function applyRowsToState(state, rows = [], options = {}) {
        let count = 0;
        const lineKeys = new Map();
        const input = Array.isArray(rows) ? rows : [];
        for (let index = 0; index < input.length; index++) {
            const row = input[index];
            const table = findTable(state, row.table);
            if (table?.id !== PLOT_SUMMARY_TABLE_ID) {
                if (applyMemoryRow(state, row, options, table)) count++;
                continue;
            }
            if (table.hidden || isExcludedPlotSummaryRow(row)) continue;
            const kind = getPlotKind(row.primaryValue) === 'branch' ? 'branch' : 'main';
            const text = plotRowToText(row);
            if (!text) continue;
            const texts = [text];
            const record = state.records?.[table.id]?.[0];
            const plot = YuzukiMemory.PlotSummary;
            // Sorting after each insert affects undated rows and index-based deletion
            // markers. Batch only self-contained dated lines in canonical histories.
            if (plot && index + 1 < input.length && !record?.deletedPlotItemIdentities?.length) {
                const independent = (line) => {
                    const items = plot.normalizeStoredItems([line]);
                    if (items.length !== 1 || !items[0].date || items[0].raw !== line) return false;
                    lineKeys.set(line, line);
                    return true;
                };
                const field = kind === 'branch' ? '支线' : '主线';
                while (index + 1 < input.length) {
                    const next = input[index + 1];
                    if (next.table !== row.table || isExcludedPlotSummaryRow(next)
                        || (getPlotKind(next.primaryValue) === 'branch') !== (kind === 'branch')) break;
                    const nextText = plotRowToText(next);
                    if (!independent(nextText)) break;
                    if (texts.length === 1 && (!independent(text)
                        || !String(record?.values?.[field] || '').split(/\n+/).filter(Boolean).every(independent))) break;
                    texts.push(nextText);
                    index++;
                }
            }
            writePlotRows(state, table, kind, texts, options, lineKeys);
            count += texts.length;
        }
        return count;
    }

    // Explicit recovery uses the same parser and provenance as realtime writes.
    // Build a draft so previewing overlaps never mutates the current chat.
    function preparePlotReplay(state, input, kind = 'all', chat = getContext()?.chat) {
        const match = String(input ?? '').trim().match(/^(\d+)\s*(?:[-－—~～至]\s*(\d+))?\s*楼?$/);
        if (!match) throw new Error('请输入楼层范围，例如 0-50，或单个楼层号。');
        const start = Number(match[1]);
        const end = Number(match[2] ?? match[1]);
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) {
            throw new Error('楼层范围无效，结束楼层不能小于起始楼层。');
        }
        const table = state?.tables?.find((entry) => entry.id === PLOT_SUMMARY_TABLE_ID);
        if (!table || table.hidden) throw new Error('请先启用剧情摘要表。');
        if (!Array.isArray(chat) || !chat.length) throw new Error('当前聊天没有可读取的楼层。');
        const kinds = kind === 'all' ? ['main', 'branch'] : [kind === 'branch' ? 'branch' : 'main'];
        const draft = JSON.parse(JSON.stringify(state));
        const floorScope = YuzukiMemory.Storage?.getCurrentFloorScope?.() || null;
        let added = 0;
        let overlaps = 0;
        let foundFloors = 0;
        const addedByKind = { main: 0, branch: 0 };
        for (let floor = start; floor <= Math.min(end, chat.length - 1); floor += 1) {
            const message = chat[floor];
            const role = String(message?.role || '').toLowerCase();
            // SillyTavern also uses is_system for hidden dialogue floors.
            // Explicit replay includes those floors, while excluding actual system data.
            if (!message || role === 'system' || message.is_user === true
                || message.isGaigaiPrompt || message.isGaigaiData || message.isGaigaiVector || message.isYuzukiVector
                || !(message.is_user === false || ['assistant', 'model', 'ai'].includes(role))) continue;
            const text = getMessageText(message);
            const rows = extractMemoryRows(text).filter((row) => findTable(state, row.table)?.id === PLOT_SUMMARY_TABLE_ID);
            const scratch = { ...draft, records: { [PLOT_SUMMARY_TABLE_ID]: [] } };
            applyRowsToState(scratch, rows, { source: 'realtime', floor, range: { start: floor, end: floor + 1 }, floorScope });
            const recovered = scratch.records[PLOT_SUMMARY_TABLE_ID][0];
            if (!kinds.some((key) => String(recovered?.values?.[key === 'branch' ? '支线' : '主线'] || '').trim())) continue;
            foundFloors += 1;
            kinds.forEach((key) => {
                const field = key === 'branch' ? '支线' : '主线';
                const lines = String(recovered?.values?.[field] || '').split(/\n+/).filter(Boolean);
                if (!lines.length) return;
                draft.records[PLOT_SUMMARY_TABLE_ID] ||= [];
                if (!draft.records[PLOT_SUMMARY_TABLE_ID][0]) {
                    const empty = createRecord(table, {});
                    draft.records[PLOT_SUMMARY_TABLE_ID].push(empty);
                }
                const target = draft.records[PLOT_SUMMARY_TABLE_ID][0];
                lines.forEach((line, index) => {
                    const previous = String(target.values?.[field] || '').split(/\n+/).filter(Boolean);
                    if (previous.some((entry) => normalizePlotLineText(entry) === normalizePlotLineText(line))) {
                        overlaps += 1;
                        return;
                    }
                    target.values ||= {};
                    const next = [...previous, line];
                    target.values[field] = next.join('\n');
                    syncPlotItemMetadata(target, key, previous, next, {
                        source: 'realtime', range: { start: floor, end: floor + 1 }, floorScope,
                    });
                    target.plotItemMeta[key][next.length - 1].manualReplay = true;
                    const identity = { ...recovered.plotItemMeta?.[key]?.[index], kind: key, text: line.replace(/\s+/g, ' ').trim() };
                    target.deletedPlotItemIdentities = (target.deletedPlotItemIdentities || []).filter((deleted) => (
                        !YuzukiMemory.BranchSnapshot?.isDeletedPlotItem?.(identity, [deleted], { allowRealtimeProvenanceFallback: true })
                    ));
                    added += 1;
                    addedByKind[key] += 1;
                });
            });
        }
        return { records: draft.records[PLOT_SUMMARY_TABLE_ID] || [], added, addedByKind, overlaps, foundFloors, start, end };
    }

    function getRecordCounts(state) {
        const records = state?.records && typeof state.records === 'object' ? state.records : {};
        return Object.fromEntries(Object.entries(records).map(([tableId, tableRecords]) => [
            tableId,
            Array.isArray(tableRecords) ? tableRecords.length : 0,
        ]));
    }

    function applyMemoryText(text, options = {}) {
        const extractedRows = extractMemoryRows(text);
        const growthCompletionUpdates = YuzukiMemory.CharacterStatus?.parseGrowthTaskCompletionTags?.(text) || [];
        const hasMemoryTag = MEMORY_TAG_PATTERN.test(String(text || ''));
        MEMORY_TAG_PATTERN.lastIndex = 0;
        const hasGrowthCompletionTag = /<角色任务完成>[\s\S]*?<\/角色任务完成>/i.test(String(text || ''));
        if ((!extractedRows.length && !growthCompletionUpdates.length) || applying) {
            console.info('[yuzuki-Memory Realtime] apply skipped', {
                floor: options.floor,
                textLength: String(text || '').length,
                hasMemoryTag,
                hasGrowthCompletionTag,
                rows: extractedRows.length,
                growthCompletionUpdates: growthCompletionUpdates.length,
                applying,
            });
            return { success: false, count: 0 };
        }
        const state = YuzukiMemory.Storage?.loadState?.(createDefaultState()) || createDefaultState();
        const rows = extractedRows.filter((row) => {
            const table = findTable(state, row.table);
            return table && !table.hidden && table.id !== FIXED_SUMMARY_TABLE_ID;
        });
        if (!rows.length && !growthCompletionUpdates.length) return { success: false, count: 0 };
        const recordsBeforeApply = YuzukiMemory.FloorLedger?.cloneManagedRecords?.(state) || null;
        const chat = getContext()?.chat;
        const floor = Number.isFinite(Number(options.floor))
            ? Math.round(Number(options.floor))
            : (Array.isArray(chat) ? chat.length - 1 : -1);
        const range = floor >= 0 ? { start: floor, end: floor + 1 } : null;
        const floorScope = YuzukiMemory.Storage?.getCurrentFloorScope?.() || null;
        const storyTime = options.storyTime
            || YuzukiMemory.TodoManager?.parseStoryTimeText?.(text)
            || YuzukiMemory.TodoManager?.getStoryTimeForFloor?.(floor, { chat })
            || YuzukiMemory.TodoManager?.getStoryTimeForRange?.({ start: 0, end: floor + 1 }, { chat })
            || null;
        const replacedPlotItems = rows.length ? removeRealtimePlotItemsForRange(state, range, floorScope) : 0;
        YuzukiMemory.BranchSnapshot?.captureBaseSnapshotBeforeMessage?.(floor, { state });
        let count = 0;
        let growthCompletionResult = { completions: [], ignored: [] };
        applying = true;
        try {
            count = applyRowsToState(state, rows, {
                source: 'realtime',
                floor,
                range,
                floorScope,
                storyTime,
            });
            if (growthCompletionUpdates.length) {
                growthCompletionResult = YuzukiMemory.CharacterStatus?.applyGrowthTaskCompletionUpdates?.(
                    state,
                    growthCompletionUpdates,
                ) || growthCompletionResult;
            }
            const growthCompletions = Array.isArray(growthCompletionResult.completions)
                ? growthCompletionResult.completions
                : [];
            if (count || replacedPlotItems || growthCompletions.length) {
                const ledgerTransaction = YuzukiMemory.FloorLedger?.recordAppliedDelta?.({
                    state,
                    floor,
                    message: Array.isArray(chat) ? chat[floor] : null,
                    rows,
                    growthCompletionUpdates,
                    beforeRecords: recordsBeforeApply,
                    floorScope,
                    storyTime,
                }) || null;
                const saved = YuzukiMemory.Storage?.saveState?.(state, createDefaultState(), undefined, {
                    allowDuringSwitch: true,
                    force: true,
                    saveOrigin: 'realtime-floor',
                });
                const storedState = YuzukiMemory.Storage?.loadState?.(createDefaultState());
                console.info('[yuzuki-Memory Realtime] memory rows applied', {
                    floor,
                    rows: rows.length,
                    applied: count,
                    replacedPlotItems,
                    growthCompletions: growthCompletions.length,
                    ignoredGrowthCompletions: growthCompletionResult.ignored?.length || 0,
                    saved: !!saved,
                    stateCounts: getRecordCounts(state),
                    storedCounts: getRecordCounts(storedState),
                });
                if (!saved) {
                    ledgerTransaction?.rollback?.();
                    console.warn('[yuzuki-Memory Realtime] save failed after applying memory rows', {
                        floor,
                        rows: rows.length,
                        applied: count,
                        growthCompletions: growthCompletions.length,
                    });
                    return { success: false, count: 0, growthCompletions: [], saveFailed: true };
                }
                ledgerTransaction?.commit?.();
                YuzukiMemory.BranchSnapshot?.captureMessageSnapshot?.(floor, { state });
                if (options.dispatch !== false) {
                    window.dispatchEvent(new CustomEvent('yzm-memory-state-updated', {
                        detail: {
                            source: 'memory-tag-parser',
                            count,
                            replacedPlotItems,
                            growthCompletionCount: growthCompletions.length,
                        },
                    }));
                    if (growthCompletions.length) {
                        window.dispatchEvent(new CustomEvent('yzm-character-growth-tasks-completed', {
                            detail: { floor, completions: growthCompletions },
                        }));
                    }
                }
            } else {
                console.info('[yuzuki-Memory Realtime] parsed rows but nothing applied', {
                    floor,
                    rows: rows.length,
                    growthCompletionUpdates: growthCompletionUpdates.length,
                    ignoredGrowthCompletions: growthCompletionResult.ignored?.length || 0,
                });
            }
            return {
                success: count > 0 || replacedPlotItems > 0 || growthCompletions.length > 0,
                count,
                replacedPlotItems,
                growthCompletions,
                ignoredGrowthCompletions: growthCompletionResult.ignored || [],
            };
        } finally {
            applying = false;
        }
    }

    function getMessageText(message) {
        if (!message || typeof message !== 'object') return String(message || '');
        const swipeId = Number(message.swipe_id ?? 0);
        if (Array.isArray(message.swipes) && message.swipes.length > swipeId) {
            return String(message.swipes[swipeId] ?? '');
        }
        const primary = String(message.mes || message.content || message.text || '');
        if (primary) return primary;
        return '';
    }

    function isAssistantMessage(message) {
        return !!message && (message.is_user === false || message.role === 'assistant') && !message.is_system;
    }

    function getTextSignature(text = '') {
        const source = String(text || '');
        let hash = 0;
        for (let index = 0; index < source.length; index += 1) {
            hash = ((hash << 5) - hash + source.charCodeAt(index)) | 0;
        }
        return `${source.length}:${hash}`;
    }

    function hasProcessedText(text = '') {
        const signature = getTextSignature(text);
        if (processedSignatures.has(signature)) return true;
        processedSignatures.add(signature);
        processedSignatureQueue.push(signature);
        while (processedSignatureQueue.length > 50) {
            processedSignatures.delete(processedSignatureQueue.shift());
        }
        return false;
    }

    function getMessageProcessSignature(message) {
        if (!message || typeof message !== 'object') return '';
        const swipeId = Number(message.swipe_id ?? 0);
        const swipesLength = Array.isArray(message.swipes) ? message.swipes.length : 0;
        const extra = message.extra && typeof message.extra === 'object' ? message.extra : {};
        return [
            message.is_user === true || message.role === 'user' ? 'u' : 'a',
            swipeId,
            swipesLength,
            getTextSignature(getMessageText(message)),
            String(extra.gen_id ?? extra.generation_id ?? extra.swipe_generation_id ?? ''),
            String(message.send_date ?? message.gen_started ?? extra.send_date ?? ''),
        ].join('|');
    }

    function shouldSkipMessage(floor, message, options = {}) {
        if (options.force === true) return false;
        const snapshot = YuzukiMemory.BranchSnapshot?.getProcessedMessageSignature?.(floor);
        const signature = getMessageProcessSignature(message);
        if (!signature) return false;
        if (snapshot === signature) return true;
        return false;
    }

    function hasProcessedDifferentBranch(floor, message) {
        const snapshot = YuzukiMemory.BranchSnapshot?.getProcessedMessageSignature?.(floor);
        const signature = getMessageProcessSignature(message);
        return !!snapshot && !!signature && snapshot !== signature;
    }

    function isGenerationBusy() {
        const ctx = getContext();
        const stream = ctx?.streamingProcessor;
        if ((typeof stream?.isFinished === 'boolean' || typeof stream?.isStopped === 'boolean')
            && !stream.isFinished && !stream.isStopped) return true;
        return window.is_send_press === true
            || window.isStreaming === true
            || window.isGenerating === true
            || Number(window.yzmMemoryChatRequestActiveCount || 0) > 0
            || ctx?.is_send_press === true
            || ctx?.isStreaming === true
            || ctx?.generationStarted === true;
    }

    function processMessage(floor, options = {}) {
        const chat = getContext()?.chat;
        if (!Array.isArray(chat) || !chat.length) return;
        const rawFloor = Number(floor);
        const target = Number.isFinite(rawFloor) && rawFloor >= 0 ? Math.round(rawFloor) : chat.length - 1;
        const message = chat[target];
        if (!isAssistantMessage(message)) return;
        const swipeId = Number(message?.swipe_id ?? 0);
        if (Array.isArray(message?.swipes) && message.swipes.length > swipeId && typeof message.swipes[swipeId] !== 'string') {
            console.info('[yuzuki-Memory Realtime] skipped non-string swipe branch', {
                floor: target,
                swipeId,
                swipesLength: message.swipes.length,
                swipeType: typeof message.swipes[swipeId],
            });
            return;
        }
        const consumedSwipeMode = YuzukiMemory.BranchSnapshot?.consumeSwipeModeFloor?.(target) === true;
        if (options.force !== true && !consumedSwipeMode && isGenerationBusy()) {
            console.info('[yuzuki-Memory Realtime] skipped while generation busy', {
                floor: target,
                swipeId,
                swipesLength: Array.isArray(message?.swipes) ? message.swipes.length : 0,
                activeRequests: Number(window.yzmMemoryChatRequestActiveCount || 0),
            });
            return;
        }
        const consumedApplyRollback = YuzukiMemory.BranchSnapshot?.consumeApplyRollbackFloor?.(target) === true;
        if (!consumedSwipeMode && !consumedApplyRollback && options.force !== true && options.rollbackBeforeApply !== true
            && YuzukiMemory.FloorLedger?.hasUnchangedMessageDelta?.(target, message)) {
            YuzukiMemory.BranchSnapshot?.setProcessedMessageSignature?.(target, getMessageProcessSignature(message));
            return;
        }
        const processedDifferentBranch = !consumedSwipeMode && options.force !== true && hasProcessedDifferentBranch(target, message);
        if (!consumedSwipeMode && !consumedApplyRollback && !processedDifferentBranch && shouldSkipMessage(target, message, options)) return;
        const consumedSwipeRollback = consumedSwipeMode || consumedApplyRollback;
        const shouldRollbackBeforeApply = options.rollbackBeforeApply === true || consumedSwipeRollback || processedDifferentBranch;
        if (shouldRollbackBeforeApply && YuzukiMemory.BranchSnapshot?.isRealtimeEnabled?.()) {
            YuzukiMemory.BranchSnapshot?.rollbackBeforeMessage?.(target, {
                force: consumedSwipeMode || options.force === true || consumedSwipeRollback || processedDifferentBranch,
            });
        }
        const text = getMessageText(message);
        console.info('[yuzuki-Memory Realtime] process message', {
            floor: target,
            textLength: text.length,
            hasMemoryTag: /<(Memory|GaigaiMemory|memory|tableEdit|gaigaimemory|tableedit)>[\s\S]*?<\/\1>/i.test(text),
            hasMes: typeof message?.mes === 'string' && message.mes.length > 0,
            swipesLength: Array.isArray(message?.swipes) ? message.swipes.length : 0,
            swipeId: Number(message?.swipe_id ?? 0),
            swipeMode: consumedSwipeMode,
            branchChanged: processedDifferentBranch,
            activeRequests: Number(window.yzmMemoryChatRequestActiveCount || 0),
            textPreview: text.slice(0, 180),
        });
        const result = applyMemoryText(text, { floor: target, force: options.force === true });
        if (result?.success) {
            YuzukiMemory.BranchSnapshot?.setProcessedMessageSignature?.(target, getMessageProcessSignature(message));
        }
    }

    function scheduleProcessMessage(floor) {
        const chat = getContext()?.chat;
        if (!Array.isArray(chat)) return;
        const key = Number.isInteger(Number(floor)) && Number(floor) >= 0 ? Number(floor) : chat.length - 1;
        const message = chat[key];
        if (!isAssistantMessage(message)) return;
        const swipe = Number(message.swipe_id ?? 0);
        const session = YuzukiMemory.Storage?.getCurrentSessionId?.();
        let signature = getMessageProcessSignature(message);
        let retries = 0;
        clearPendingMessage(key);
        const check = () => {
            delete pendingTimers[key];
            if (getContext()?.chat !== chat || chat[key] !== message || Number(message.swipe_id ?? 0) !== swipe
                || YuzukiMemory.Storage?.isSessionSwitching?.()
                || session !== YuzukiMemory.Storage?.getCurrentSessionId?.()) return;
            const next = getMessageProcessSignature(message);
            if (generation || isGenerationBusy() || next !== signature) {
                signature = next;
                if (++retries <= 20) pendingTimers[key] = window.setTimeout(check, 250);
                else console.info('[yuzuki-Memory Realtime] waiting for generation end timed out', { floor: key });
                return;
            }
            const settings = YuzukiMemory.GlobalSettings?.get?.('yzm_memory_global_plugin_settings', {});
            if (settings?.enableFilling === false || settings?.fillMode === 'batch') return;
            processMessage(key);
        };
        pendingTimers[key] = window.setTimeout(check, 500);
    }

    function startGeneration(type, options, dryRun) {
        if (dryRun === true || options?.dry_run || options?.dryRun || options?.isDryRun
            || type === 'quiet' || type === 'impersonate') {
            backgroundDepth++;
            return;
        }
        const chat = getContext()?.chat;
        if (!Array.isArray(chat)) return;
        backgroundDepth = 0;
        const last = chat[chat.length - 1];
        generation = { chat, length: chat.length, last, signature: getMessageProcessSignature(last) };
    }

    function finishGeneration() {
        if (backgroundDepth) {
            backgroundDepth--;
            return;
        }
        const start = generation;
        generation = null;
        const chat = getContext()?.chat;
        if (!start || chat !== start.chat || chat.length < start.length) return;
        // GENERATION_ENDED can carry the chat length, not a message index.
        const last = chat[chat.length - 1];
        if (!isAssistantMessage(last) || (last === start.last && getMessageProcessSignature(last) === start.signature)) return;
        scheduleProcessMessage(chat.length - 1);
    }

    function resetPendingMessages() {
        generation = null;
        backgroundDepth = 0;
        Object.keys(pendingTimers).forEach(clearPendingMessage);
    }

    function clearPendingMessage(floor) {
        const rawFloor = Number(floor);
        const key = String(Number.isFinite(rawFloor) && rawFloor >= 0 ? Math.round(rawFloor) : 'latest');
        window.clearTimeout(pendingTimers[key]);
        delete pendingTimers[key];
    }

    function bind() {
        if (bound) return;
        const ctx = getContext();
        const eventSource = ctx?.eventSource || window.eventSource;
        const eventTypes = ctx?.eventTypes || ctx?.event_types || window.event_types;
        if (!eventSource || typeof eventSource.on !== 'function' || !eventTypes) {
            window.clearTimeout(bindRetryTimer);
            bindRetryTimer = window.setTimeout(bind, 1000);
            return;
        }
        const renderedHandler = (id) => scheduleProcessMessage(id);
        [
            [eventTypes?.CHARACTER_MESSAGE_RENDERED, renderedHandler],
            // Slash commands can consume STARTED without ever emitting ENDED.
            [eventTypes.GENERATION_AFTER_COMMANDS || eventTypes.GENERATION_STARTED, startGeneration],
            [eventTypes.GENERATION_ENDED, finishGeneration],
            [eventTypes.GENERATION_STOPPED, () => {
                backgroundDepth = 0;
                finishGeneration();
            }],
            [eventTypes.CHAT_CHANGED, resetPendingMessages],
        ].filter(([eventName]) => Boolean(eventName)).forEach(([eventName, handler]) => {
            if (typeof eventSource?.on === 'function') eventSource.on(eventName, handler);
        });
        bound = true;
        window.clearTimeout(bindRetryTimer);
    }

    YuzukiMemory.MemoryTagParser = Object.assign(YuzukiMemory.MemoryTagParser || {}, {
        bind,
        createDefaultState,
        extractMemoryRows,
        parseMemoryText,
        applyMemoryText,
        processMessage,
        clearPendingMessage,
        applyRowsToState,
        collectIndependentPlotItems,
        preparePlotReplay,
        mergeAliasDuplicateRecords,
        cleanColumnName,
        isAppendColumn,
        isFillOnceColumn,
    });

    bind();
})();

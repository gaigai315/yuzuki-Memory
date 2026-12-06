(function () {
    'use strict';

    const YuzukiMemory = window.YuzukiMemory = window.YuzukiMemory || {};
    const STORAGE_BOOK_NAME = 'Yuzuki_Memory_Vector_Library';
    const LEGACY_STORAGE_BOOK_NAME = 'Memory_Vector_Database';
    const STORAGE_BOOK_NAMES = [STORAGE_BOOK_NAME, LEGACY_STORAGE_BOOK_NAME];
    const STORAGE_EXTENSION_KEY = 'yuzuki_memory_vector_library';
    const STORAGE_FORMAT_VERSION = 4;
    const STORAGE_ENTRY_CONTENT = 'Yuzuki Memory 内部向量目录，实际索引由外部向量存储管理，请勿启用或编辑。';
    const VECTOR_STORAGE_ENCODING = 'float32-base64';
    const VECTOR_BACKEND_SOURCE = 'webllm';
    const VECTOR_COLLECTION_PREFIX = 'yuzuki-memory';
    const VECTOR_BACKEND_MODEL_PREFIX = 'yzm';
    const VECTOR_BACKEND_BATCH_SIZE = 10;
    const LOCAL_VECTOR_DB_NAME = 'yuzuki_memory';
    const LOCAL_VECTOR_STORE_NAME = 'vector_index';
    const LOCAL_VECTOR_SEARCH_YIELD_INTERVAL = 64;
    const ACTIVE_BOOKS_KEY = 'yzm_memory_active_vector_books';
    const LEGACY_ACTIVE_BOOKS_KEY = 'gaigai_activeBooks';
    const BACKUP_HEADER = '=== Yuzuki Memory Vector Library ===';
    const LEGACY_BACKUP_HEADER = '=== Gaigai 向量缓存文件 (图书馆版) ===';
    const LEGACY_LIBRARY_MARKER = '>>> 图书馆 <<<';
    const DEFAULT_SEPARATOR = '===';
    const BOOK_KIND_SUMMARY = 'summary';
    const BOOK_KIND_CHARACTER_PROFILE = 'character_profile';
    const BOOK_KIND_ITEM_TRACKING = 'item_tracking';
    const BOOK_KIND_WORLD_SETTING = 'world_setting';
    const BOOK_OWNER_SESSION = 'session';
    const AUTO_NAMED_BOOK_KINDS = [
        BOOK_KIND_SUMMARY,
        BOOK_KIND_CHARACTER_PROFILE,
        BOOK_KIND_ITEM_TRACKING,
        BOOK_KIND_WORLD_SETTING,
    ];
    const VECTOR_LIBRARY_CHANGED_EVENT = 'yzm-vector-library-changed';
    const DELETE_TARGET_TTL_MS = 120000;
    const MAX_VECTOR_BATCH_CHARS = 16000;
    const MAX_QUERY_VECTOR_CACHE_ENTRIES = 96;
    const HELPER_API_SHIELD_KEY = '__yzmMemoryStorageBookShield';
    const HELPER_API_SHIELD_SOURCE_KEY = '__yzmMemoryStorageBookShieldSource';
    const HELPER_API_SHIELD_POLL_MS = 5000;

    class VectorStore {
        constructor() {
            this.library = {};
            this.selectedBookId = '';
            this.storageBookName = STORAGE_BOOK_NAME;
            this.storageMigrationPending = false;
            this.isLoaded = false;
            this.hideObserver = null;
            this.helperApiShieldTimer = null;
            this.vectorCache = new Map();
            this.encodedVectorCache = new WeakMap();
            this.pendingEmbeddings = new Map();
            this.vectorizeQueues = new Map();
            this.vectorJobs = new Map();
            this.vectorBackendState = 'unknown';
            this.localVectorStore = null;
            this.saveRequestedSerial = 0;
            this.saveCompletedSerial = 0;
            this.saveLoopRunning = false;
            this.saveWaiters = [];
            this.lifecycleEventSource = null;
            this.deleteTargetCaptureBound = false;
            this.pendingDeleteTarget = null;
            this.installStorageBookApiShield();
            this.bindChatLifecycleEvents();
            this.ready = this.loadLibrary()
                .then(async (library) => {
                    const migration = await this.migrateEmbeddedVectorsToExternalStore();
                    const reconciliation = await this.reconcileExternalVectorStates();
                    if ((this.storageMigrationPending || migration.changed || reconciliation.changed) && !migration.failed) {
                        const migrated = await this.saveLibrary();
                        if (migrated) {
                            this.storageMigrationPending = false;
                            if (migration.changed) {
                                console.info('[yuzuki-Memory] Embedded vector data moved out of the hidden worldbook.', migration);
                            }
                            if (reconciliation.changed) {
                                console.info('[yuzuki-Memory] Vector completion state reconciled from the real index.', reconciliation);
                            }
                        }
                    }
                    return library;
                })
                .finally(() => {
                    this.isLoaded = true;
                    this.hideStorageBookFromUI();
                    this.installStorageBookApiShield();
                    this.bindChatLifecycleEvents();
                });
        }

        async whenReady() {
            await this.ready;
            return this;
        }

        getContext() {
            if (typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function') {
                return SillyTavern.getContext();
            }
            return null;
        }

        normalizeChatId(value) {
            return String(value || '').trim().replace(/\.jsonl$/i, '');
        }

        extractChatIdFromSessionId(sessionId) {
            const value = String(sessionId || '').trim();
            if (value.startsWith('char:') || value.startsWith('group:')) return value.split(':').slice(2).join(':');
            if (value.startsWith('chat:')) return value.slice(5);
            return value;
        }

        getCurrentSessionId() {
            return String(YuzukiMemory.Storage?.getCurrentSessionId?.() || '').trim();
        }

        getCurrentSessionAliases() {
            const aliases = YuzukiMemory.Storage?.getCurrentSessionAliases?.();
            const current = this.getCurrentSessionId();
            return [...new Set([current, ...(Array.isArray(aliases) ? aliases : [])].map((value) => String(value || '').trim()).filter(Boolean))];
        }

        getSessionOwner(sessionId = this.getCurrentSessionId(), overrides = {}) {
            const context = this.getContext();
            const character = Array.isArray(context?.characters) ? context.characters[context.characterId] : null;
            const currentChatId = context?.chatMetadata?.file_name
                || window.chat_metadata?.file_name
                || context?.chatId
                || this.extractChatIdFromSessionId(sessionId);
            return {
                sessionId: String(sessionId || '').trim(),
                chatId: this.normalizeChatId(overrides.chatId || currentChatId),
                groupId: String(overrides.groupId ?? context?.groupId ?? '').trim(),
                characterAvatar: String(overrides.characterAvatar ?? character?.avatar ?? '').trim(),
            };
        }

        normalizeSessionOwner(owner, sessionId = '') {
            const source = owner && typeof owner === 'object' ? owner : {};
            const normalizedSessionId = String(source.sessionId || sessionId || '').trim();
            return {
                sessionId: normalizedSessionId,
                chatId: this.normalizeChatId(source.chatId || this.extractChatIdFromSessionId(normalizedSessionId)),
                groupId: String(source.groupId || '').trim(),
                characterAvatar: String(source.characterAvatar || '').trim(),
            };
        }

        getBookKind(bookId, book = this.library[bookId]) {
            const kind = String(book?.kind || '').trim();
            if (AUTO_NAMED_BOOK_KINDS.includes(kind)) return kind;
            const id = String(bookId || '');
            if (id.startsWith('yzm_summary_book_')) return BOOK_KIND_SUMMARY;
            if (id.startsWith('yzm_character_book_')) return BOOK_KIND_CHARACTER_PROFILE;
            if (id.startsWith('yzm_item_tracking_book_')) return BOOK_KIND_ITEM_TRACKING;
            if (id.startsWith('yzm_world_setting_book_')) return BOOK_KIND_WORLD_SETTING;
            return '';
        }

        isGeneratedSessionBookId(bookId, kind = '') {
            const expectedKind = String(kind || '').trim();
            const prefix = {
                [BOOK_KIND_SUMMARY]: 'yzm_summary_book_',
                [BOOK_KIND_CHARACTER_PROFILE]: 'yzm_character_book_',
                [BOOK_KIND_ITEM_TRACKING]: 'yzm_item_tracking_book_',
                [BOOK_KIND_WORLD_SETTING]: 'yzm_world_setting_book_',
            }[expectedKind];
            return Boolean(prefix && String(bookId || '').startsWith(prefix));
        }

        isSessionOwnedBook(bookId, book = this.library[bookId]) {
            if (!book) return false;
            if (book.ownerType === BOOK_OWNER_SESSION) return true;
            const kind = this.getBookKind(bookId, book);
            return Boolean(book.sessionId && AUTO_NAMED_BOOK_KINDS.includes(kind) && this.isGeneratedSessionBookId(bookId, kind));
        }

        getBookSessionOwner(bookId, book = this.library[bookId]) {
            if (!this.isSessionOwnedBook(bookId, book)) return null;
            return this.normalizeSessionOwner(book?.owner, book?.sessionId);
        }

        isBookVisibleInSession(bookId, sessionId = this.getCurrentSessionId()) {
            const book = this.library[bookId];
            if (!book || !this.isSessionOwnedBook(bookId, book)) return Boolean(book);
            const normalizedSessionId = String(sessionId || '').trim();
            if (!normalizedSessionId) return false;
            if (String(book.sessionId || '') === normalizedSessionId) return true;
            if (this.getCurrentSessionAliases().includes(String(book.sessionId || ''))) return true;

            const owner = this.getBookSessionOwner(bookId, book);
            const currentOwner = this.getSessionOwner(normalizedSessionId);
            if (!owner?.chatId || owner.chatId !== currentOwner.chatId) return false;
            if (owner.groupId || currentOwner.groupId) return Boolean(owner.groupId && owner.groupId === currentOwner.groupId);
            return Boolean(owner.characterAvatar && owner.characterAvatar === currentOwner.characterAvatar);
        }

        listVisibleBooks(sessionId = this.getCurrentSessionId()) {
            return this.listBooks({ sessionId });
        }

        findSessionBookId(kind, sessionId = this.getCurrentSessionId()) {
            const expectedKind = String(kind || '').trim();
            const normalizedSessionId = String(sessionId || '').trim();
            const exactId = this.findExactSessionBookId(expectedKind, normalizedSessionId);
            if (exactId) return exactId;
            return Object.entries(this.library).find(([bookId, book]) => (
                this.isSessionOwnedBook(bookId, book)
                && this.getBookKind(bookId, book) === expectedKind
                && this.isBookVisibleInSession(bookId, normalizedSessionId)
            ))?.[0] || '';
        }

        findExactSessionBookId(kind, sessionId = this.getCurrentSessionId()) {
            const expectedKind = String(kind || '').trim();
            const normalizedSessionId = String(sessionId || '').trim();
            return Object.entries(this.library).find(([bookId, book]) => (
                this.isSessionOwnedBook(bookId, book)
                && this.getBookKind(bookId, book) === expectedKind
                && String(book.sessionId || '') === normalizedSessionId
            ))?.[0] || '';
        }

        captureRecentChatDeleteTarget(event) {
            const target = event?.target;
            const deleteButton = target?.closest?.('.deleteChat');
            const chatItem = deleteButton?.closest?.('.recentChat');
            if (!chatItem) return;
            const read = (name) => String(chatItem.dataset?.[name] || chatItem.getAttribute?.(`data-${name}`) || '').trim();
            this.pendingDeleteTarget = {
                chatId: this.normalizeChatId(read('file')),
                groupId: read('group'),
                characterAvatar: read('avatar'),
                expiresAt: Date.now() + DELETE_TARGET_TTL_MS,
            };
        }

        consumeDeleteTarget(chatId, type = '') {
            const pending = this.pendingDeleteTarget;
            this.pendingDeleteTarget = null;
            if (!pending || pending.expiresAt < Date.now() || pending.chatId !== chatId) return null;
            if (type === 'group' && !pending.groupId) return null;
            if (type === 'character' && !pending.characterAvatar) return null;
            return pending;
        }

        getCurrentDeleteTarget(chatId, type = '') {
            const context = this.getContext();
            const character = Array.isArray(context?.characters) ? context.characters[context.characterId] : null;
            return {
                chatId,
                groupId: type === 'group' ? String(context?.groupId || '').trim() : '',
                characterAvatar: type === 'character' ? String(character?.avatar || '').trim() : '',
            };
        }

        getTargetCharacterIds(characterAvatar = '') {
            const context = this.getContext();
            const values = [characterAvatar];
            if (Array.isArray(context?.characters) && characterAvatar) {
                const index = context.characters.findIndex((character) => character?.avatar === characterAvatar);
                const character = index >= 0 ? context.characters[index] : null;
                values.push(index >= 0 ? index : '', character?.name);
            }
            return [...new Set(values.map((value) => String(value ?? '').trim()).filter(Boolean))];
        }

        bookMatchesDeleteTarget(bookId, book, target, type = '') {
            const owner = this.getBookSessionOwner(bookId, book);
            if (!owner || owner.chatId !== target.chatId) return false;
            if (type === 'group') {
                if (target.groupId && owner.groupId) return target.groupId === owner.groupId;
                return target.groupId
                    ? String(book.sessionId || '').startsWith(`group:${target.groupId}:`)
                    : true;
            }
            if (type === 'character') {
                if (target.characterAvatar && owner.characterAvatar) return target.characterAvatar === owner.characterAvatar;
                const characterIds = this.getTargetCharacterIds(target.characterAvatar);
                return characterIds.length
                    ? characterIds.some((characterId) => String(book.sessionId || '').startsWith(`char:${characterId}:`))
                    : true;
            }
            return true;
        }

        getSessionOwnedBookIdsForChat(chatId, options = {}) {
            const normalizedChatId = this.normalizeChatId(chatId);
            if (!normalizedChatId) return [];
            const type = String(options.type || '').trim();
            const target = {
                chatId: normalizedChatId,
                groupId: String(options.groupId || '').trim(),
                characterAvatar: String(options.characterAvatar || '').trim(),
            };
            const candidates = Object.entries(this.library).filter(([bookId, book]) => {
                const owner = this.getBookSessionOwner(bookId, book);
                return owner?.chatId === normalizedChatId;
            });
            if (!candidates.length) return [];

            const narrowed = candidates.filter(([bookId, book]) => this.bookMatchesDeleteTarget(bookId, book, target, type));
            if (target.groupId || target.characterAvatar) return narrowed.map(([bookId]) => bookId);

            const sessionOwners = new Set(candidates.map(([bookId, book]) => {
                const owner = this.getBookSessionOwner(bookId, book);
                return owner?.sessionId || book.sessionId || bookId;
            }));
            if (sessionOwners.size === 1) return candidates.map(([bookId]) => bookId);

            console.warn('[yuzuki-Memory] Skipped ambiguous session vector cleanup.', {
                chatId: normalizedChatId,
                type,
                candidateCount: candidates.length,
            });
            return [];
        }

        async deleteSessionOwnedBooksForChat(chatId, options = {}) {
            await this.whenReady();
            const bookIds = this.getSessionOwnedBookIdsForChat(chatId, options);
            if (!bookIds.length) return { success: true, removed: 0, bookIds: [] };

            for (const bookId of bookIds) {
                try {
                    await this.purgeBackendBook(bookId);
                } catch (error) {
                    console.warn(`[yuzuki-Memory] Failed to purge deleted chat vector backend book ${bookId}.`, error);
                }
                try {
                    await this.purgeLocalBook(bookId);
                } catch (error) {
                    console.warn(`[yuzuki-Memory] Failed to purge deleted chat local vector book ${bookId}.`, error);
                }
                delete this.library[bookId];
            }

            // The deletion event may arrive while another chat is loading. Reading active
            // books already filters removed IDs; do not save an unrelated current chat here.
            if (bookIds.includes(this.selectedBookId)) this.selectedBookId = this.listVisibleBooks()[0]?.id || '';
            const saved = await this.saveLibrary();
            if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                window.dispatchEvent(new CustomEvent(VECTOR_LIBRARY_CHANGED_EVENT, {
                    detail: { reason: 'chat-deleted', chatId: this.normalizeChatId(chatId), bookIds },
                }));
            }
            return { success: saved !== false, removed: bookIds.length, bookIds };
        }

        replaceSessionChatId(sessionId, oldChatId, newChatId) {
            const source = String(sessionId || '').trim();
            const oldId = this.normalizeChatId(oldChatId);
            const nextId = this.normalizeChatId(newChatId);
            if (!source || !oldId || !nextId) return source;
            for (const separator of [':', '_']) {
                const suffix = `${separator}${oldId}`;
                if (source.endsWith(suffix)) return `${source.slice(0, -suffix.length)}${separator}${nextId}`;
            }
            return source === oldId ? nextId : source;
        }

        async handleChatRenamed(payload = {}) {
            await this.whenReady();
            const oldChatId = this.normalizeChatId(payload.oldFileName);
            const newChatId = this.normalizeChatId(payload.newFileName);
            if (!oldChatId || !newChatId || oldChatId === newChatId) return;
            const type = payload.groupId ? 'group' : 'character';
            const bookIds = this.getSessionOwnedBookIdsForChat(oldChatId, {
                type,
                groupId: payload.groupId,
                characterAvatar: payload.avatarId,
            });
            if (!bookIds.length) return;
            bookIds.forEach((bookId) => {
                const book = this.library[bookId];
                const sessionId = this.replaceSessionChatId(book.sessionId, oldChatId, newChatId);
                book.sessionId = sessionId;
                book.ownerType = BOOK_OWNER_SESSION;
                book.owner = this.normalizeSessionOwner({
                    ...book.owner,
                    sessionId,
                    chatId: newChatId,
                    groupId: payload.groupId || book.owner?.groupId,
                    characterAvatar: payload.avatarId || book.owner?.characterAvatar,
                }, sessionId);
                book.updateTime = Date.now();
            });
            await this.saveLibrary();
        }

        bindChatLifecycleEvents() {
            if (!this.deleteTargetCaptureBound && typeof document?.addEventListener === 'function') {
                document.addEventListener('click', (event) => this.captureRecentChatDeleteTarget(event), true);
                this.deleteTargetCaptureBound = true;
            }

            const context = this.getContext();
            const eventSource = context?.eventSource || window.eventSource;
            const eventTypes = context?.eventTypes || context?.event_types || window.event_types;
            if (!eventSource || typeof eventSource.on !== 'function' || this.lifecycleEventSource === eventSource) return;
            this.lifecycleEventSource = eventSource;

            const bindDelete = (eventType, type) => {
                if (!eventType) return;
                eventSource.on(eventType, async (deletedChatId) => {
                    const chatId = this.normalizeChatId(deletedChatId);
                    const target = this.consumeDeleteTarget(chatId, type) || this.getCurrentDeleteTarget(chatId, type);
                    try {
                        await this.deleteSessionOwnedBooksForChat(chatId, { type, ...target });
                    } catch (error) {
                        console.warn('[yuzuki-Memory] Failed to clean session vector books after chat deletion.', error);
                    }
                });
            };
            bindDelete(eventTypes?.CHAT_DELETED || 'chat_deleted', 'character');
            bindDelete(eventTypes?.GROUP_CHAT_DELETED || 'group_chat_deleted', 'group');
            if (eventTypes?.CHAT_RENAMED) {
                eventSource.on(eventTypes.CHAT_RENAMED, (payload) => this.handleChatRenamed(payload).catch((error) => {
                    console.warn('[yuzuki-Memory] Failed to rebind session vector books after chat rename.', error);
                }));
            }
        }

        getChatMetadataForActiveBooks(context = this.getContext()) {
            const candidates = [context?.chatMetadata, window.chat_metadata]
                .filter((metadata, index, source) => (
                    metadata
                    && typeof metadata === 'object'
                    && source.indexOf(metadata) === index
                ));
            const hasActiveBookState = (metadata) => (
                Object.prototype.hasOwnProperty.call(metadata, ACTIVE_BOOKS_KEY)
                || Object.prototype.hasOwnProperty.call(metadata, LEGACY_ACTIVE_BOOKS_KEY)
            );
            return candidates.find(hasActiveBookState) || candidates[0] || null;
        }

        getChatMetadataForWrite(context = this.getContext()) {
            if (!context) return null;
            const metadata = this.getChatMetadataForActiveBooks(context);
            if (metadata) return metadata;

            try {
                context.chatMetadata = {};
                return context.chatMetadata && typeof context.chatMetadata === 'object' ? context.chatMetadata : null;
            } catch (error) {
                console.warn('[yuzuki-Memory] Chat metadata is not assignable in this SillyTavern build.', error);
                return null;
            }
        }

        async getCsrfToken() {
            if (typeof window.getRequestHeaders === 'function') {
                const headers = window.getRequestHeaders();
                if (headers?.['X-CSRF-Token']) return headers['X-CSRF-Token'];
            }

            try {
                const response = await fetch('/csrf-token', { credentials: 'include' });
                if (!response.ok) return '';
                const data = await response.json();
                return data?.token || '';
            } catch (_error) {
                return '';
            }
        }

        createId(prefix = 'yzm_book') {
            const random = Math.random().toString(36).slice(2, 9);
            return `${prefix}_${Date.now()}_${random}`;
        }

        isEncodedVector(vector) {
            return Boolean(
                vector
                && typeof vector === 'object'
                && vector.encoding === VECTOR_STORAGE_ENCODING
                && typeof vector.data === 'string'
                && vector.data.length
            );
        }

        isRuntimeVector(vector) {
            return (Array.isArray(vector) || vector instanceof Float32Array) && vector.length > 0;
        }

        isVectorReference(vector) {
            return this.isRuntimeVector(vector) || this.isEncodedVector(vector);
        }

        getVectorDimensionFromReference(vector) {
            if (this.isRuntimeVector(vector)) return vector.length;
            if (this.isEncodedVector(vector)) return Math.max(0, Number.parseInt(vector.dimension, 10) || 0);
            return 0;
        }

        encodeVectorForStorage(vector) {
            if (this.isEncodedVector(vector)) return vector;
            if (!this.isRuntimeVector(vector)) return null;
            const cached = this.encodedVectorCache.get(vector);
            if (cached) return cached;

            const buffer = new ArrayBuffer(vector.length * Float32Array.BYTES_PER_ELEMENT);
            const view = new DataView(buffer);
            vector.forEach((value, index) => {
                view.setFloat32(index * Float32Array.BYTES_PER_ELEMENT, Number(value) || 0, true);
            });
            const bytes = new Uint8Array(buffer);
            let binary = '';
            const batchSize = 0x8000;
            for (let offset = 0; offset < bytes.length; offset += batchSize) {
                binary += String.fromCharCode(...bytes.subarray(offset, offset + batchSize));
            }
            const encoded = {
                encoding: VECTOR_STORAGE_ENCODING,
                dimension: vector.length,
                data: btoa(binary),
            };
            this.encodedVectorCache.set(vector, encoded);
            return encoded;
        }

        decodeStoredVector(value) {
            if (value instanceof Float32Array) return value;
            if (Array.isArray(value)) return new Float32Array(value.map((item) => Number(item) || 0));
            if (!value || typeof value !== 'object' || value.encoding !== VECTOR_STORAGE_ENCODING || !value.data) return null;
            try {
                const binary = atob(String(value.data));
                const byteLength = binary.length - (binary.length % Float32Array.BYTES_PER_ELEMENT);
                const bytes = new Uint8Array(byteLength);
                for (let index = 0; index < byteLength; index += 1) bytes[index] = binary.charCodeAt(index);
                const view = new DataView(bytes.buffer);
                const vector = new Float32Array(byteLength / Float32Array.BYTES_PER_ELEMENT);
                for (let index = 0; index < vector.length; index += 1) {
                    vector[index] = view.getFloat32(index * Float32Array.BYTES_PER_ELEMENT, true);
                }
                const expectedDimension = Math.max(0, Number.parseInt(value.dimension, 10) || 0);
                return expectedDimension && vector.length !== expectedDimension ? null : vector;
            } catch (error) {
                console.warn('[yuzuki-Memory] Failed to decode stored vector.', error);
                return null;
            }
        }

        normalizeBook(book, fallbackName = '未命名书籍') {
            const chunkRecords = Array.isArray(book?.chunks)
                ? book.chunks
                    .map((chunk, index) => ({ chunk: String(chunk || '').trim(), index }))
                    .filter((item) => item.chunk)
                : [];
            const chunks = chunkRecords.map((item) => item.chunk);
            const vectors = Array.isArray(book?.vectors) ? book.vectors : [];
            const vectorized = Array.isArray(book?.vectorized) ? book.vectorized : [];
            const normalizedVectors = chunkRecords.map(({ index }) => {
                const vector = vectors[index];
                return this.isVectorReference(vector) ? vector : null;
            });
            const vectorHashes = Array.isArray(book?.vectorHashes) ? book.vectorHashes : [];
            const vectorScope = String(book?.vectorScope || '').trim();
            const vectorDimension = normalizedVectors.reduce(
                (maximum, vector) => Math.max(maximum, this.getVectorDimensionFromReference(vector)),
                Math.max(0, Number.parseInt(book?.vectorDimension, 10) || 0)
            );
            const kind = String(book?.kind || '').trim();
            const sessionId = String(book?.sessionId || '').trim();
            const ownerType = String(book?.ownerType || '').trim();
            return {
                name: String(book?.name || fallbackName).trim() || fallbackName,
                kind,
                autoName: typeof book?.autoName === 'boolean'
                    ? book.autoName
                    : AUTO_NAMED_BOOK_KINDS.includes(kind),
                ownerType,
                owner: ownerType === BOOK_OWNER_SESSION
                    ? this.normalizeSessionOwner(book?.owner, sessionId)
                    : null,
                sessionId,
                chunks,
                vectors: normalizedVectors,
                vectorized: chunkRecords.map(({ index }, normalizedIndex) => Boolean(
                    vectorized[index]
                    && (
                        this.isVectorReference(normalizedVectors[normalizedIndex])
                        || (
                            vectorScope
                            && vectorHashes[index] !== null
                            && vectorHashes[index] !== undefined
                            && vectorHashes[index] !== ''
                            && Number.isFinite(Number(vectorHashes[index]))
                        )
                    )
                )),
                vectorHashes: chunkRecords.map(({ index }) => {
                    if (vectorHashes[index] === null || vectorHashes[index] === undefined || vectorHashes[index] === '') return null;
                    const value = Number(vectorHashes[index]);
                    return Number.isFinite(value) ? value : null;
                }),
                vectorScope,
                vectorDimension,
                createTime: Number(book?.createTime) || Date.now(),
                updateTime: Number(book?.updateTime) || Date.now(),
            };
        }

        normalizeLibrary(rawLibrary) {
            if (!rawLibrary || typeof rawLibrary !== 'object') return {};
            return Object.fromEntries(Object.entries(rawLibrary)
                .filter(([_id, book]) => book && typeof book === 'object')
                .map(([id, book]) => {
                    const normalizedId = String(id);
                    const normalizedBook = this.normalizeBook(book);
                    if (this.isSessionOwnedBook(normalizedId, normalizedBook)) {
                        normalizedBook.ownerType = BOOK_OWNER_SESSION;
                        normalizedBook.owner = this.normalizeSessionOwner(normalizedBook.owner, normalizedBook.sessionId);
                        normalizedBook.kind = this.getBookKind(normalizedId, normalizedBook);
                    }
                    return [normalizedId, normalizedBook];
                }));
        }

        encodeLibraryForStorage() {
            return Object.fromEntries(Object.entries(this.library).map(([id, book]) => {
                const { vectors, ...catalog } = book;
                const embeddedVectors = Array.isArray(vectors)
                    ? vectors.map((vector, index) => book.vectorized?.[index] ? this.encodeVectorForStorage(vector) : null)
                    : [];
                if (embeddedVectors.some(Boolean)) catalog.vectors = embeddedVectors;
                return [id, catalog];
            }));
        }

        readLibraryFromWorldbook(bookData) {
            const extensionPayload = bookData?.extensions?.[STORAGE_EXTENSION_KEY]
                ?? bookData?.[STORAGE_EXTENSION_KEY];
            if (extensionPayload && typeof extensionPayload === 'object') {
                const rawLibrary = extensionPayload.library && typeof extensionPayload.library === 'object'
                    ? extensionPayload.library
                    : extensionPayload;
                return {
                    library: rawLibrary,
                    legacy: false,
                    version: Math.max(1, Number.parseInt(extensionPayload.version, 10) || 2),
                };
            }

            const content = bookData?.entries?.['0']?.content || bookData?.entries?.[0]?.content || '';
            if (!content) return { library: {}, legacy: false, version: STORAGE_FORMAT_VERSION };
            return { library: JSON.parse(content), legacy: true, version: 1 };
        }

        getWorldPayload() {
            const storageBookName = this.storageBookName || STORAGE_BOOK_NAME;
            return {
                name: storageBookName,
                data: {
                    name: storageBookName,
                    // Worldbook helper tools fingerprint entry content; keep vectors in namespaced metadata.
                    entries: {
                        0: {
                            uid: 0,
                            key: ['DO_NOT_USE'],
                            keysecondary: [],
                            comment: 'Yuzuki Memory 向量目录，请勿编辑或启用',
                            content: STORAGE_ENTRY_CONTENT,
                            constant: false,
                            vectorized: false,
                            enabled: false,
                            disable: true,
                            position: 0,
                            order: 0,
                            extensions: {
                                position: 0,
                                exclude_recursion: true,
                                display_index: 0,
                                probability: 0,
                                useProbability: false,
                            },
                        },
                    },
                    extensions: {
                        [STORAGE_EXTENSION_KEY]: {
                            format: STORAGE_EXTENSION_KEY,
                            version: STORAGE_FORMAT_VERSION,
                            library: this.encodeLibraryForStorage(),
                        },
                    },
                },
            };
        }

        async fetchWorldInfo(path, payload) {
            const token = await this.getCsrfToken();
            return fetch(path, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-Token': token,
                },
                body: JSON.stringify(payload),
                credentials: 'include',
            });
        }

        hashNumber(value) {
            const source = String(value || '');
            let hash = 0x811c9dc5;
            for (let index = 0; index < source.length; index += 1) {
                hash ^= source.charCodeAt(index);
                hash = Math.imul(hash, 0x01000193);
            }
            return (hash >>> 0) || 1;
        }

        hashToken(value) {
            const source = String(value || '');
            const forward = this.hashNumber(source).toString(16).padStart(8, '0');
            const reverse = this.hashNumber([...source].reverse().join('')).toString(16).padStart(8, '0');
            return `${forward}${reverse}`;
        }

        getVectorCollectionId(bookId) {
            return `${VECTOR_COLLECTION_PREFIX}-${this.hashToken(bookId)}`;
        }

        getVectorScope(dimension, settings = YuzukiMemory.EmbeddingClient?.loadSettings?.() || {}) {
            const normalizedDimension = Math.max(0, Number.parseInt(dimension, 10) || 0);
            if (!normalizedDimension) return '';
            const identity = [settings.provider, settings.baseUrl, settings.model, normalizedDimension]
                .map((value) => String(value || '').trim())
                .join('|');
            return `${VECTOR_BACKEND_MODEL_PREFIX}-${this.hashToken(identity)}-${normalizedDimension}`;
        }

        computeBookVectorHashes(chunks) {
            const occupied = new Map();
            return (Array.isArray(chunks) ? chunks : []).map((chunk) => {
                const text = String(chunk || '');
                let salt = 0;
                let hash = this.hashNumber(text);
                while (occupied.has(hash) && occupied.get(hash) !== text) {
                    salt += 1;
                    hash = this.hashNumber(`${text}\u0000${salt}`);
                }
                occupied.set(hash, text);
                return hash;
            });
        }

        async fetchVectorApi(path, payload, expectJson = false) {
            let headers = { 'Content-Type': 'application/json' };
            try {
                if (typeof window.getRequestHeaders === 'function') {
                    headers = { ...headers, ...window.getRequestHeaders() };
                }
            } catch (_error) {
                // Fall back to the CSRF endpoint below.
            }
            if (!headers['X-CSRF-Token']) headers['X-CSRF-Token'] = await this.getCsrfToken();

            const response = await fetch(path, {
                method: 'POST',
                headers,
                body: JSON.stringify(payload),
                credentials: 'include',
            });
            if (!response.ok) {
                const detail = await response.text().catch(() => '');
                const error = new Error(`${path} ${response.status}${detail ? `: ${detail}` : ''}`);
                error.status = response.status;
                try {
                    const parsed = detail ? JSON.parse(detail) : null;
                    error.vectorCause = String(parsed?.cause || '');
                } catch (_error) {
                    error.vectorCause = '';
                }
                throw error;
            }
            this.vectorBackendState = 'available';
            return expectJson ? response.json() : true;
        }

        isVectorBackendUnavailableError(error) {
            const status = Number(error?.status || 0);
            const cause = String(error?.vectorCause || '');
            const message = String(error?.message || error || '');
            return [404, 405, 501].includes(status)
                || cause === 'vector_endpoint_unavailable'
                || /vector_endpoint_unavailable|vector storage backend is not implemented/i.test(message);
        }

        markVectorBackendUnavailable(error) {
            if (!this.isVectorBackendUnavailableError(error)) return false;
            if (this.vectorBackendState !== 'unavailable') {
                console.info('[yuzuki-Memory] 酒馆未提供向量存储接口，改用 IndexedDB 向量索引。');
            }
            this.vectorBackendState = 'unavailable';
            return true;
        }

        getLocalVectorStore(required = true) {
            if (this.localVectorStore) return this.localVectorStore;
            const localforage = window.localforage;
            if (!localforage || typeof localforage.createInstance !== 'function') {
                if (!required) return null;
                throw new Error('当前酒馆未提供可用的 IndexedDB 存储，无法保存本地向量索引');
            }
            this.localVectorStore = localforage.createInstance({
                name: LOCAL_VECTOR_DB_NAME,
                storeName: LOCAL_VECTOR_STORE_NAME,
                description: 'Yuzuki Memory local vector index',
                driver: localforage.INDEXEDDB,
            });
            return this.localVectorStore;
        }

        getLocalVectorPrefix(bookId, scope = '') {
            const collectionId = this.getVectorCollectionId(bookId);
            return scope ? `${collectionId}|${scope}|` : `${collectionId}|`;
        }

        getLocalVectorKey(bookId, scope, hash) {
            return `${this.getLocalVectorPrefix(bookId, scope)}${Number(hash)}`;
        }

        async listLocalVectorHashes(bookId, scope) {
            const store = this.getLocalVectorStore();
            const prefix = this.getLocalVectorPrefix(bookId, scope);
            const keys = await store.keys();
            return keys
                .filter((key) => String(key).startsWith(prefix))
                .map((key) => Number(String(key).slice(prefix.length)))
                .filter(Number.isFinite);
        }

        async insertLocalVectors(bookId, scope, items) {
            const store = this.getLocalVectorStore();
            const normalizedItems = (Array.isArray(items) ? items : []).map((item) => ({
                hash: Number(item?.hash),
                index: Math.max(0, Number.parseInt(item?.index, 10) || 0),
                text: String(item?.text ?? item?.chunk ?? '').trim(),
                vector: item?.vector,
            }));
            if (normalizedItems.some((item) => !Number.isFinite(item.hash) || !item.text || !this.isRuntimeVector(item.vector))) {
                throw new Error('本地向量写入缺少文本或有效向量');
            }
            await Promise.all(normalizedItems.map((item) => store.setItem(
                this.getLocalVectorKey(bookId, scope, item.hash),
                {
                    hash: item.hash,
                    index: item.index,
                    text: item.text,
                    vector: Float32Array.from(item.vector),
                }
            )));
            return true;
        }

        async deleteLocalVectorHashes(bookId, scope, hashes) {
            const store = this.getLocalVectorStore();
            const normalizedHashes = [...new Set((Array.isArray(hashes) ? hashes : [])
                .map(Number)
                .filter(Number.isFinite))];
            await Promise.all(normalizedHashes.map((hash) => store.removeItem(this.getLocalVectorKey(bookId, scope, hash))));
            return true;
        }

        async purgeLocalBook(bookId, scope = '') {
            const store = this.getLocalVectorStore(false);
            if (!store) return false;
            const prefix = this.getLocalVectorPrefix(bookId, scope);
            const keys = await store.keys();
            const matchedKeys = keys.filter((key) => String(key).startsWith(prefix));
            await Promise.all(matchedKeys.map((key) => store.removeItem(key)));
            return matchedKeys.length > 0;
        }

        cosineSimilarity(left, right) {
            if (!this.isRuntimeVector(left) || !this.isRuntimeVector(right) || left.length !== right.length) return -1;
            let dot = 0;
            let leftNorm = 0;
            let rightNorm = 0;
            for (let index = 0; index < left.length; index += 1) {
                const leftValue = Number(left[index]) || 0;
                const rightValue = Number(right[index]) || 0;
                dot += leftValue * rightValue;
                leftNorm += leftValue * leftValue;
                rightNorm += rightValue * rightValue;
            }
            if (!leftNorm || !rightNorm) return -1;
            return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
        }

        async queryLocalBooks(bookIds, scope, queryText, queryVector, topK, threshold) {
            const store = this.getLocalVectorStore();
            const prefixBooks = new Map(bookIds.map((bookId) => [this.getLocalVectorPrefix(bookId, scope), bookId]));
            const keys = (await store.keys()).filter((key) => {
                const value = String(key);
                return [...prefixBooks.keys()].some((prefix) => value.startsWith(prefix));
            });
            const bestByText = new Map();

            for (let cursor = 0; cursor < keys.length; cursor += LOCAL_VECTOR_SEARCH_YIELD_INTERVAL) {
                const batchKeys = keys.slice(cursor, cursor + LOCAL_VECTOR_SEARCH_YIELD_INTERVAL);
                const records = await Promise.all(batchKeys.map((key) => store.getItem(key)));
                records.forEach((record, offset) => {
                    if (!record || typeof record !== 'object') return;
                    const vector = this.decodeStoredVector(record.vector);
                    const vectorScore = this.cosineSimilarity(queryVector, vector);
                    if (vectorScore < threshold) return;
                    const key = String(batchKeys[offset]);
                    const prefix = [...prefixBooks.keys()].find((item) => key.startsWith(item));
                    const bookId = prefixBooks.get(prefix);
                    const book = this.library[bookId];
                    if (!book) return;
                    const hash = Number(record.hash);
                    let index = Number.parseInt(record.index, 10);
                    const indexedHashMatches = Number.isFinite(index)
                        && index >= 0
                        && Number(book.vectorHashes?.[index]) === hash
                        && book.vectorized?.[index] === true;
                    if (!indexedHashMatches) {
                        index = book.vectorHashes?.findIndex((item, itemIndex) => (
                            Number(item) === hash && book.vectorized?.[itemIndex] === true
                        )) ?? -1;
                    }
                    if (index < 0) return;
                    const text = String(book.chunks?.[index] || '').trim();
                    if (!text) return;
                    const candidate = {
                        text,
                        score: vectorScore + this.searchEntityBoost(queryText, text),
                        source: `${book.name} #${Math.max(0, index) + 1}`,
                    };
                    const previous = bestByText.get(text);
                    if (!previous || candidate.score > previous.score) bestByText.set(text, candidate);
                });
                if (cursor + LOCAL_VECTOR_SEARCH_YIELD_INTERVAL < keys.length) await this.yieldToMainThread();
            }

            return [...bestByText.values()].sort((left, right) => right.score - left.score).slice(0, topK);
        }

        async migrateEmbeddedBookToLocalStore(bookId, book, embedded, dimension, scope, vectorHashes) {
            const itemsByHash = new Map();
            embedded.forEach((item) => {
                if (item.dimension !== dimension) return;
                const hash = vectorHashes[item.index];
                if (itemsByHash.has(hash)) return;
                const vector = this.decodeStoredVector(item.vector);
                if (!this.isRuntimeVector(vector)) {
                    throw new Error(`Unable to decode embedded vectors for ${book.name || bookId}`);
                }
                itemsByHash.set(hash, {
                    hash,
                    index: item.index,
                    text: book.chunks[item.index],
                    vector,
                });
            });
            await this.insertLocalVectors(bookId, scope, [...itemsByHash.values()]);
            const savedHashes = new Set((await this.listLocalVectorHashes(bookId, scope)).map(Number));
            book.vectorHashes = vectorHashes;
            book.vectorScope = scope;
            book.vectorDimension = dimension;
            book.vectorized = book.chunks.map((_chunk, index) => savedHashes.has(vectorHashes[index]));
            book.vectors = book.chunks.map(() => null);
            book.updateTime = Date.now();
        }

        async listStoredVectorHashes(bookId, scope) {
            if (this.vectorBackendState === 'unavailable') {
                return this.listLocalVectorHashes(bookId, scope);
            }
            try {
                return await this.listBackendHashes(bookId, scope);
            } catch (error) {
                if (!this.markVectorBackendUnavailable(error)) throw error;
                return this.listLocalVectorHashes(bookId, scope);
            }
        }

        async reconcileExternalVectorStates(bookIds = null) {
            const targetIds = Array.isArray(bookIds) ? bookIds : Object.keys(this.library);
            let changed = false;
            let recoveredChunks = 0;
            let missingChunks = 0;
            const failedBooks = [];

            for (const bookId of targetIds) {
                const book = this.library[bookId];
                const scope = String(book?.vectorScope || '').trim();
                const dimension = Math.max(0, Number.parseInt(book?.vectorDimension, 10) || 0);
                if (!book || !scope || !dimension || !Array.isArray(book.chunks) || !book.chunks.length) continue;
                try {
                    const vectorHashes = this.computeBookVectorHashes(book.chunks);
                    const savedHashes = new Set((await this.listStoredVectorHashes(bookId, scope)).map(Number));
                    const vectorized = vectorHashes.map((hash) => savedHashes.has(hash));
                    const previousHashes = Array.isArray(book.vectorHashes) ? book.vectorHashes : [];
                    const previousVectorized = Array.isArray(book.vectorized) ? book.vectorized : [];
                    const bookChanged = vectorHashes.some((hash, index) => Number(previousHashes[index]) !== hash)
                        || vectorized.some((done, index) => Boolean(previousVectorized[index]) !== done)
                        || previousHashes.length !== vectorHashes.length
                        || previousVectorized.length !== vectorized.length;
                    if (!bookChanged) continue;

                    vectorized.forEach((done, index) => {
                        const wasDone = previousVectorized[index] === true;
                        if (done && !wasDone) recoveredChunks += 1;
                        if (!done && wasDone) missingChunks += 1;
                    });
                    book.vectorHashes = vectorHashes;
                    book.vectorized = vectorized;
                    book.vectors = book.chunks.map(() => null);
                    book.updateTime = Date.now();
                    changed = true;
                } catch (error) {
                    failedBooks.push(bookId);
                    console.warn(`[yuzuki-Memory] Failed to reconcile vector state for ${book?.name || bookId}.`, error);
                }
            }

            return { changed, recoveredChunks, missingChunks, failedBooks };
        }

        listBackendHashes(bookId, scope) {
            return this.fetchVectorApi('/api/vector/list', {
                collectionId: this.getVectorCollectionId(bookId),
                source: VECTOR_BACKEND_SOURCE,
                model: scope,
            }, true);
        }

        insertBackendVectors(bookId, scope, items) {
            const normalizedItems = (Array.isArray(items) ? items : []).map((item) => ({
                ...item,
                text: String(item?.text ?? item?.chunk ?? '').trim(),
            }));
            if (normalizedItems.some((item) => !item.text || !this.isRuntimeVector(item.vector))) {
                return Promise.reject(new Error('向量写入缺少文本或有效向量'));
            }
            return this.fetchVectorApi('/api/vector/insert', {
                collectionId: this.getVectorCollectionId(bookId),
                source: VECTOR_BACKEND_SOURCE,
                model: scope,
                items: normalizedItems.map((item) => ({
                    hash: item.hash,
                    index: item.index,
                    text: item.text,
                })),
                embeddings: Object.fromEntries(normalizedItems.map((item) => [
                    item.text,
                    Array.from(item.vector || []),
                ])),
            });
        }

        deleteBackendHashes(bookId, scope, hashes) {
            const normalizedHashes = [...new Set((Array.isArray(hashes) ? hashes : [])
                .filter((hash) => hash !== null && hash !== undefined && hash !== '')
                .map(Number)
                .filter(Number.isFinite))];
            if (!normalizedHashes.length) return Promise.resolve(true);
            return this.fetchVectorApi('/api/vector/delete', {
                collectionId: this.getVectorCollectionId(bookId),
                source: VECTOR_BACKEND_SOURCE,
                model: scope,
                hashes: normalizedHashes,
            });
        }

        async purgeBackendBook(bookId) {
            if (this.vectorBackendState === 'unavailable') return false;
            try {
                return await this.fetchVectorApi('/api/vector/purge', {
                    collectionId: this.getVectorCollectionId(bookId),
                });
            } catch (error) {
                if (this.markVectorBackendUnavailable(error)) return false;
                throw error;
            }
        }

        queryBackendBooks(bookIds, scope, queryText, queryVector, topK, threshold) {
            return this.fetchVectorApi('/api/vector/query-multi', {
                collectionIds: bookIds.map((bookId) => this.getVectorCollectionId(bookId)),
                source: VECTOR_BACKEND_SOURCE,
                model: scope,
                searchText: queryText,
                topK,
                threshold,
                embeddings: { [queryText]: Array.from(queryVector || []) },
            }, true);
        }

        yieldToMainThread() {
            return new Promise((resolve) => window.setTimeout(resolve, 0));
        }

        getKnownWorldbookNames() {
            const names = new Set();
            const add = (value) => {
                const text = String(value || '').trim().replace(/\.json$/i, '');
                if (text) names.add(text);
            };
            try {
                if (Array.isArray(window.world_names)) window.world_names.forEach(add);
                if (Array.isArray(window.worldNames)) window.worldNames.forEach(add);
                if (window.world_info && typeof window.world_info === 'object') Object.keys(window.world_info).forEach(add);
                document.querySelectorAll('#world_info option, #world_editor_select option').forEach((option) => {
                    add(option?.value);
                    add(option?.textContent);
                });
            } catch (error) {
                console.warn('[yuzuki-Memory] Failed to inspect worldbook names before vector library load.', error);
            }
            return names;
        }

        getExistingStorageBookName() {
            const names = this.getKnownWorldbookNames();
            return STORAGE_BOOK_NAMES.find((name) => names.has(name)) || '';
        }

        async loadLibrary(explicitData = null) {
            if (explicitData && typeof explicitData === 'object') {
                this.library = this.normalizeLibrary(explicitData);
                this.selectedBookId = Object.keys(this.library)[0] || '';
                return this.library;
            }

            try {
                const detectedBookName = this.getExistingStorageBookName();
                const candidates = [...new Set([detectedBookName, ...STORAGE_BOOK_NAMES].filter(Boolean))];
                let loaded = false;
                for (const storageBookName of candidates) {
                    try {
                        const response = await this.fetchWorldInfo('/api/worldinfo/get', { name: storageBookName });
                        if (!response.ok) continue;
                        const text = await response.text();
                        const bookData = text ? JSON.parse(text) : null;
                        const stored = this.readLibraryFromWorldbook(bookData);
                        this.storageBookName = storageBookName;
                        this.library = this.normalizeLibrary(stored.library);
                        this.storageMigrationPending = stored.legacy || stored.version < STORAGE_FORMAT_VERSION;
                        loaded = true;
                        break;
                    } catch (error) {
                        console.warn(`[yuzuki-Memory] Failed to inspect vector storage book: ${storageBookName}`, error);
                    }
                }

                if (!loaded) {
                    this.storageBookName = STORAGE_BOOK_NAME;
                    this.library = {};
                    this.selectedBookId = '';
                    return this.library;
                }
            } catch (error) {
                console.warn('[yuzuki-Memory] Failed to load vector library.', error);
                this.library = {};
            }

            this.selectedBookId = Object.keys(this.library)[0] || '';
            return this.library;
        }

        async migrateEmbeddedVectorsToExternalStore(bookIds = null) {
            const targetIds = Array.isArray(bookIds) ? bookIds : Object.keys(this.library);
            let changed = false;
            let migratedBooks = 0;

            for (const bookId of targetIds) {
                const book = this.library[bookId];
                if (!book || !Array.isArray(book.vectors)) continue;
                const embedded = book.vectors
                    .map((vector, index) => ({ vector, index, dimension: this.getVectorDimensionFromReference(vector) }))
                    .filter((item) => book.vectorized[item.index] && item.dimension > 0);
                if (!embedded.length) continue;

                const dimensionCounts = new Map();
                embedded.forEach((item) => {
                    dimensionCounts.set(item.dimension, (dimensionCounts.get(item.dimension) || 0) + 1);
                });
                const dimension = [...dimensionCounts.entries()]
                    .sort((left, right) => right[1] - left[1])[0]?.[0] || 0;
                const scope = this.getVectorScope(dimension);
                const vectorHashes = this.computeBookVectorHashes(book.chunks);

                if (this.vectorBackendState === 'unavailable') {
                    try {
                        await this.migrateEmbeddedBookToLocalStore(bookId, book, embedded, dimension, scope, vectorHashes);
                        changed = true;
                        migratedBooks += 1;
                        continue;
                    } catch (error) {
                        console.warn(`[yuzuki-Memory] Failed to migrate embedded vectors to IndexedDB for ${book.name || bookId}.`, error);
                        return { changed, migratedBooks, failed: true, storage: 'indexeddb' };
                    }
                }

                try {
                    const savedHashes = new Set((await this.listBackendHashes(bookId, scope)).map(Number));
                    book.vectorHashes = vectorHashes;
                    book.vectorScope = scope;
                    book.vectorDimension = dimension;
                    const releaseSavedVectors = () => {
                        embedded.forEach((item) => {
                            if (item.dimension === dimension && savedHashes.has(vectorHashes[item.index])) {
                                book.vectors[item.index] = null;
                            }
                        });
                    };
                    releaseSavedVectors();
                    const pendingByHash = new Map();
                    embedded.forEach((item) => {
                        if (item.dimension !== dimension) return;
                        const hash = vectorHashes[item.index];
                        if (!savedHashes.has(hash) && !pendingByHash.has(hash)) pendingByHash.set(hash, item);
                    });
                    const pending = [...pendingByHash.values()];

                    for (let cursor = 0; cursor < pending.length; cursor += VECTOR_BACKEND_BATCH_SIZE) {
                        const batch = pending.slice(cursor, cursor + VECTOR_BACKEND_BATCH_SIZE).map((item) => ({
                            hash: vectorHashes[item.index],
                            index: item.index,
                            text: book.chunks[item.index],
                            vector: this.decodeStoredVector(item.vector),
                        }));
                        if (batch.some((item) => !this.isRuntimeVector(item.vector))) {
                            throw new Error(`Unable to decode embedded vectors for ${book.name || bookId}`);
                        }
                        await this.insertBackendVectors(bookId, scope, batch);
                        batch.forEach((item) => savedHashes.add(item.hash));
                        releaseSavedVectors();
                        await this.yieldToMainThread();
                    }

                    book.vectorized = book.chunks.map((_chunk, index) => savedHashes.has(vectorHashes[index]));
                    book.vectors = book.chunks.map(() => null);
                    book.updateTime = Date.now();
                    changed = true;
                    migratedBooks += 1;
                } catch (error) {
                    if (this.markVectorBackendUnavailable(error)) {
                        try {
                            await this.migrateEmbeddedBookToLocalStore(bookId, book, embedded, dimension, scope, vectorHashes);
                            changed = true;
                            migratedBooks += 1;
                            continue;
                        } catch (localError) {
                            console.warn(`[yuzuki-Memory] Failed to migrate embedded vectors to IndexedDB for ${book.name || bookId}.`, localError);
                            return { changed, migratedBooks, failed: true, storage: 'indexeddb' };
                        }
                    }
                    console.warn(`[yuzuki-Memory] Failed to migrate vectors for ${book.name || bookId}; embedded data was preserved.`, error);
                    return { changed, migratedBooks, failed: true };
                }
            }

            return {
                changed,
                migratedBooks,
                failed: false,
                storage: this.vectorBackendState === 'unavailable' ? 'indexeddb' : 'backend',
            };
        }

        async writeLibrarySnapshot() {
            try {
                const response = await this.fetchWorldInfo('/api/worldinfo/edit', this.getWorldPayload());
                if (!response.ok) throw new Error(`worldinfo/edit ${response.status}`);
                return true;
            } catch (error) {
                console.warn('[yuzuki-Memory] Failed to save vector library.', error);
                return false;
            }
        }

        resolveSaveWaiters(serial, success) {
            const pending = [];
            this.saveWaiters.forEach((waiter) => {
                if (waiter.serial <= serial) waiter.resolve(success);
                else pending.push(waiter);
            });
            this.saveWaiters = pending;
        }

        scheduleSaveLoop() {
            if (this.saveLoopRunning) return;
            this.saveLoopRunning = true;
            Promise.resolve().then(async () => {
                try {
                    while (this.saveCompletedSerial < this.saveRequestedSerial) {
                        const targetSerial = this.saveRequestedSerial;
                        const success = await this.writeLibrarySnapshot();
                        this.saveCompletedSerial = targetSerial;
                        this.resolveSaveWaiters(targetSerial, success);
                    }
                } finally {
                    this.saveLoopRunning = false;
                    if (this.saveCompletedSerial < this.saveRequestedSerial) this.scheduleSaveLoop();
                }
            }).catch((error) => {
                console.warn('[yuzuki-Memory] Vector library save queue failed.', error);
                const failedSerial = this.saveRequestedSerial;
                this.saveCompletedSerial = failedSerial;
                this.resolveSaveWaiters(failedSerial, false);
                this.saveLoopRunning = false;
            });
        }

        saveLibrary() {
            const serial = ++this.saveRequestedSerial;
            const result = new Promise((resolve) => {
                this.saveWaiters.push({ serial, resolve });
            });
            this.scheduleSaveLoop();
            return result;
        }

        async saveLibraryOrThrow(message = '向量目录保存失败') {
            if (await this.saveLibrary()) return true;
            const error = new Error(message);
            error.code = 'vector_catalog_save_failed';
            throw error;
        }

        isStorageBookName(value) {
            const normalized = String(value || '').trim().replace(/\.json$/i, '');
            return STORAGE_BOOK_NAMES.includes(normalized);
        }

        filterStorageBookNames(value) {
            if (Array.isArray(value)) return value.filter((name) => !this.isStorageBookName(name));
            if (value instanceof Set) return new Set([...value].filter((name) => !this.isStorageBookName(name)));
            return value;
        }

        markShieldedFunction(wrapper, source) {
            try {
                Object.defineProperty(wrapper, HELPER_API_SHIELD_KEY, { value: true, configurable: true });
                Object.defineProperty(wrapper, HELPER_API_SHIELD_SOURCE_KEY, { value: source, configurable: true });
            } catch (_error) {
                wrapper[HELPER_API_SHIELD_KEY] = true;
                wrapper[HELPER_API_SHIELD_SOURCE_KEY] = source;
            }
            return wrapper;
        }

        installFunctionShield(name, createWrapper) {
            const current = window[name];
            if (typeof current !== 'function' || current[HELPER_API_SHIELD_KEY]) return false;
            try {
                window[name] = this.markShieldedFunction(createWrapper(current), current);
                return window[name]?.[HELPER_API_SHIELD_KEY] === true;
            } catch (error) {
                console.warn(`[yuzuki-Memory] Failed to shield ${name} from storage vector book.`, error);
                return false;
            }
        }

        installStorageBookApiShield() {
            if (typeof window === 'undefined') return;
            const installedNames = this.installFunctionShield('getWorldbookNames', (original) => function yzmGetWorldbookNames(...args) {
                const result = original.apply(this, args);
                return YuzukiMemory.VectorStore?.filterStorageBookNames?.(result) || result;
            });
            const installedBook = this.installFunctionShield('getWorldbook', (original) => function yzmGetWorldbook(name, ...args) {
                if (YuzukiMemory.VectorStore?.isStorageBookName?.(name)) return [];
                return original.apply(this, [name, ...args]);
            });

            if (installedNames || installedBook) {
                console.info('[yuzuki-Memory] Hidden vector storage book from helper worldbook APIs.', {
                    names: STORAGE_BOOK_NAMES,
                    getWorldbookNames: window.getWorldbookNames?.[HELPER_API_SHIELD_KEY] === true,
                    getWorldbook: window.getWorldbook?.[HELPER_API_SHIELD_KEY] === true,
                });
            }

            if (this.helperApiShieldTimer) return;
            this.helperApiShieldTimer = window.setInterval(() => {
                this.installStorageBookApiShield();
            }, HELPER_API_SHIELD_POLL_MS);
        }

        hideStorageBookFromUI() {
            if (!document.getElementById('yzm-hide-vector-library')) {
                const style = document.createElement('style');
                style.id = 'yzm-hide-vector-library';
                style.textContent = STORAGE_BOOK_NAMES.flatMap((name) => [name, `${name}.json`]).map((name) => `
                    option[value="${name}"],
                    li[data-value="${name}"],
                    [data-name="${name}"],
                    [data-uid="${name}"] {
                        display: none !important;
                    }
                `).join('\n');
                document.head.appendChild(style);
            }

            const selector = [
                'option',
                'li[data-value]',
                '.select2-results__option',
                '.world_info_entry',
                '[data-name]',
                '[data-uid]',
            ].join(', ');
            const hideNode = (node) => {
                if (!node?.matches?.(selector)) return;
                const candidates = [
                    node.value,
                    node.getAttribute?.('value'),
                    node.getAttribute?.('data-value'),
                    node.getAttribute?.('data-name'),
                    node.getAttribute?.('data-uid'),
                    node.title,
                ];
                if (node.matches('option, li[data-value], .select2-results__option, .world_info_entry')) {
                    candidates.push(node.textContent);
                }
                if (!candidates.some((value) => this.isStorageBookName(value))) return;
                node.hidden = true;
                node.style?.setProperty?.('display', 'none', 'important');
            };
            const hideMatches = (root = document) => {
                hideNode(root);
                root?.querySelectorAll?.(selector).forEach(hideNode);
            };

            hideMatches();
            if (this.hideObserver || !document.body || typeof MutationObserver !== 'function') return;
            this.hideObserver = new MutationObserver((mutations) => {
                mutations.forEach((mutation) => {
                    mutation.addedNodes?.forEach?.((node) => hideMatches(node));
                });
            });
            this.hideObserver.observe(document.body, { childList: true, subtree: true });
        }

        getActiveBooks() {
            const metadata = this.getChatMetadataForActiveBooks();
            const activeBooks = Array.isArray(metadata?.[ACTIVE_BOOKS_KEY])
                ? metadata[ACTIVE_BOOKS_KEY]
                : (metadata?.[LEGACY_ACTIVE_BOOKS_KEY] || []);
            return [...new Set(Array.isArray(activeBooks)
                ? activeBooks.filter((id) => this.library[id] && this.isBookVisibleInSession(id))
                : [])];
        }

        setActiveBooks(bookIds) {
            const context = this.getContext();
            if (!context) return false;
            const metadata = this.getChatMetadataForWrite(context);
            if (!metadata) return false;
            metadata[ACTIVE_BOOKS_KEY] = [...new Set(Array.isArray(bookIds) ? bookIds : [])]
                .filter((id) => this.library[id] && this.isBookVisibleInSession(id));

            const storage = YuzukiMemory.Storage;
            if (storage?.captureChatSaveTarget && storage?.saveChatForTarget) {
                void storage.saveChatForTarget(storage.captureChatSaveTarget(context), { metadataOnly: true });
            } else if (typeof context.saveMetadata === 'function') {
                context.saveMetadata();
            } else if (typeof context.saveChat === 'function') {
                context.saveChat();
            } else if (typeof window.saveMetadataDebounced === 'function') {
                window.saveMetadataDebounced();
            } else if (typeof window.saveSettingsDebounced === 'function') {
                window.saveSettingsDebounced();
            }
            return true;
        }

        selectBook(bookId) {
            this.selectedBookId = this.library[bookId] ? bookId : '';
            return this.selectedBookId;
        }

        toggleActiveBook(bookId, isActive) {
            if (Boolean(isActive) && !this.isBookVisibleInSession(bookId)) return false;
            const activeBooks = this.getActiveBooks();
            const currentlyActive = activeBooks.includes(bookId);
            if (currentlyActive === Boolean(isActive)) return true;
            const nextBooks = isActive
                ? [...activeBooks, bookId]
                : activeBooks.filter((id) => id !== bookId);
            return this.setActiveBooks(nextBooks);
        }

        getBook(bookId = this.selectedBookId) {
            return this.library[bookId] || null;
        }

        getBookStats(book) {
            const total = Array.isArray(book?.chunks) ? book.chunks.length : 0;
            const done = Array.isArray(book?.vectorized) ? book.vectorized.filter(Boolean).length : 0;
            const dimension = this.getBookVectorDimension(book);
            const progress = total ? Math.round((done / total) * 100) : 0;
            const status = total === 0 ? 'pending' : (done >= total ? 'done' : (done > 0 ? 'running' : 'pending'));
            return { total, done, dimension, progress, status };
        }

        listBooks(options = {}) {
            const activeBooks = this.getActiveBooks();
            const activeOrder = new Map(activeBooks.map((id, index) => [id, index]));
            const sessionId = String(options.sessionId ?? this.getCurrentSessionId()).trim();
            const includeHidden = options.includeHidden === true;
            return Object.entries(this.library)
                .filter(([id]) => includeHidden || this.isBookVisibleInSession(id, sessionId))
                .map(([id, book]) => {
                const stats = this.getBookStats(book);
                return {
                    id,
                    name: book.name,
                    entries: stats.total,
                    vectorizedCount: stats.done,
                    dimension: stats.dimension,
                    progress: stats.progress,
                    status: this.vectorJobs.get(id)?.running ? 'running'
                        : this.vectorJobs.get(id)?.phase === 'failed' ? 'failed' : stats.status,
                    selected: id === this.selectedBookId,
                    active: activeBooks.includes(id),
                    kind: book.kind || '',
                    sessionId: book.sessionId || '',
                    ownerType: book.ownerType || '',
                    createTime: book.createTime,
                    updateTime: book.updateTime,
                };
            }).sort((a, b) => {
                if (a.active !== b.active) return a.active ? -1 : 1;
                if (a.active && b.active) {
                    return (activeOrder.get(a.id) ?? 0) - (activeOrder.get(b.id) ?? 0);
                }
                return b.updateTime - a.updateTime;
            });
        }

        async createBook(name = '未命名书籍') {
            const id = this.createId();
            this.library[id] = this.normalizeBook({ name, chunks: [] }, name);
            this.selectedBookId = id;
            await this.saveLibrary();
            return id;
        }

        async renameBook(bookId, name) {
            const book = this.library[bookId];
            const nextName = String(name || '').trim();
            if (!book || !nextName) return false;
            if (book.name === nextName) return true;
            book.name = nextName;
            book.autoName = false;
            book.updateTime = Date.now();
            await this.saveLibrary();
            return true;
        }

        async splitLongTextPart(text) {
            const source = String(text || '').trim();
            if (!source) return [];
            const splitter = YuzukiMemory.EmbeddingClient?.splitTextToTokenLimit;
            if (typeof splitter !== 'function') return [source];
            return splitter(source);
        }

        async normalizeChunksWithIndexMap(chunks) {
            const source = Array.isArray(chunks) ? chunks : [chunks];
            const normalized = [];
            const indexMap = [];
            for (let index = 0; index < source.length; index += 1) {
                const parts = (await this.splitLongTextPart(source[index])).filter(Boolean);
                indexMap[index] = parts.map((_part, offset) => normalized.length + offset);
                normalized.push(...parts);
            }
            return { chunks: normalized, indexMap };
        }

        async normalizeChunks(chunks) {
            return (await this.normalizeChunksWithIndexMap(chunks)).chunks;
        }

        areChunksEqual(left, right) {
            if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
            return left.every((chunk, index) => chunk === right[index]);
        }

        buildPreservedVectorState(oldBook, nextChunks) {
            const previous = new Map();
            if (oldBook && Array.isArray(oldBook.chunks)) {
                oldBook.chunks.forEach((chunk, index) => {
                    const vector = oldBook.vectors?.[index] || null;
                    const rawHash = oldBook.vectorHashes?.[index];
                    const hash = rawHash === null || rawHash === undefined || rawHash === '' ? null : Number(rawHash);
                    const reusable = oldBook.vectorized?.[index]
                        && (this.isVectorReference(vector) || (oldBook.vectorScope && hash !== null && Number.isFinite(hash)));
                    if (reusable && !previous.has(chunk)) previous.set(chunk, { vector, hash });
                });
            }
            return {
                vectors: nextChunks.map((chunk) => previous.get(chunk)?.vector || null),
                vectorized: nextChunks.map((chunk) => previous.has(chunk)),
                vectorHashes: nextChunks.map((chunk) => previous.get(chunk)?.hash ?? null),
                vectorScope: String(oldBook?.vectorScope || ''),
                vectorDimension: Math.max(0, Number.parseInt(oldBook?.vectorDimension, 10) || 0),
            };
        }

        async splitText(text, separator = DEFAULT_SEPARATOR) {
            const source = String(text || '');
            const parts = separator === '\\n' || separator === '\n'
                ? source.split(/\n+/)
                : source.split(separator);
            return this.normalizeChunks(parts);
        }

        async setBookChunks(bookId, chunks) {
            const book = this.library[bookId];
            if (!book) return false;
            const nextChunks = await this.normalizeChunks(chunks);
            if (this.areChunksEqual(book.chunks, nextChunks)) return true;
            const preserved = this.buildPreservedVectorState(book, nextChunks);
            book.chunks = nextChunks;
            Object.assign(book, preserved);
            book.updateTime = Date.now();
            await this.saveLibrary();
            return true;
        }

        async importBook(file, customName = '') {
            const text = await this.readFile(file);
            const chunks = await this.splitText(text);
            const name = String(customName || file?.name || '未命名书籍').replace(/\.[^.]+$/, '').trim() || '未命名书籍';
            const id = this.createId();
            this.library[id] = this.normalizeBook({ name, chunks }, name);
            this.selectedBookId = id;
            await this.saveLibrary();
            return { success: true, bookId: id, count: chunks.length };
        }

        async syncSummaryToBook(chunks, sessionId = 'default', bookName = '') {
            await this.whenReady();
            const filteredChunks = typeof YuzukiMemory.TaskRunner?.filterContentByTags === 'function'
                ? (Array.isArray(chunks) ? chunks : [chunks]).map((chunk) => YuzukiMemory.TaskRunner.filterContentByTags(chunk)).filter(Boolean)
                : chunks;
            const normalizedChunks = await this.normalizeChunks(filteredChunks);
            const normalizedSessionId = String(sessionId || 'default');
            const id = this.findSessionBookId(BOOK_KIND_SUMMARY, normalizedSessionId)
                || `yzm_summary_book_${normalizedSessionId.replace(/[^\w-]/g, '_')}`;
            // Synchronization can replace the book object. Serialize it with index
            // writes so an in-flight embedding cannot finish on a detached book.
            return this.enqueueVectorTask(id, () => this.runSyncSummaryToBook(
                id, normalizedChunks, normalizedSessionId, bookName
            ));
        }

        async runSyncSummaryToBook(id, normalizedChunks, normalizedSessionId, bookName) {
            const oldBook = this.library[id];
            if (!normalizedChunks.length) {
                if (!oldBook) return { success: true, bookId: id, count: 0, unchanged: true, removed: false };
                await this.deleteBook(id);
                return { success: true, bookId: id, count: 0, removed: true };
            }

            const normalizedName = this.getManagedBookName(
                BOOK_KIND_SUMMARY,
                String(bookName || '').trim() || '当前会话'
            ) || '当前会话 - 记忆总结';
            const oldName = String(oldBook?.name || '').trim();
            const autoName = oldBook ? oldBook.autoName !== false : true;
            const nextName = autoName ? normalizedName : (oldName || normalizedName);
            const unchanged = oldBook
                && oldBook.name === nextName
                && oldBook.kind === BOOK_KIND_SUMMARY
                && oldBook.sessionId === normalizedSessionId
                && this.areChunksEqual(oldBook.chunks, normalizedChunks);
            if (unchanged) {
                this.selectedBookId = id;
                this.toggleActiveBook(id, true);
                return { success: true, bookId: id, count: normalizedChunks.length, unchanged: true };
            }
            const preserved = this.buildPreservedVectorState(oldBook, normalizedChunks);

            this.library[id] = this.normalizeBook({
                name: nextName,
                kind: BOOK_KIND_SUMMARY,
                autoName,
                ownerType: BOOK_OWNER_SESSION,
                owner: this.getSessionOwner(normalizedSessionId),
                sessionId: normalizedSessionId,
                chunks: normalizedChunks,
                ...preserved,
                createTime: oldBook?.createTime || Date.now(),
                updateTime: Date.now(),
            }, nextName);
            this.selectedBookId = id;
            // A reload may resync older chat metadata. Completion belongs to the
            // stored text hashes, not only the flags in the previous catalog.
            await this.reconcileExternalVectorStates([id]);
            if (!await this.saveLibrary()) return { success: false, bookId: id, error: '总结向量书未能保存到向量目录' };
            this.toggleActiveBook(id, true);
            return { success: true, bookId: id, count: normalizedChunks.length };
        }

        getCharacterProfileBookId(sessionId = 'default') {
            return `yzm_character_book_${String(sessionId || 'default').replace(/[^\w-]/g, '_')}`;
        }

        isCharacterProfileBook(bookId) {
            const book = this.library[bookId];
            return this.isSessionOwnedBook(bookId, book)
                && this.getBookKind(bookId, book) === BOOK_KIND_CHARACTER_PROFILE;
        }

        getItemTrackingBookId(sessionId = 'default') {
            return `yzm_item_tracking_book_${String(sessionId || 'default').replace(/[^\w-]/g, '_')}`;
        }

        isItemTrackingBook(bookId) {
            const book = this.library[bookId];
            return this.isSessionOwnedBook(bookId, book)
                && this.getBookKind(bookId, book) === BOOK_KIND_ITEM_TRACKING;
        }

        getWorldSettingBookId(sessionId = 'default') {
            return `yzm_world_setting_book_${String(sessionId || 'default').replace(/[^\w-]/g, '_')}`;
        }

        isWorldSettingBook(bookId) {
            const book = this.library[bookId];
            return this.isSessionOwnedBook(bookId, book)
                && this.getBookKind(bookId, book) === BOOK_KIND_WORLD_SETTING;
        }

        isManagedTableVectorBook(bookId) {
            return this.isCharacterProfileBook(bookId)
                || this.isItemTrackingBook(bookId)
                || this.isWorldSettingBook(bookId);
        }

        getManagedBookName(kind, bookName) {
            const baseName = String(bookName || '').trim();
            if (!baseName) return '';
            if (kind === BOOK_KIND_SUMMARY) {
                return /\s*[-·]\s*记忆总结\s*$/.test(baseName)
                    ? baseName
                    : `${baseName} - 记忆总结`;
            }
            const suffix = {
                [BOOK_KIND_CHARACTER_PROFILE]: '角色档案',
                [BOOK_KIND_ITEM_TRACKING]: '物品追踪',
                [BOOK_KIND_WORLD_SETTING]: '世界设定',
            }[kind];
            return suffix ? `${baseName} · ${suffix}` : '';
        }

        async syncManagedBookNames(sessionId = 'default', bookName = '') {
            const normalizedSessionId = String(sessionId || 'default');
            const normalizedName = String(bookName || '').trim();
            if (!normalizedName) return { success: false, changed: 0, error: '会话名称为空' };

            let changed = 0;
            const now = Date.now();
            Object.entries(this.library).forEach(([bookId, book]) => {
                if (!book || !this.isSessionOwnedBook(bookId, book) || String(book.sessionId || '') !== normalizedSessionId || book.autoName === false) return;
                let kind = book.kind;
                if (kind !== BOOK_KIND_SUMMARY) {
                    if (this.isCharacterProfileBook(bookId)) kind = BOOK_KIND_CHARACTER_PROFILE;
                    else if (this.isItemTrackingBook(bookId)) kind = BOOK_KIND_ITEM_TRACKING;
                    else if (this.isWorldSettingBook(bookId)) kind = BOOK_KIND_WORLD_SETTING;
                }
                const expectedName = this.getManagedBookName(kind, normalizedName);
                if (!expectedName || book.name === expectedName) return;
                book.name = expectedName;
                book.updateTime = now;
                changed += 1;
            });

            if (changed) await this.saveLibrary();
            return { success: true, changed, sessionId: normalizedSessionId, name: normalizedName };
        }

        getActiveBooksByKind(kind = '') {
            const expected = String(kind || '').trim();
            return this.getActiveBooks().filter((bookId) => {
                const book = this.library[bookId];
                if (!book) return false;
                if (expected === BOOK_KIND_CHARACTER_PROFILE) return this.isCharacterProfileBook(bookId);
                if (expected === BOOK_KIND_ITEM_TRACKING) return this.isItemTrackingBook(bookId);
                if (expected === BOOK_KIND_WORLD_SETTING) return this.isWorldSettingBook(bookId);
                if (!expected) return !this.isManagedTableVectorBook(bookId);
                return book.kind === expected;
            });
        }

        async syncCharacterProfilesToBook(chunks, sessionId = 'default', bookName = '') {
            const filteredChunks = typeof YuzukiMemory.TaskRunner?.filterContentByTags === 'function'
                ? (Array.isArray(chunks) ? chunks : [chunks]).map((chunk) => YuzukiMemory.TaskRunner.filterContentByTags(chunk)).filter(Boolean)
                : chunks;
            const normalizedChunks = await this.normalizeChunks(filteredChunks);
            const normalizedSessionId = String(sessionId || 'default');
            const id = this.findSessionBookId(BOOK_KIND_CHARACTER_PROFILE, normalizedSessionId)
                || this.getCharacterProfileBookId(normalizedSessionId);
            const oldBook = this.library[id];
            if (!normalizedChunks.length) {
                if (!oldBook) return { success: true, bookId: id, count: 0, unchanged: true, removed: false };
                await this.deleteBook(id);
                return { success: true, bookId: id, count: 0, removed: true };
            }
            const normalizedName = String(bookName || '').trim() || '当前会话角色档案';
            const autoName = oldBook ? oldBook.autoName !== false : true;
            const nextName = autoName ? normalizedName : String(oldBook?.name || normalizedName);
            const unchanged = oldBook
                && oldBook.name === nextName
                && oldBook.kind === BOOK_KIND_CHARACTER_PROFILE
                && oldBook.sessionId === normalizedSessionId
                && this.areChunksEqual(oldBook.chunks, normalizedChunks);
            if (unchanged) {
                this.selectedBookId = id;
                this.toggleActiveBook(id, true);
                return { success: true, bookId: id, count: normalizedChunks.length, unchanged: true };
            }
            const preserved = this.buildPreservedVectorState(oldBook, normalizedChunks);

            this.library[id] = this.normalizeBook({
                name: nextName,
                kind: BOOK_KIND_CHARACTER_PROFILE,
                autoName,
                ownerType: BOOK_OWNER_SESSION,
                owner: this.getSessionOwner(normalizedSessionId),
                sessionId: normalizedSessionId,
                chunks: normalizedChunks,
                ...preserved,
                createTime: oldBook?.createTime || Date.now(),
                updateTime: Date.now(),
            }, normalizedName);
            this.selectedBookId = id;
            await this.saveLibrary();
            this.toggleActiveBook(id, true);
            return { success: true, bookId: id, count: normalizedChunks.length };
        }

        async syncItemTrackingToBook(chunks, sessionId = 'default', bookName = '') {
            const filteredChunks = typeof YuzukiMemory.TaskRunner?.filterContentByTags === 'function'
                ? (Array.isArray(chunks) ? chunks : [chunks]).map((chunk) => YuzukiMemory.TaskRunner.filterContentByTags(chunk)).filter(Boolean)
                : chunks;
            const normalizedChunks = await this.normalizeChunks(filteredChunks);
            const normalizedSessionId = String(sessionId || 'default');
            const id = this.findSessionBookId(BOOK_KIND_ITEM_TRACKING, normalizedSessionId)
                || this.getItemTrackingBookId(normalizedSessionId);
            const oldBook = this.library[id];
            if (!normalizedChunks.length) {
                if (!oldBook) return { success: true, bookId: id, count: 0, unchanged: true, removed: false };
                await this.deleteBook(id);
                return { success: true, bookId: id, count: 0, removed: true };
            }
            const normalizedName = String(bookName || '').trim() || '当前会话物品追踪';
            const autoName = oldBook ? oldBook.autoName !== false : true;
            const nextName = autoName ? normalizedName : String(oldBook?.name || normalizedName);
            const unchanged = oldBook
                && oldBook.name === nextName
                && oldBook.kind === BOOK_KIND_ITEM_TRACKING
                && oldBook.sessionId === normalizedSessionId
                && this.areChunksEqual(oldBook.chunks, normalizedChunks);
            if (unchanged) {
                this.selectedBookId = id;
                this.toggleActiveBook(id, true);
                return { success: true, bookId: id, count: normalizedChunks.length, unchanged: true };
            }
            const preserved = this.buildPreservedVectorState(oldBook, normalizedChunks);

            this.library[id] = this.normalizeBook({
                name: nextName,
                kind: BOOK_KIND_ITEM_TRACKING,
                autoName,
                ownerType: BOOK_OWNER_SESSION,
                owner: this.getSessionOwner(normalizedSessionId),
                sessionId: normalizedSessionId,
                chunks: normalizedChunks,
                ...preserved,
                createTime: oldBook?.createTime || Date.now(),
                updateTime: Date.now(),
            }, nextName);
            this.selectedBookId = id;
            await this.saveLibrary();
            this.toggleActiveBook(id, true);
            return { success: true, bookId: id, count: normalizedChunks.length };
        }

        async syncWorldSettingsToBook(chunks, sessionId = 'default', bookName = '') {
            const filteredChunks = typeof YuzukiMemory.TaskRunner?.filterContentByTags === 'function'
                ? (Array.isArray(chunks) ? chunks : [chunks]).map((chunk) => YuzukiMemory.TaskRunner.filterContentByTags(chunk)).filter(Boolean)
                : chunks;
            const normalizedChunks = await this.normalizeChunks(filteredChunks);
            const normalizedSessionId = String(sessionId || 'default');
            const id = this.findSessionBookId(BOOK_KIND_WORLD_SETTING, normalizedSessionId)
                || this.getWorldSettingBookId(normalizedSessionId);
            const oldBook = this.library[id];
            if (!normalizedChunks.length) {
                if (!oldBook) return { success: true, bookId: id, count: 0, unchanged: true, removed: false };
                await this.deleteBook(id);
                return { success: true, bookId: id, count: 0, removed: true };
            }
            const normalizedName = String(bookName || '').trim() || '当前会话世界设定';
            const autoName = oldBook ? oldBook.autoName !== false : true;
            const nextName = autoName ? normalizedName : String(oldBook?.name || normalizedName);
            const unchanged = oldBook
                && oldBook.name === nextName
                && oldBook.kind === BOOK_KIND_WORLD_SETTING
                && oldBook.sessionId === normalizedSessionId
                && this.areChunksEqual(oldBook.chunks, normalizedChunks);
            if (unchanged) {
                this.selectedBookId = id;
                this.toggleActiveBook(id, true);
                return { success: true, bookId: id, count: normalizedChunks.length, unchanged: true };
            }
            const preserved = this.buildPreservedVectorState(oldBook, normalizedChunks);

            this.library[id] = this.normalizeBook({
                name: nextName,
                kind: BOOK_KIND_WORLD_SETTING,
                autoName,
                ownerType: BOOK_OWNER_SESSION,
                owner: this.getSessionOwner(normalizedSessionId),
                sessionId: normalizedSessionId,
                chunks: normalizedChunks,
                ...preserved,
                createTime: oldBook?.createTime || Date.now(),
                updateTime: Date.now(),
            }, nextName);
            this.selectedBookId = id;
            await this.saveLibrary();
            this.toggleActiveBook(id, true);
            return { success: true, bookId: id, count: normalizedChunks.length };
        }

        hashText(text) {
            const source = String(text || '');
            let hash = 0;
            for (let index = 0; index < source.length; index += 1) {
                hash = ((hash << 5) - hash) + source.charCodeAt(index);
                hash |= 0;
            }
            return `${source.length}_${hash.toString(36)}`;
        }

        async getEmbedding(text, options = {}) {
            const source = String(text || '').trim();
            if (!source) throw new Error('向量化文本为空');
            const settings = YuzukiMemory.EmbeddingClient?.loadSettings?.() || {};
            const cacheNamespace = [
                settings.provider,
                settings.baseUrl,
                settings.model,
                YuzukiMemory.EmbeddingClient?.inputTokenLimit || 8192,
                options.keepEnd === true ? 'tail' : 'head',
            ].map((value) => String(value || '')).join('|');
            const cacheKey = `${cacheNamespace}|${this.hashText(source)}`;
            if (this.vectorCache.has(cacheKey)) {
                const cached = this.vectorCache.get(cacheKey);
                this.vectorCache.delete(cacheKey);
                this.vectorCache.set(cacheKey, cached);
                return cached;
            }
            if (this.pendingEmbeddings.has(cacheKey)) return this.pendingEmbeddings.get(cacheKey);
            const request = YuzukiMemory.EmbeddingClient.embed(source, null, { keepEnd: options.keepEnd === true });
            this.pendingEmbeddings.set(cacheKey, request);
            try {
                const vector = await request;
                this.vectorCache.set(cacheKey, vector);
                while (this.vectorCache.size > MAX_QUERY_VECTOR_CACHE_ENTRIES) {
                    const oldestKey = this.vectorCache.keys().next().value;
                    if (oldestKey === undefined) break;
                    this.vectorCache.delete(oldestKey);
                }
                return vector;
            } finally {
                this.pendingEmbeddings.delete(cacheKey);
            }
        }

        enqueueVectorTask(bookId, taskFactory) {
            const queueKey = String(bookId || '');
            const previous = this.vectorizeQueues.get(queueKey) || Promise.resolve();
            const task = previous
                .catch(() => undefined)
                .then(taskFactory);
            const tracked = task.finally(() => {
                if (this.vectorizeQueues.get(queueKey) === tracked) this.vectorizeQueues.delete(queueKey);
            });
            this.vectorizeQueues.set(queueKey, tracked);
            return tracked;
        }

        vectorizeBook(bookId = this.selectedBookId, progressCallback = null, options = {}) {
            const queueKey = String(bookId || '');
            return this.enqueueVectorTask(
                queueKey,
                () => this.runVectorizeBook(queueKey, progressCallback, options)
            );
        }

        async vectorizeBookChunks(bookId, chunks, progressCallback = null, options = {}) {
            await this.whenReady();
            const book = this.getBook(bookId);
            if (!book) throw new Error('向量书不存在');

            const normalizedBookChunks = await this.normalizeChunks(book.chunks);
            if (!this.areChunksEqual(book.chunks, normalizedBookChunks)) {
                await this.setBookChunks(bookId, normalizedBookChunks);
            }
            const targetChunks = new Set(await this.normalizeChunks(chunks));
            const segmentIndexes = (Array.isArray(book.chunks) ? book.chunks : [])
                .map((chunk, index) => targetChunks.has(chunk) ? index : -1)
                .filter((index) => index >= 0);
            if (!segmentIndexes.length) {
                return { success: true, count: 0, errors: 0, matched: 0, done: 0, pending: 0 };
            }

            const result = await this.vectorizeBook(bookId, progressCallback, {
                ...options,
                segmentIndexes,
            });
            const updatedBook = this.getBook(bookId);
            const done = segmentIndexes.filter((index) => updatedBook?.vectorized?.[index] === true).length;
            return {
                ...result,
                matched: segmentIndexes.length,
                done,
                pending: Math.max(0, segmentIndexes.length - done),
            };
        }

        updateBookChunk(bookId, chunkIndex, text, progressCallback = null) {
            const queueKey = String(bookId || '');
            return this.enqueueVectorTask(
                queueKey,
                () => this.runUpdateBookChunk(queueKey, chunkIndex, text, progressCallback)
            );
        }

        async runUpdateBookChunk(bookId, chunkIndex, text, progressCallback = null) {
            await this.whenReady();
            const book = this.library[bookId];
            const index = Number.parseInt(chunkIndex, 10);
            if (!book) throw new Error('向量书不存在');
            if (!Number.isFinite(index) || index < 0 || index >= book.chunks.length) {
                throw new Error('要编辑的分段不存在');
            }

            const normalizedChunks = await this.normalizeChunks([text]);
            if (!normalizedChunks.length) throw new Error('分段内容不能为空');
            if (normalizedChunks.length !== 1) {
                throw new Error(`单个分段不能超过约 ${YuzukiMemory.EmbeddingClient?.inputTokenBudget || 7600} Token 的安全预算，请在整书编辑中拆分后保存`);
            }

            const nextText = normalizedChunks[0];
            if (book.chunks[index] === nextText) {
                return { success: true, saved: true, changed: false, count: 0, errors: 0, index };
            }

            const previousState = {
                chunk: book.chunks[index],
                vector: book.vectors?.[index] || null,
                vectorized: Boolean(book.vectorized?.[index]),
                vectorHash: book.vectorHashes?.[index] ?? null,
                updateTime: book.updateTime,
            };
            book.chunks[index] = nextText;
            if (!Array.isArray(book.vectors)) book.vectors = book.chunks.map(() => null);
            if (!Array.isArray(book.vectorized)) book.vectorized = book.chunks.map(() => false);
            if (!Array.isArray(book.vectorHashes)) book.vectorHashes = book.chunks.map(() => null);
            book.vectors[index] = null;
            book.vectorized[index] = false;
            book.vectorHashes[index] = null;
            book.updateTime = Date.now();
            const saved = await this.saveLibrary();
            if (!saved) {
                book.chunks[index] = previousState.chunk;
                book.vectors[index] = previousState.vector;
                book.vectorized[index] = previousState.vectorized;
                book.vectorHashes[index] = previousState.vectorHash;
                book.updateTime = previousState.updateTime;
                throw new Error('分段保存失败，请稍后重试');
            }

            try {
                const result = await this.runVectorizeBook(bookId, progressCallback, { segmentIndexes: [index] });
                return { ...result, saved: true, changed: true, index };
            } catch (error) {
                if (error && typeof error === 'object') error.vectorSegmentSaved = true;
                throw error;
            }
        }

        getVectorJob(bookId = this.selectedBookId) {
            const job = this.vectorJobs.get(bookId);
            return job ? { ...job } : null;
        }

        reportVectorProgress(bookId, progressCallback, update = {}) {
            const job = this.vectorJobs.get(bookId);
            if (!job) return;
            Object.assign(job, update);
            const stats = this.getBookStats(this.getBook(bookId));
            job.done = stats.done;
            job.total = stats.total;
            try {
                progressCallback?.(stats.done, stats.total, { ...job });
            } catch (error) {
                console.warn('[yuzuki-Memory] Vector progress callback failed.', error);
            }
        }

        async runVectorizeBook(bookId, progressCallback = null, options = {}) {
            this.vectorJobs.set(bookId, { running: true, phase: 'preparing', error: '', retries: 0 });
            this.reportVectorProgress(bookId, progressCallback);
            try {
                const result = await this.performVectorizeBook(bookId, progressCallback, options);
                this.reportVectorProgress(bookId, progressCallback, {
                    running: false, phase: result.errors ? 'failed' : 'done', error: result.error || '',
                });
                return result;
            } catch (error) {
                this.reportVectorProgress(bookId, progressCallback, {
                    running: false, phase: 'failed', error: String(error?.message || error),
                });
                throw error;
            }
        }

        async performVectorizeBook(bookId, progressCallback = null, options = {}) {
            await this.whenReady();
            const book = this.library[bookId];
            if (!book) throw new Error('向量书不存在');
            const force = options && typeof options === 'object' && options.force === true;
            const requestedSegmentIndexes = Array.isArray(options?.segmentIndexes)
                ? options.segmentIndexes
                    .map((index) => Number.parseInt(index, 10))
                    .filter((index) => Number.isFinite(index) && index >= 0)
                : null;
            const normalization = await this.normalizeChunksWithIndexMap(book.chunks);
            const normalizedChunks = normalization.chunks;
            const segmentIndexes = requestedSegmentIndexes
                ? new Set(requestedSegmentIndexes.flatMap((index) => normalization.indexMap[index] || []))
                : null;
            if (!this.areChunksEqual(book.chunks, normalizedChunks)) await this.setBookChunks(bookId, normalizedChunks);
            const settings = YuzukiMemory.EmbeddingClient.loadSettings();
            const previousScope = String(book.vectorScope || '');
            const vectorHashes = this.computeBookVectorHashes(book.chunks);
            const expectedHashes = new Set(vectorHashes);
            book.vectorHashes = vectorHashes;
            if (!Array.isArray(book.vectors)) book.vectors = book.chunks.map(() => null);

            const storedDimension = Math.max(0, Number.parseInt(book.vectorDimension, 10) || 0);
            const storedScopeForCurrentSettings = this.getVectorScope(storedDimension, settings);
            const canReuseStoredDimension = storedDimension > 0
                && previousScope
                && previousScope === storedScopeForCurrentSettings;
            let dimension = canReuseStoredDimension ? storedDimension : 0;
            let scope = canReuseStoredDimension ? storedScopeForCurrentSettings : '';
            let savedHashes = new Set();
            let backendInitialized = false;
            let storageMode = this.vectorBackendState === 'unavailable' ? 'local' : 'backend';

            const initializeLocalStorage = async () => {
                storageMode = 'local';
                savedHashes = new Set((await this.listLocalVectorHashes(bookId, scope)).map(Number));
                if (force) {
                    await this.deleteLocalVectorHashes(bookId, scope, [...savedHashes]);
                    savedHashes.clear();
                }
                const staleHashes = [...savedHashes].filter((hash) => !expectedHashes.has(hash));
                if (staleHashes.length) {
                    await this.deleteLocalVectorHashes(bookId, scope, staleHashes);
                    staleHashes.forEach((hash) => savedHashes.delete(hash));
                }
                book.vectorScope = scope;
                book.vectorDimension = dimension;
                book.vectorized = book.chunks.map((_chunk, index) => savedHashes.has(vectorHashes[index]));
                book.vectors = book.chunks.map(() => null);
                backendInitialized = true;
            };

            const initializeBackend = async (nextDimension) => {
                if (backendInitialized) return;
                dimension = Math.max(0, Number.parseInt(nextDimension, 10) || 0);
                scope = this.getVectorScope(dimension, settings);
                if (!scope) throw new Error('Embedding 向量维度为空');
                if (this.vectorBackendState === 'unavailable') {
                    await initializeLocalStorage();
                    return;
                }
                try {
                    savedHashes = new Set((await this.listBackendHashes(bookId, scope)).map(Number));
                } catch (error) {
                    if (!this.markVectorBackendUnavailable(error)) throw error;
                    await initializeLocalStorage();
                    return;
                }
                if (force && savedHashes.size) {
                    await this.deleteBackendHashes(bookId, scope, [...savedHashes]);
                    savedHashes.clear();
                }
                const staleHashes = [...savedHashes].filter((hash) => !expectedHashes.has(hash));
                if (staleHashes.length) {
                    await this.deleteBackendHashes(bookId, scope, staleHashes);
                    staleHashes.forEach((hash) => savedHashes.delete(hash));
                }
                book.vectorScope = scope;
                book.vectorDimension = dimension;
                book.vectorized = book.chunks.map((_chunk, index) => savedHashes.has(vectorHashes[index]));
                book.vectorized.forEach((isSaved, index) => {
                    if (isSaved) book.vectors[index] = null;
                });
                backendInitialized = true;
            };

            if (scope) await initializeBackend(dimension);

            const pendingByHash = new Map();
            book.chunks.forEach((chunk, index) => {
                if (segmentIndexes && !segmentIndexes.has(index)) return;
                const hash = vectorHashes[index];
                if ((force || !savedHashes.has(hash)) && !pendingByHash.has(hash)) {
                    pendingByHash.set(hash, { chunk, index, hash });
                }
            });
            const pending = [...pendingByHash.values()];
            if (!pending.length) {
                book.updateTime = Date.now();
                await this.saveLibraryOrThrow('已有向量的完成状态未能保存到向量目录');
                return { success: true, count: 0, errors: 0, storage: storageMode };
            }

            let success = 0;
            let errors = 0;
            let firstError = '';
            let batchSize = VECTOR_BACKEND_BATCH_SIZE;
            let retryAttempt = 0;
            let nextCheckpoint = 50;
            let indexIdentitySaved = false;
            for (let cursor = 0; cursor < pending.length;) {
                const batchStart = cursor;
                const batch = [];
                let batchChars = 0;
                while (cursor < pending.length && batch.length < batchSize) {
                    const item = pending[cursor];
                    const length = String(item.chunk || '').length;
                    if (batch.length && batchChars + length > MAX_VECTOR_BATCH_CHARS) break;
                    batch.push(item);
                    batchChars += length;
                    cursor += 1;
                }
                try {
                    this.reportVectorProgress(bookId, progressCallback, { phase: 'requesting' });
                    const vectors = await YuzukiMemory.EmbeddingClient.embed(batch.map((item) => item.chunk));
                    const firstVector = vectors.find((vector) => this.isRuntimeVector(vector));
                    if (!backendInitialized) await initializeBackend(firstVector?.length || 0);

                    const newItems = [];
                    batch.forEach((item, offset) => {
                        const vector = vectors[offset];
                        if (!this.isRuntimeVector(vector)) {
                            throw new Error(`Embedding API 未返回有效向量（批次第 ${offset + 1} 条）`);
                        }
                        if (vector.length !== dimension) {
                            throw new Error(`Embedding 向量维度不一致：当前索引 ${dimension} 维，API 返回 ${vector.length} 维`);
                        }
                        if (!savedHashes.has(item.hash)) newItems.push({ ...item, vector });
                    });
                    if (newItems.length) {
                        // Persist the lookup identity before writing the first batch. A reload
                        // can then recover completed hashes even before the next checkpoint.
                        if (!indexIdentitySaved) {
                            await this.saveLibraryOrThrow('向量索引定位信息未能保存到向量目录，已停止写入索引');
                            indexIdentitySaved = true;
                        }
                        if (storageMode === 'backend') {
                            await this.insertBackendVectors(bookId, scope, newItems);
                            newItems.forEach((item) => savedHashes.add(item.hash));
                        } else {
                            await this.insertLocalVectors(bookId, scope, newItems);
                            newItems.forEach((item) => savedHashes.add(item.hash));
                        }
                        success += newItems.length;
                    }
                    book.vectorized = book.chunks.map((_chunk, index) => savedHashes.has(vectorHashes[index]));
                    book.vectors = book.chunks.map(() => null);
                    retryAttempt = 0;
                    this.reportVectorProgress(bookId, progressCallback, { phase: 'requesting', retries: 0 });
                    if (success >= nextCheckpoint) {
                        book.updateTime = Date.now();
                        if (!await this.saveLibrary()) {
                            console.warn('[yuzuki-Memory] Vector progress checkpoint was not persisted; final save will retry.');
                        }
                        nextCheckpoint += 50;
                    }
                    await this.yieldToMainThread();
                } catch (error) {
                    if (error?.code === 'vector_catalog_save_failed') throw error;
                    const message = String(error?.message || error || '');
                    const transient = error?.code === 'embedding_network_error'
                        || error?.status === 429 || [500, 502, 503, 504].includes(error?.status);
                    if (transient && retryAttempt < 2) {
                        retryAttempt += 1;
                        if (error?.status === 429) batchSize = Math.max(1, Math.floor(batchSize / 2));
                        cursor = batchStart;
                        this.reportVectorProgress(bookId, progressCallback, { phase: 'retrying', retries: retryAttempt });
                        await new Promise((resolve) => window.setTimeout(resolve, retryAttempt * 1500));
                        continue;
                    }
                    // 持续断连/限流或确定性错误时停止，保留已成功的索引供下次续传。
                    errors += pending.length - batchStart;
                    if (!firstError) firstError = message || '向量化批次失败';
                    console.warn('[yuzuki-Memory] Vectorize batch failed.', error);
                    break;
                }
            }
            book.updateTime = Date.now();
            await this.saveLibraryOrThrow('向量化已写入索引，但完成状态未能保存到向量目录');

            if (storageMode === 'backend' && success > 0 && previousScope && previousScope !== scope) {
                try {
                    const previousScopeHashes = await this.listBackendHashes(bookId, previousScope);
                    await this.deleteBackendHashes(bookId, previousScope, previousScopeHashes);
                } catch (error) {
                    console.warn('[yuzuki-Memory] Failed to clean the previous vector model scope.', error);
                }
            }
            if (storageMode === 'local' && success > 0 && previousScope && previousScope !== scope) {
                try {
                    await this.purgeLocalBook(bookId, previousScope);
                } catch (error) {
                    console.warn('[yuzuki-Memory] Failed to clean the previous IndexedDB vector scope.', error);
                }
            }
            if (storageMode === 'backend' && errors === 0) {
                try {
                    await this.purgeLocalBook(bookId);
                } catch (error) {
                    console.warn('[yuzuki-Memory] Failed to clean the obsolete IndexedDB vector collection.', error);
                }
            }
            if (errors > 0 && success === 0) {
                throw new Error(firstError || `向量化失败：${errors} 条分段均未建立索引`);
            }
            return { success: true, count: success, errors, error: firstError, storage: storageMode };
        }

        searchEntityBoost(query, text) {
            const source = String(text || '');
            const pattern = /(?:姓名|名字|角色|Name|地点|位置|场景|Location|Place|物品|道具|装备|Item|Object|组织|势力|Organization|Group|设定|概念|Concept)[:：]\s*([^\s\n，,。.;；]+)/ig;
            let match;
            while ((match = pattern.exec(source)) !== null) {
                const entity = String(match[1] || '').trim();
                if (entity.length > 1 && query.includes(entity)) return 0.15;
            }
            if (query.length < 15 && source.includes(query)) return 0.15;
            return 0;
        }

        getBookVectorDimension(book) {
            const storedDimension = Math.max(0, Number.parseInt(book?.vectorDimension, 10) || 0);
            if (storedDimension) return storedDimension;
            if (!Array.isArray(book?.vectors)) return 0;
            const vector = book.vectors.find((item) => this.isVectorReference(item));
            return this.getVectorDimensionFromReference(vector);
        }

        async search(query, allowedBookIds = null, options = {}) {
            await this.whenReady();
            let pluginSettings = {};
            try {
                pluginSettings = YuzukiMemory.GlobalSettings?.get?.('yzm_memory_global_plugin_settings', {})
                    ?? JSON.parse(localStorage.getItem('yzm_memory_global_plugin_settings') || '{}');
            } catch (_error) {
                pluginSettings = {};
            }
            if (pluginSettings?.injectVectorMemory !== true && options.ignoreInjectionSetting !== true) {
                console.info('[yuzuki-Memory Vector] 搜索跳过：注入向量记忆未启用');
                return [];
            }
            const settings = YuzukiMemory.EmbeddingClient.loadSettings();
            const rerankSettings = YuzukiMemory.RerankClient?.loadSettings?.() || { enabled: false };
            const rawQuery = String(query || '').trim();
            const sourceQuery = typeof YuzukiMemory.TaskRunner?.filterContentByTags === 'function'
                ? YuzukiMemory.TaskRunner.filterContentByTags(rawQuery).trim()
                : rawQuery;
            if (!sourceQuery) {
                console.info('[yuzuki-Memory Vector] 搜索跳过：查询文本为空');
                return [];
            }
            const bookIds = Array.isArray(allowedBookIds) ? allowedBookIds : this.getActiveBooks();
            if (!bookIds.length) {
                console.info('[yuzuki-Memory Vector] 搜索跳过：当前会话没有绑定向量书');
                return [];
            }
            const pendingUpdates = bookIds.map((bookId) => this.vectorizeQueues.get(String(bookId || ''))).filter(Boolean);
            if (pendingUpdates.length) await Promise.allSettled(pendingUpdates);
            const queryVector = await this.getEmbedding(sourceQuery, { keepEnd: true });
            const queryDimension = this.isRuntimeVector(queryVector) ? queryVector.length : 0;
            if (!queryDimension) {
                console.warn('[yuzuki-Memory Vector] 搜索跳过：查询向量维度为空');
                return [];
            }
            const matchedBookIds = [];
            const mismatchedBooks = [];
            const emptyBooks = [];
            const queryScope = this.getVectorScope(queryDimension, settings);
            bookIds.forEach((bookId) => {
                const book = this.library[bookId];
                if (!book) return;
                const dimension = this.getBookVectorDimension(book);
                const completed = Array.isArray(book.vectorized) ? book.vectorized.some(Boolean) : false;
                if (!dimension || !completed || !book.vectorScope) {
                    emptyBooks.push(book.name || bookId);
                    return;
                }
                if (dimension !== queryDimension || book.vectorScope !== queryScope) {
                    mismatchedBooks.push(`${book.name || bookId}: ${dimension}/${book.vectorScope} != ${queryDimension}/${queryScope}`);
                    return;
                }
                matchedBookIds.push(bookId);
            });
            if (!matchedBookIds.length) {
                console.warn('[yuzuki-Memory Vector] 搜索跳过：绑定向量书维度均与当前 Embedding API 不匹配', {
                    queryDimension,
                    mismatchedBooks,
                    emptyBooks,
                });
                return [];
            }
            if (mismatchedBooks.length || emptyBooks.length) {
                console.warn('[yuzuki-Memory Vector] 已跳过维度不匹配或未向量化的书', {
                    queryDimension,
                    matchedBooks: matchedBookIds.length,
                    mismatchedBooks,
                    emptyBooks,
                });
            }
            // Split before candidate truncation and reranking so each source keeps
            // its own quota. All groups reuse this request's query embedding.
            const bookGroups = new Map();
            matchedBookIds.forEach((id) => {
                const kind = this.getBookKind(id);
                if (!bookGroups.has(kind)) bookGroups.set(kind, []);
                bookGroups.get(kind).push(id);
            });
            const groupResults = await Promise.all([...bookGroups].map(([kind, ids]) => {
                const limit = kind === BOOK_KIND_SUMMARY ? (settings.summaryRecallLimit ?? settings.recallLimit) : settings.recallLimit;
                return this.searchBookGroup(ids, sourceQuery, queryVector, queryScope, settings, rerankSettings, limit, kind);
            }));
            const results = groupResults.flat();
            const seen = new Set();
            return results.sort((a, b) => b.score - a.score).filter((item) => {
                if (seen.has(item.text)) return false;
                seen.add(item.text);
                return true;
            });
        }

        async searchBookGroup(matchedBookIds, sourceQuery, queryVector, queryScope, settings, rerankSettings, limit, kind) {
            const targetCount = Math.max(1, Math.min(999, Number.parseInt(limit, 10) || 6));
            const recallCount = rerankSettings.enabled ? targetCount * 2 : targetCount;
            const initialThreshold = rerankSettings.enabled ? 0.1 : settings.threshold;
            const queryDimension = queryVector.length;
            let storageMode = this.vectorBackendState === 'unavailable' ? 'local' : 'backend';
            let results = [];
            if (storageMode === 'local') {
                try {
                    results = await this.queryLocalBooks(
                        matchedBookIds,
                        queryScope,
                        sourceQuery,
                        queryVector,
                        recallCount,
                        initialThreshold
                    );
                } catch (error) {
                    console.warn('[yuzuki-Memory Vector] IndexedDB 向量目录检索失败', error);
                    return [];
                }
            } else {
                let backendResults;
                try {
                    backendResults = await this.queryBackendBooks(
                        matchedBookIds,
                        queryScope,
                        sourceQuery,
                        queryVector,
                        recallCount,
                        initialThreshold
                    );
                } catch (error) {
                    if (!this.markVectorBackendUnavailable(error)) {
                        console.warn('[yuzuki-Memory Vector] 酒馆向量目录检索失败', error);
                        return [];
                    }
                    storageMode = 'local';
                    try {
                        results = await this.queryLocalBooks(
                            matchedBookIds,
                            queryScope,
                            sourceQuery,
                            queryVector,
                            recallCount,
                            initialThreshold
                        );
                    } catch (localError) {
                        console.warn('[yuzuki-Memory Vector] IndexedDB 向量目录检索失败', localError);
                        return [];
                    }
                }

                if (storageMode === 'backend') {
                    const collectionBooks = new Map(matchedBookIds.map((bookId) => [this.getVectorCollectionId(bookId), bookId]));
                    const seen = new Set();
                    let rank = 0;
                    Object.entries(backendResults || {}).forEach(([collectionId, result]) => {
                        const bookId = collectionBooks.get(collectionId);
                        const book = this.library[bookId];
                        if (!book || !Array.isArray(result?.metadata)) return;
                        result.metadata.forEach((metadata) => {
                            const hash = Number(metadata?.hash);
                            const index = book.vectorHashes?.findIndex((item, itemIndex) => (
                                Number(item) === hash && book.vectorized?.[itemIndex] === true
                            )) ?? -1;
                            if (index < 0) return;
                            const chunk = String(book.chunks?.[index] || '').trim();
                            if (!chunk || seen.has(chunk)) return;
                            seen.add(chunk);
                            const serverRankScore = Math.max(initialThreshold, 1 - (rank * 0.0001));
                            rank += 1;
                            results.push({
                                text: chunk,
                                score: serverRankScore + this.searchEntityBoost(sourceQuery, chunk),
                                source: `${book.name} #${Math.max(0, index) + 1}`,
                            });
                        });
                    });
                }
            }
            const candidates = results
                .sort((a, b) => b.score - a.score)
                .slice(0, recallCount);
            console.info('[yuzuki-Memory Vector] 向量初筛完成', {
                books: matchedBookIds.length,
                kind: kind || 'ordinary',
                queryDimension,
                candidates: candidates.length,
                rawMatches: results.length,
                initialThreshold,
                storage: storageMode,
                rerank: rerankSettings.enabled === true,
            });

            if (rerankSettings.enabled && candidates.length && YuzukiMemory.RerankClient?.rerank) {
                try {
                    console.info('[yuzuki-Memory Vector] 开始 rerank', {
                        candidates: candidates.length,
                        topN: targetCount,
                        model: rerankSettings.model || '',
                    });
                    const scores = await YuzukiMemory.RerankClient.rerank(
                        sourceQuery,
                        candidates.map((item) => item.text),
                        rerankSettings,
                        { topN: targetCount }
                    );
                    if (Array.isArray(scores) && scores.length === candidates.length) {
                        candidates.forEach((item, index) => {
                            item.originalScore = item.score;
                            item.rerankScore = scores[index];
                            item.score = scores[index];
                        });
                        candidates.sort((a, b) => b.score - a.score);
                    }
                    console.info('[yuzuki-Memory Vector] rerank 完成', {
                        candidates: candidates.length,
                        topScore: Number(candidates[0]?.score || 0).toFixed(4),
                    });
                } catch (error) {
                    console.warn('[yuzuki-Memory Vector] rerank 失败，改用向量顺序', error);
                }
            } else if (rerankSettings.enabled && !candidates.length) {
                console.info('[yuzuki-Memory Vector] rerank 跳过：初筛没有候选内容');
            } else if (rerankSettings.enabled && !YuzukiMemory.RerankClient?.rerank) {
                console.warn('[yuzuki-Memory Vector] rerank 跳过：RerankClient 未加载');
            }

            const finalThreshold = rerankSettings.enabled ? null : settings.threshold;
            const finalResults = (rerankSettings.enabled
                ? candidates
                : candidates.filter((item) => item.score >= finalThreshold))
                .slice(0, targetCount);
            console.info('[yuzuki-Memory Vector] 搜索输出', {
                count: finalResults.length,
                finalThreshold,
                topScore: Number(finalResults[0]?.score || 0).toFixed(4),
            });
            return finalResults;
        }

        async deleteBook(bookId) {
            if (!this.library[bookId]) return false;
            await this.purgeBackendBook(bookId);
            await this.purgeLocalBook(bookId);
            delete this.library[bookId];
            this.setActiveBooks(this.getActiveBooks().filter((id) => id !== bookId));
            if (this.selectedBookId === bookId) this.selectedBookId = this.listVisibleBooks()[0]?.id || '';
            await this.saveLibrary();
            return true;
        }

        async clearAllBooks() {
            for (const bookId of Object.keys(this.library)) {
                await this.purgeBackendBook(bookId);
                await this.purgeLocalBook(bookId);
                await this.yieldToMainThread();
            }
            this.library = {};
            this.selectedBookId = '';
            this.setActiveBooks([]);
            await this.saveLibrary();
        }

        readFile(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (event) => resolve(String(event.target?.result || ''));
                reader.onerror = reject;
                reader.readAsText(file, 'UTF-8');
            });
        }

        exportLibrary(bookIds = null) {
            const ids = Array.isArray(bookIds) && bookIds.length ? bookIds : Object.keys(this.library);
            const data = Object.fromEntries(ids.filter((id) => this.library[id]).map((id) => {
                const book = this.library[id];
                const { vectors: _vectors, ...catalog } = book;
                return [id, {
                    ...catalog,
                    vectors: [],
                    vectorized: book.chunks.map(() => false),
                    vectorHashes: book.chunks.map(() => null),
                    vectorScope: '',
                    vectorDimension: 0,
                }];
            }));
            return [
                BACKUP_HEADER,
                JSON.stringify({
                    version: 2,
                    exportedAt: Date.now(),
                    storage: STORAGE_BOOK_NAME,
                    vectorStorage: 'external-index',
                    library: data,
                }, null, 2),
            ].join('\n');
        }

        importBooksAsNew(rawLibrary) {
            const normalizedLibrary = this.normalizeLibrary(rawLibrary);
            const imported = {};
            Object.entries(normalizedLibrary).forEach(([sourceId, book]) => {
                let nextId = this.createId('yzm_imported_book');
                while (this.library[nextId] || imported[nextId]) {
                    nextId = this.createId('yzm_imported_book');
                }
                imported[nextId] = {
                    ...book,
                    kind: '',
                    autoName: false,
                    ownerType: '',
                    owner: null,
                    sessionId: '',
                    ...(!book.vectors.some((vector) => this.isVectorReference(vector)) ? {
                        vectorized: book.chunks.map(() => false),
                        vectorHashes: book.chunks.map(() => null),
                        vectorScope: '',
                        vectorDimension: 0,
                    } : {}),
                    createTime: book.createTime || Date.now(),
                    updateTime: Date.now(),
                    sourceBookId: String(sourceId || ''),
                };
            });
            return imported;
        }

        async rollbackImportedBooks(bookIds) {
            for (const bookId of bookIds) {
                try {
                    await this.purgeBackendBook(bookId);
                    await this.purgeLocalBook(bookId);
                } catch (error) {
                    console.warn(`[yuzuki-Memory] Failed to clean imported vector collection ${bookId}.`, error);
                }
                delete this.library[bookId];
            }
            if (!this.library[this.selectedBookId]) this.selectedBookId = Object.keys(this.library)[0] || '';
        }

        async importLibrary(fileOrText) {
            const text = String(typeof fileOrText === 'string' ? fileOrText : await this.readFile(fileOrText)).trim();
            if (this.isLegacyLibraryBackup(text)) {
                return this.importLegacyLibrary(text);
            }
            const jsonText = text.startsWith(BACKUP_HEADER) ? text.slice(BACKUP_HEADER.length).trim() : text.trim();
            let parsed;
            try {
                parsed = JSON.parse(jsonText);
            } catch (_error) {
                throw new Error('此入口用于导入插件导出的书籍备份。普通小说 TXT 请使用“更多 → 导入新书（TXT）”；如果选择的确实是备份，请检查文件是否完整。');
            }
            const nextLibrary = this.importBooksAsNew(parsed.library || parsed);
            Object.assign(this.library, nextLibrary);
            const importedIds = Object.keys(nextLibrary);
            this.selectedBookId = importedIds[0] || this.selectedBookId;
            const migration = await this.migrateEmbeddedVectorsToExternalStore(importedIds);
            if (migration.failed) {
                await this.rollbackImportedBooks(importedIds);
                throw new Error('导入向量迁移到外部向量索引失败，导入内容已回滚');
            }
            await this.saveLibrary();
            return { success: true, bookCount: Object.keys(nextLibrary).length };
        }

        isLegacyLibraryBackup(text) {
            const source = String(text || '');
            return source.includes(LEGACY_BACKUP_HEADER) ||
                source.includes(LEGACY_LIBRARY_MARKER) ||
                (/Gaigai/i.test(source) && source.includes('ID: ') && source.includes('---'));
        }

        decodeLegacyVector(base64Text) {
            const source = String(base64Text || '').trim();
            if (!source) return null;
            try {
                const binary = atob(source);
                let encoded = '';
                for (let index = 0; index < binary.length; index += 1) {
                    encoded += `%${binary.charCodeAt(index).toString(16).padStart(2, '0')}`;
                }
                const vector = JSON.parse(decodeURIComponent(encoded));
                return Array.isArray(vector) ? vector : null;
            } catch (error) {
                console.warn('[yuzuki-Memory] Legacy vector decode failed.', error);
                return null;
            }
        }

        parseLegacyLibraryBackup(text) {
            const lines = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
            const imported = {};
            let inLibrary = false;
            let mode = 'header';
            let currentBookId = '';
            let currentBook = null;
            let currentChunkIndex = -1;
            let vectorBuffer = '';

            const flushVector = () => {
                if (!currentBook || currentChunkIndex < 0 || !vectorBuffer.trim()) return;
                const vector = this.decodeLegacyVector(vectorBuffer);
                currentBook.vectors[currentChunkIndex] = vector;
                currentBook.vectorized[currentChunkIndex] = Array.isArray(vector);
                vectorBuffer = '';
            };

            const flushBook = () => {
                flushVector();
                if (!currentBookId || !currentBook?.name) return;
                imported[currentBookId] = this.normalizeBook(currentBook, currentBook.name);
            };

            lines.forEach((rawLine) => {
                const trimmed = rawLine.trim();
                const isLibraryMarker = trimmed === LEGACY_LIBRARY_MARKER || /^>>>.*<<<$/.test(trimmed);
                const isBookInfoMarker = trimmed === '=== 书籍信息 ===' || (/^===.*===$/.test(trimmed) && (trimmed.includes('书籍信息') || /book\s*info/i.test(trimmed)));
                const isSectionMarker = /^===.*===$/.test(trimmed);
                const isVectorMarker = trimmed === '--- 向量 (Base64) ---' || (/^---.*---$/.test(trimmed) && /Base64/i.test(trimmed));
                const isUnvectorizedMarker = trimmed === '--- 向量: 未向量化 ---' || (/^---.*---$/.test(trimmed) && (trimmed.includes('未向量化') || /unvectorized/i.test(trimmed)));
                const chunkMatch = (!isVectorMarker && !isUnvectorizedMarker)
                    ? trimmed.match(/^---.*?(\d+).*?---$/)
                    : null;

                if (isLibraryMarker) {
                    inLibrary = true;
                    mode = 'library';
                    return;
                }
                if (!inLibrary && (isBookInfoMarker || trimmed.startsWith('ID: '))) {
                    inLibrary = true;
                }
                if (!inLibrary) return;

                if (isBookInfoMarker || (isSectionMarker && mode !== 'chunk_text' && mode !== 'chunk_vector')) {
                    flushBook();
                    currentBookId = '';
                    currentBook = { chunks: [], vectors: [], vectorized: [], createTime: Date.now(), updateTime: Date.now() };
                    currentChunkIndex = -1;
                    mode = 'book_meta';
                    return;
                }

                if (!currentBook && trimmed.startsWith('ID: ')) {
                    currentBook = { chunks: [], vectors: [], vectorized: [], createTime: Date.now(), updateTime: Date.now() };
                    currentChunkIndex = -1;
                    mode = 'book_meta';
                }

                if (!currentBook) return;

                if (trimmed.startsWith('ID: ') && currentBookId && currentBook?.name) {
                    flushBook();
                    currentBook = { chunks: [], vectors: [], vectorized: [], createTime: Date.now(), updateTime: Date.now() };
                    currentChunkIndex = -1;
                    mode = 'book_meta';
                }

                if (chunkMatch) {
                    flushVector();
                    currentChunkIndex = Number.parseInt(chunkMatch[1], 10);
                    currentBook.chunks[currentChunkIndex] = '';
                    currentBook.vectors[currentChunkIndex] = null;
                    currentBook.vectorized[currentChunkIndex] = false;
                    mode = 'chunk_text';
                    return;
                }

                if (isVectorMarker) {
                    flushVector();
                    vectorBuffer = '';
                    mode = 'chunk_vector';
                    return;
                }

                if (isUnvectorizedMarker) {
                    flushVector();
                    currentBook.vectors[currentChunkIndex] = null;
                    currentBook.vectorized[currentChunkIndex] = false;
                    mode = 'chunk_unvectorized';
                    return;
                }

                if (mode === 'book_meta') {
                    if (trimmed.startsWith('ID: ')) {
                        currentBookId = trimmed.slice(4).trim();
                    } else if (trimmed.startsWith('书名: ')) {
                        currentBook.name = trimmed.slice(4).trim();
                    } else if (/^book\s*name\s*:/i.test(trimmed)) {
                        currentBook.name = trimmed.replace(/^book\s*name\s*:/i, '').trim();
                    } else if (trimmed.startsWith('创建时间:')) {
                        const timestamp = Number.parseInt(trimmed.replace('创建时间:', '').trim(), 10);
                        currentBook.createTime = Number.isFinite(timestamp) ? timestamp : Date.now();
                        currentBook.updateTime = currentBook.createTime;
                    } else if (/^create\s*time\s*:/i.test(trimmed)) {
                        const timestamp = Number.parseInt(trimmed.replace(/^create\s*time\s*:/i, '').trim(), 10);
                        currentBook.createTime = Number.isFinite(timestamp) ? timestamp : Date.now();
                        currentBook.updateTime = currentBook.createTime;
                    }
                    return;
                }

                if (mode === 'chunk_text') {
                    if (!trimmed) return;
                    currentBook.chunks[currentChunkIndex] += currentBook.chunks[currentChunkIndex]
                        ? `\n${rawLine}`
                        : rawLine;
                    return;
                }

                if (mode === 'chunk_vector') {
                    if (trimmed) vectorBuffer += trimmed;
                }
            });

            flushBook();
            return imported;
        }

        async importLegacyLibrary(text) {
            const nextLibrary = this.importBooksAsNew(this.parseLegacyLibraryBackup(text));
            Object.assign(this.library, nextLibrary);
            const importedIds = Object.keys(nextLibrary);
            this.selectedBookId = importedIds[0] || this.selectedBookId;
            const migration = await this.migrateEmbeddedVectorsToExternalStore(importedIds);
            if (migration.failed) {
                await this.rollbackImportedBooks(importedIds);
                throw new Error('旧版向量迁移到外部向量索引失败，导入内容已回滚');
            }
            await this.saveLibrary();
            return { success: true, bookCount: Object.keys(nextLibrary).length, legacy: true };
        }

        downloadBackup(bookIds = null, filenameBase = '') {
            const content = this.exportLibrary(bookIds);
            const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            const safeBase = String(filenameBase || '')
                .trim()
                .replace(/[\\/:*?"<>|]/g, '_')
                .replace(/\s+/g, ' ')
                .slice(0, 120);
            anchor.download = `${safeBase || 'yuzuki_vector_library'}_${Date.now()}.txt`;
            anchor.click();
            URL.revokeObjectURL(url);
        }
    }

    YuzukiMemory.VectorStore = new VectorStore();
})();

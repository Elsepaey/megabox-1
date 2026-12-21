// Requires `tus-js-client`. Run: npm install tus-js-client
import * as tus from 'tus-js-client';
import { UploadConfig, pickTusChunkSize } from './uploadConfig';
import { api } from './apiConfig';

const PENDING_KEY = 'megabox.pendingTusUploads';

const activeUploads = new Map();
const paused = new Map();

function loadPending() {
    try {
        return JSON.parse(localStorage.getItem(PENDING_KEY) || '[]');
    } catch {
        return [];
    }
}

function savePending(list) {
    try {
        localStorage.setItem(PENDING_KEY, JSON.stringify(list));
    } catch (e) {
        console.warn('Failed to persist pending TUS uploads', e);
    }
}

function upsertPending(entry) {
    const list = loadPending().filter((u) => u.fileId !== entry.fileId);
    list.push({ ...entry, lastUpdatedAt: Date.now() });
    savePending(list);
}

function patchPending(fileId, patch) {
    const list = loadPending();
    const i = list.findIndex((u) => u.fileId === fileId);
    if (i === -1) return;
    list[i] = { ...list[i], ...patch, lastUpdatedAt: Date.now() };
    savePending(list);
}

function removePending(fileId) {
    savePending(loadPending().filter((u) => u.fileId !== fileId));
}

export function getPendingTusUploads() {
    return loadPending();
}

export function isUploadActive(fileId) {
    return activeUploads.has(fileId);
}

export function isUploadPaused(fileId) {
    return paused.get(fileId) === true;
}

function buildHeaders(tusHeaders) {
    return {
        'Tus-Resumable': '1.0.0',
        ...(tusHeaders || {}),
    };
}

function attemptOnce({ file, tusUrl, fileId, tusHeaders, folderId, channelId, onProgress }) {
    return new Promise((resolve) => {
        const chunkSize = pickTusChunkSize(file.size);
        let lastHeartbeat = 0;

        upsertPending({
            fileId,
            fileName: file.name,
            tusUrl,
            totalBytes: file.size,
            uploadedBytes: 0,
            folderId: folderId ?? null,
            channelId: channelId ?? null,
            tusHeaders: tusHeaders ?? null,
        });

        const upload = new tus.Upload(file, {
            uploadUrl: tusUrl,
            endpoint: tusUrl,
            chunkSize,
            retryDelays: [0, 1000, 3000, 5000, 10000],
            headers: buildHeaders(tusHeaders),
            metadata: {
                filename: file.name,
                filetype: file.type || 'application/octet-stream',
            },
            onProgress: (bytesUploaded, bytesTotal) => {
                if (activeUploads.get(fileId)?.upload !== upload || paused.get(fileId)) return;
                if (Date.now() - lastHeartbeat >= 300000) {
                    lastHeartbeat = Date.now();
                    api.post(`/files/${fileId}/upload-heartbeat`).catch(() => console.warn('Video heartbeat not confirmed'));
                }
                if (onProgress) onProgress(bytesUploaded, bytesTotal || file.size);
                patchPending(fileId, { uploadedBytes: bytesUploaded });
            },
            onSuccess: () => {
                if (activeUploads.get(fileId)?.upload !== upload) return;
                if (onProgress) onProgress(file.size, file.size);
                activeUploads.delete(fileId);
                paused.delete(fileId);
                removePending(fileId);
                resolve({ success: true, fileId });
            },
            onError: (error) => {
                if (activeUploads.get(fileId)?.upload !== upload) return;
                activeUploads.delete(fileId);
                if (paused.get(fileId)) {
                    resolve({ success: false, error: 'Upload paused', fileId });
                    return;
                }
                resolve({
                    success: false,
                    error: error?.message || 'TUS upload failed',
                    fileId,
                });
            },
        });

        activeUploads.set(fileId, { upload, resolve });
        paused.set(fileId, false);
        upload.start();
    });
}

export async function uploadVideo({
    file,
    tusUrl,
    fileId,
    tusHeaders,
    folderId,
    channelId,
    onProgress,
}) {
    let attempt = 0;
    while (attempt <= UploadConfig.tusMaxRetries) {
        const result = await attemptOnce({
            file,
            tusUrl,
            fileId,
            tusHeaders,
            folderId,
            channelId,
            onProgress,
        });

        if (result.success) return result;
        if (result.error === 'Upload paused') return result;

        const retryable =
            /timeout|network|connection|429|408|503|status code/i.test(result.error || '');
        if (!retryable || attempt >= UploadConfig.tusMaxRetries) return result;

        attempt += 1;
        const base = UploadConfig.tusRetryDelayMs * (1 << (attempt - 1));
        const jitter = Math.floor(Math.random() * (base / 2));
        // Keep an interruptible handle during backoff too. Cancellation must
        // not start a fresh upload against a reservation already released.
        const interrupted = await new Promise((resolve) => {
            const timer = setTimeout(() => resolve(null), base + jitter);
            activeUploads.set(fileId, {
                resolve: (value) => { clearTimeout(timer); resolve(value); },
            });
        });
        if (interrupted) return interrupted;
    }
    return { success: false, error: 'Max retries exceeded', fileId };
}

export function pauseVideoUpload(fileId) {
    const active = activeUploads.get(fileId);
    if (!active) return false;
    paused.set(fileId, true);
    active.upload?.abort(false).catch(error => console.warn('TUS pause failed', error));
    activeUploads.delete(fileId);
    active.resolve({ success: false, error: 'Upload paused', fileId });
    return true;
}

export async function cancelVideoUpload(fileId) {
    const active = activeUploads.get(fileId);
    activeUploads.delete(fileId);
    paused.delete(fileId);
    removePending(fileId);
    if (active) {
        // The backend owns provider cleanup. Local abort does not fire onError.
        active.upload?.abort(false).catch(error => console.warn('TUS abort failed', error));
        active.resolve({ success: false, error: 'Upload cancelled', fileId });
    }
    await api.delete(`/files/${fileId}/upload`);
}

export async function resumeVideoUpload({ file, fileId, onProgress }) {
    const pending = loadPending().find((u) => u.fileId === fileId);
    if (!pending) {
        return { success: false, error: 'No pending upload to resume', fileId };
    }
    if (file.size !== pending.totalBytes) {
        await cancelVideoUpload(fileId);
        return { success: false, error: 'File has been modified', fileId };
    }
    return uploadVideo({
        file,
        fileId,
        tusUrl: pending.tusUrl,
        tusHeaders: pending.tusHeaders,
        folderId: pending.folderId,
        channelId: pending.channelId,
        onProgress,
    });
}

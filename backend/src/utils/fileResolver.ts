/**
 * Shared File Resolver Utility
 *
 * Provides a unified way for all backend handlers to resolve file paths from
 * various sources (filePath, static URLs, blob URLs) across all storage roots.
 *
 * This ensures data persistence: files uploaded via the frontend or generated
 * by AI nodes can always be located on disk, even after page refreshes.
 */

import path from 'path';
import fs from 'fs';

/** All directories that serve files under /api/static/ */
const STATIC_ROOTS = [
    path.join(process.cwd(), 'temp'),
    path.join(process.cwd(), 'uploads', 'files'),
    path.join(process.cwd(), 'LLM_NOAPI_Automation', 'temp'),
];

export interface FileEntry {
    filePath?: string;
    path?: string;
    url?: string;
    name?: string;
    base64?: string;
    [key: string]: any;
}

/**
 * Resolve a single file entry to a valid local file path.
 *
 * Resolution order:
 * 1. Direct filePath / path property
 * 2. Reconstruct from /api/static/ URL, checking ALL static roots
 * 3. Return undefined if not resolvable
 */
export function resolveFilePath(file: FileEntry, logPrefix = '[FileResolver]'): string | undefined {
    // 1. Direct path
    let fp = file.filePath || file.path;
    if (fp && fs.existsSync(fp)) {
        return fp;
    }

    // 2. Resolve from /api/static/ URL
    if (!fp && file.url && file.url.includes('/api/static/')) {
        const staticMatch = file.url.match(/\/api\/static\/(.*)/);
        if (staticMatch && staticMatch[1]) {
            const fileName = decodeURIComponent(staticMatch[1]).replace(/\//g, path.sep);

            for (const root of STATIC_ROOTS) {
                const testPath = path.join(root, fileName);
                if (fs.existsSync(testPath)) {
                    console.log(`${logPrefix} 💡 Resolved from [${path.basename(root)}]: ${testPath}`);
                    return testPath;
                }
            }
            console.warn(`${logPrefix} ❌ File not found in any static root for: ${fileName}`);
        }
    }

    // 3. Log and return undefined
    if (file.url && file.url.startsWith('blob:')) {
        console.warn(`${logPrefix} ⚠️ Blob URL detected — file was not uploaded to the backend: ${file.name || file.url}`);
    } else if (!fp) {
        console.warn(`${logPrefix} ❌ No resolvable path for file: ${file.name || JSON.stringify(file)}`);
    } else {
        console.warn(`${logPrefix} ❌ File does not exist on disk: ${fp}`);
    }

    return undefined;
}

/**
 * Resolve multiple file entries and copy them into a target directory.
 *
 * Returns an array of resolved local file paths (inside targetDir).
 * Files that cannot be resolved are skipped with a warning.
 */
export function resolveAndCopyFiles(
    files: FileEntry[],
    targetDir: string,
    logPrefix = '[FileResolver]'
): string[] {
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
    }

    const resolvedPaths: string[] = [];

    console.log(`${logPrefix} Resolving ${files.length} file entries...`);

    for (const file of files) {
        console.log(`${logPrefix} Input:`, JSON.stringify({
            name: file.name,
            filePath: file.filePath,
            path: file.path,
            url: file.url?.substring(0, 80),
        }));

        const fp = resolveFilePath(file, logPrefix);
        if (fp) {
            const filename = path.basename(fp);
            const targetPath = path.join(targetDir, filename);
            if (fp !== targetPath) {
                fs.copyFileSync(fp, targetPath);
            }
            resolvedPaths.push(targetPath);
            console.log(`${logPrefix} ✅ Resolved: ${targetPath}`);
        }
    }

    console.log(`${logPrefix} Total resolved: ${resolvedPaths.length}/${files.length}`);
    return resolvedPaths;
}

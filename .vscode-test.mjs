import { defineConfig } from '@vscode/test-cli';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const workspaceFolder = path.resolve('src/test/workspace-html');
const userDataDir = mkdtempSync(path.join(tmpdir(), 'thymeleaf-navigate-'));
process.once('exit', () => rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3 }));

export default defineConfig([
    {
        label: 'Extension integration tests',
        files: 'out/test/**/*.test-html.js',
        version: process.env.VSCODE_TEST_VERSION || 'insiders',
        launchArgs: [
            workspaceFolder,
            '--disable-extension=vscode.typescript-language-features',
            `--user-data-dir=${userDataDir}`,
        ],
        mocha: {
            ui: 'tdd',
            timeout: 20000,
        },
    },
]);

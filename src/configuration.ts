import * as vscode from 'vscode';
import * as path from 'path';

export const section = 'thymeleaf-navigate';

export function language(): string {
    return vscode.workspace.getConfiguration(section).get('language', 'html');
}

export function targetUri(source: vscode.Uri, template?: string): vscode.Uri | undefined {
    if (!template) {
        return source;
    }
    const folder = vscode.workspace.getWorkspaceFolder(source);
    if (folder) {
        const config = vscode.workspace.getConfiguration(section, source);
        const root = config.get('fragmentsPath', 'src/main/resources/templates');
        return vscode.Uri.joinPath(folder.uri, root, template + path.extname(source.path));
    }
}

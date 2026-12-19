import * as vscode from 'vscode';
import { targetUri, section } from './configuration';
import { parseDocument, range, readTemplate } from './templates';
import { Identifier } from './parser';

async function validate(doc: vscode.TextDocument, dependencies: Set<string>, token: vscode.CancellationToken) {
    const issues: vscode.Diagnostic[] = [];
    const { definitions, references } = parseDocument(doc);
    const targets = new Map<string, Set<string> | undefined>();
    targets.set(doc.uri.toString(), new Set(definitions.map(d => d.name)));

    function warn(id: Identifier, message: string) {
        const warning = new vscode.Diagnostic(range(doc, id), message, vscode.DiagnosticSeverity.Warning);
        warning.source = section;
        issues.push(warning);
    }

    const resolved = references.map(ref => {
        const uri = targetUri(doc.uri, ref.template?.name);
        if (uri && ref.template) {
            dependencies.add(uri.toString());
        }
        return { ...ref, uri };
    });
    for (const { template, fragment, uri } of resolved) {
        if (!uri) {
            continue;
        }
        const key = uri.toString();
        if (!targets.has(key)) {
            const file = await readTemplate(uri);
            if (token.isCancellationRequested) {
                return [];
            }
            targets.set(key, file && new Set(file.definitions.map(d => d.name)));
        }
        const names = targets.get(key);
        if (!names && template) {
            warn(template, 'Cannot find template "' + template.name + '".');
        } else if (fragment && !names?.has(fragment.name)) {
            warn(fragment, 'Cannot find fragment "' + fragment.name + '".');
        }
    }
    return issues;
}

export function registerDiagnostics(selector: vscode.DocumentSelector): vscode.Disposable {
    const diagnostics = vscode.languages.createDiagnosticCollection(section);
    const pending = new Map<vscode.TextDocument, vscode.Disposable>();
    const dependencies = new Map<vscode.TextDocument, Set<string>>();
    const watcher = vscode.workspace.createFileSystemWatcher('**/*');

    function cancel(doc: vscode.TextDocument) {
        pending.get(doc)?.dispose();
        pending.delete(doc);
    }

    function schedule(doc: vscode.TextDocument) {
        cancel(doc);
        const source = new vscode.CancellationTokenSource();
        const timer = setTimeout(async () => {
            try {
                const targets = new Set<string>();
                dependencies.set(doc, targets);
                const issues = await validate(doc, targets, source.token);
                if (!source.token.isCancellationRequested) {
                    diagnostics.set(doc.uri, issues);
                }
            } catch (error) {
                if (!source.token.isCancellationRequested) {
                    console.error('Thymeleaf diagnostics failed', error);
                }
            } finally {
                if (!source.token.isCancellationRequested) {
                    pending.delete(doc);
                    source.dispose();
                }
            }
        }, 250);
        pending.set(doc, new vscode.Disposable(() => {
            clearTimeout(timer);
            source.cancel();
            source.dispose();
        }));
    }

    function refreshDependents(uri: vscode.Uri) {
        const key = uri.toString();
        for (const [doc, targets] of dependencies) {
            if (targets.has(key)) {
                schedule(doc);
            }
        }
    }

    function refreshDocument(doc: vscode.TextDocument) {
        if (vscode.languages.match(selector, doc)) {
            schedule(doc);
        }
        refreshDependents(doc.uri);
    }

    vscode.workspace.textDocuments.forEach(refreshDocument);
    return vscode.Disposable.from(
        diagnostics, watcher,
        watcher.onDidChange(refreshDependents),
        watcher.onDidCreate(refreshDependents),
        watcher.onDidDelete(refreshDependents),
        vscode.workspace.onDidOpenTextDocument(refreshDocument),
        vscode.workspace.onDidChangeTextDocument(event => refreshDocument(event.document)),
        vscode.workspace.onDidCloseTextDocument(doc => {
            cancel(doc);
            dependencies.delete(doc);
            diagnostics.delete(doc.uri);
            refreshDependents(doc.uri);
        }),
        new vscode.Disposable(() => pending.forEach(disposable => disposable.dispose())),
    );
}

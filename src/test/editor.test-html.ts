import * as assert from 'assert';
import { suite, suiteSetup, test } from 'mocha';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { section } from '../configuration';
import { ThymeleafProvider } from '../provider';

function position(doc: vscode.TextDocument, text: string) {
    const offset = doc.getText().indexOf(text);
    assert.ok(offset >= 0, 'Missing fixture text ' + text);
    return doc.positionAt(offset);
}

function locations(command: string, doc: vscode.TextDocument, name: string) {
    return vscode.commands.executeCommand<vscode.Location[]>(command, doc.uri, position(doc, name));
}

suite('Editor features', () => {
    const root = vscode.workspace.workspaceFolders![0].uri;
    const templates = vscode.Uri.joinPath(root, 'src/main/resources/templates');
    const target = vscode.Uri.joinPath(templates, 'fragments/file.html');
    let doc: vscode.TextDocument;

    suiteSetup(async () => {
        await vscode.extensions.getExtension('sgruendel.thymeleaf-navigate')!.activate();
        doc = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(templates, 'file1.html'));
    });

    test('F12 navigates to the template or the exact fragment name', async () => {
        const file = await locations('vscode.executeDefinitionProvider', doc, 'fragments/file');
        assert.ok(file.some(l => l.uri.toString() === target.toString() && l.range.start.line === 0));
        const fragment = await locations('vscode.executeDefinitionProvider', doc, 'extern2');
        const match = fragment.find(l => l.uri.toString() === target.toString());
        assert.ok(match);
        assert.strictEqual(match.range.start.line, 2);
        const destination = await vscode.workspace.openTextDocument(target);
        assert.strictEqual(destination.getText(match.range), 'extern2');
    });

    test('completion offers just the selected template’s fragments', async () => {
        for (const [prefix, include, exclude] of [
            ['extern1', 'extern2', 'local'],
            ['local}', 'local', 'extern1'],
        ]) {
            const result = await vscode.commands.executeCommand<vscode.CompletionList>(
                'vscode.executeCompletionItemProvider', doc.uri, position(doc, prefix),
            );
            const names = result.items.filter(item => item.kind === vscode.CompletionItemKind.Reference);
            assert.ok(names.some(item => item.label === include));
            assert.ok(!names.some(item => item.label === exclude));
        }
    });

    test('references distinguish same-named fragments and honor includeDeclaration', async () => {
        const destination = await vscode.workspace.openTextDocument(target);
        const refs = await locations('vscode.executeReferenceProvider', destination, 'extern1');
        assert.deepStrictEqual(refs.filter(l => l.uri.toString() === doc.uri.toString())
            .map(l => l.range.start.line).sort(), [20, 25]);
        assert.ok(!refs.some(l => l.uri.path.endsWith('issues.html')));
        const provider = new ThymeleafProvider();
        const token = new vscode.CancellationTokenSource().token;
        const usages = await provider.provideReferences(doc, position(doc, 'extern1'),
            { includeDeclaration: false }, token);
        assert.strictEqual(usages?.length, 2);
        const all = await provider.provideReferences(doc, position(doc, 'extern1'),
            { includeDeclaration: true }, token);
        assert.strictEqual(all?.length, 3);
    });

    test('diagnostics identify missing local and external names and missing files', async () => {
        const file = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(templates, 'issues.html'));
        const getWarnings = () => vscode.languages.getDiagnostics(file.uri).filter(d => d.source === section);
        for (let i = 0; i < 50 && !getWarnings().length; i++) {
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        const warnings = getWarnings();
        assert.deepStrictEqual(warnings.map(d => file.getText(d.range)), ['nonexistent', 'nonexistent', 'missing']);
        assert.ok(warnings.every(d => d.severity === vscode.DiagnosticSeverity.Warning));
    });

    test('local navigation also works outside a workspace', async () => {
        const temp = await mkdtemp(path.join(tmpdir(), 'thymeleaf-file-'));
        try {
            const file = path.join(temp, 'standalone.html');
            await writeFile(file, '<i th:fragment="card"></i>\n<i data-th-replace="~{:: card}"></i>');
            const standalone = await vscode.workspace.openTextDocument(file);
            const defs = await locations('vscode.executeDefinitionProvider', standalone, 'card}');
            assert.ok(defs.some(l => l.uri.toString() === standalone.uri.toString() && l.range.start.line === 0));
        } finally {
            await rm(temp, { recursive: true, force: true });
        }
    });

    test('configuration changes switch to XML and a custom fragments path', async () => {
        const config = vscode.workspace.getConfiguration(section);
        const global = vscode.ConfigurationTarget.Global;
        const previousLanguage = config.inspect('language')?.globalValue;
        const previousPath = config.inspect('fragmentsPath')?.globalValue;
        try {
            await config.update('language', 'xml', global);
            await config.update('fragmentsPath', 'xml', global);
            const xml = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, 'xml/source.xml'));
            const refs = await locations('vscode.executeDefinitionProvider', xml, 'submit');
            assert.ok(refs.some(l => l.uri.path.endsWith('/xml/buttons.xml') && l.range.start.line === 1));
        } finally {
            await config.update('language', previousLanguage, global);
            await config.update('fragmentsPath', previousPath, global);
        }
    });
});

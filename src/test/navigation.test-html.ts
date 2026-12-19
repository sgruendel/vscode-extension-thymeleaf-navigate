import * as assert from 'assert';
import { suite, suiteSetup, test } from 'mocha';
import * as vscode from 'vscode';
import { ThymeleafProvider } from '../provider';
import { section } from '../configuration';

suite('External navigation', () => {
    const folder = vscode.workspace.workspaceFolders![0].uri;
    const templates = vscode.Uri.joinPath(folder, 'src/main/resources/templates');
    const target = vscode.Uri.joinPath(templates, 'fragments/file.html');
    const token = new vscode.CancellationTokenSource().token;
    let source: vscode.TextDocument;

    suiteSetup(async () => {
        await vscode.extensions.getExtension('sgruendel.thymeleaf-navigate')!.activate();
        source = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(templates, 'file1.html'));
    });

    test('first click resolves an unseen template to the definition line', async () => {
        const provider = new ThymeleafProvider();
        const link = provider.provideDocumentLinks(source, token)[7];
        const resolved = await provider.resolveDocumentLink(link, token);
        assert.strictEqual(resolved?.target?.toString(), target.with({ fragment: '2' }).toString());
    });

    test('editing a target refreshes the link in an unchanged source', async () => {
        const provider = new ThymeleafProvider();
        await vscode.workspace.openTextDocument(target);
        const link = provider.provideDocumentLinks(source, token)[7];
        const resolve = async () => (await provider.resolveDocumentLink(link, token))?.target?.fragment;
        assert.strictEqual(await resolve(), '2');
        const edit = new vscode.WorkspaceEdit();
        edit.insert(target, new vscode.Position(0, 0), '\n');
        assert.ok(await vscode.workspace.applyEdit(edit));
        try {
            assert.strictEqual(await resolve(), '3');
        } finally {
            const undo = new vscode.WorkspaceEdit();
            undo.delete(target, new vscode.Range(0, 0, 1, 0));
            assert.ok(await vscode.workspace.applyEdit(undo));
        }
    });

    test('renaming and restoring a target updates diagnostics in the unchanged source', async () => {
        const doc = await vscode.workspace.openTextDocument(target);
        const start = doc.positionAt(doc.getText().indexOf('extern1'));
        const selection = new vscode.Range(start, start.translate(0, 7));
        const rename = async (name: string) => {
            const edit = new vscode.WorkspaceEdit();
            edit.replace(target, selection, name);
            assert.ok(await vscode.workspace.applyEdit(edit));
        };
        const check = async (count: number) => {
            const warnings = () => vscode.languages.getDiagnostics(source.uri)
                .filter(d => d.source === section && source.getText(d.range) === 'extern1');
            for (let i = 0; i < 50 && warnings().length !== count; i++) {
                await new Promise(resolve => setTimeout(resolve, 50));
            }
            assert.strictEqual(warnings().length, count);
        };
        await rename('renamed');
        try {
            await check(2);
        } finally {
            await rename('extern1');
        }
        await check(0);
    });
});

import * as assert from 'assert';
import { suite, suiteSetup, test } from 'mocha';
import * as vscode from 'vscode';
import { language, targetUri } from '../configuration';
import { ThymeleafProvider } from '../provider';

suite('HTML document links', () => {
    const folder = vscode.workspace.workspaceFolders![0].uri;
    const templates = vscode.Uri.joinPath(folder, 'src/main/resources/templates');
    const target = vscode.Uri.joinPath(templates, 'fragments/file.html');
    const provider = new ThymeleafProvider();
    const token = new vscode.CancellationTokenSource().token;
    let doc: vscode.TextDocument;

    suiteSetup(async () => {
        await vscode.extensions.getExtension('sgruendel.thymeleaf-navigate')!.activate();
        doc = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(templates, 'file1.html'));
    });

    test('default language and fragments path', () => {
        assert.strictEqual(language(), 'html');
        assert.strictEqual(doc.languageId, 'html');
        assert.strictEqual(targetUri(doc.uri, 'fragments/file')?.toString(), target.toString());
    });

    test('insert and replace select only the template name, including file-only links', () => {
        const links = provider.provideDocumentLinks(doc, token);
        assert.strictEqual(links.length, 14);
        for (const index of [0, 1, 6, 8, 10, 12]) {
            const link = links[index];
            assert.strictEqual(doc.getText(link.range), 'fragments/file');
            assert.strictEqual(link.target?.toString(), target.toString());
            assert.strictEqual(link.tooltip, 'fragments/file.html');
        }
    });

    test('both local and this selectors point directly to the definition', () => {
        for (const link of provider.provideDocumentLinks(doc, token).slice(2, 6)) {
            assert.strictEqual(doc.getText(link.range), 'local');
            assert.strictEqual(link.target?.toString(), doc.uri.with({ fragment: '6' }).toString());
            assert.strictEqual(link.tooltip, 'Thymeleaf Fragment "local" [file1.html]');
        }
    });

    test('external links preserve tooltips and resolve the exact target including multiline calls', async () => {
        const links = provider.provideDocumentLinks(doc, token);
        for (const index of [7, 9, 11, 13]) {
            const link = links[index];
            const name = index === 7 || index === 11 ? 'extern1' : 'extern2';
            const fragment = name === 'extern1' ? '2' : '3';
            assert.strictEqual(doc.getText(link.range), name);
            assert.strictEqual(link.tooltip, 'Thymeleaf Fragment "' + name + '" [file.html]');
            const resolved = await provider.resolveDocumentLink(link, token);
            assert.strictEqual(resolved?.target?.toString(), target.with({ fragment }).toString());
            assert.strictEqual(resolved?.tooltip, link.tooltip);
        }
    });

    test('cancellation stops link generation', () => {
        const source = new vscode.CancellationTokenSource();
        source.cancel();
        assert.deepStrictEqual(provider.provideDocumentLinks(doc, source.token), []);
        source.dispose();
    });
});

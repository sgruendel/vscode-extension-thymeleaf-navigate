import * as vscode from 'vscode';
import { language, section } from './configuration';
import { registerDiagnostics } from './diagnostics';
import { ThymeleafProvider } from './provider';

function registerProviders() {
    const selector = { scheme: 'file', language: language() };
    const provider = new ThymeleafProvider();
    return vscode.Disposable.from(
        vscode.languages.registerDocumentLinkProvider(selector, provider),
        vscode.languages.registerDefinitionProvider(selector, provider),
        vscode.languages.registerCompletionItemProvider(selector, provider, ':', ' '),
        vscode.languages.registerReferenceProvider(selector, provider),
        registerDiagnostics(selector),
    );
}

export function activate(context: vscode.ExtensionContext) {
    let providers = registerProviders();
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration(section)) {
                providers.dispose();
                providers = registerProviders();
            }
        }),
        new vscode.Disposable(() => providers.dispose()),
    );
}

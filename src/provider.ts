import * as vscode from 'vscode';
import * as path from 'path';
import { targetUri } from './configuration';
import { completionAt, Identifier } from './parser';
import { parseDocument, range, readTemplate } from './templates';

class FragmentLink extends vscode.DocumentLink {
    constructor(selection: vscode.Range, readonly uri: vscode.Uri, readonly name: string) {
        super(selection);
    }
}

async function definition(uri: vscode.Uri, name: string) {
    const template = await readTemplate(uri);
    const id = template?.definitions.find(d => d.name === name);
    return id && template?.location(id);
}

function at(id: Identifier | undefined, offset: number) {
    return id && id.start <= offset && offset <= id.end;
}

export class ThymeleafProvider implements vscode.DocumentLinkProvider, vscode.DefinitionProvider,
    vscode.CompletionItemProvider, vscode.ReferenceProvider {
    provideDocumentLinks(doc: vscode.TextDocument, token: vscode.CancellationToken) {
        const links: vscode.DocumentLink[] = [];
        const { definitions, references } = parseDocument(doc);
        for (const { template, fragment } of references) {
            if (token.isCancellationRequested) {
                return [];
            }
            const uri = targetUri(doc.uri, template?.name);
            if (!uri) {
                continue;
            }
            if (template) {
                const file = new vscode.DocumentLink(range(doc, template), uri);
                file.tooltip = template.name + path.extname(doc.uri.path);
                links.push(file);
            }
            if (fragment) {
                const selection = range(doc, fragment);
                let link: vscode.DocumentLink;
                if (template) {
                    // Resolve on click. An edit in the target can move the definition
                    // without changing the source document or its link ranges.
                    link = new FragmentLink(selection, uri, fragment.name);
                } else {
                    const local = definitions.find(d => d.name === fragment.name);
                    if (!local) {
                        continue;
                    }
                    const line = doc.positionAt(local.start).line + 1;
                    link = new vscode.DocumentLink(selection, uri.with({ fragment: String(line) }));
                }
                link.tooltip = 'Thymeleaf Fragment "' + fragment.name + '" [' + path.basename(uri.path) + ']';
                links.push(link);
            }
        }
        return links;
    }

    async resolveDocumentLink(link: vscode.DocumentLink, token: vscode.CancellationToken) {
        if (!(link instanceof FragmentLink)) {
            return link;
        }
        const location = await definition(link.uri, link.name);
        if (token.isCancellationRequested) {
            return undefined;
        }
        const uri = location ? link.uri.with({ fragment: String(location.range.start.line + 1) }) : link.uri;
        const resolved = new vscode.DocumentLink(link.range, uri);
        resolved.tooltip = link.tooltip;
        return resolved;
    }

    async provideDefinition(doc: vscode.TextDocument, position: vscode.Position, token: vscode.CancellationToken) {
        const offset = doc.offsetAt(position);
        for (const { template, fragment } of parseDocument(doc).references) {
            if (!at(template, offset) && !at(fragment, offset)) {
                continue;
            }
            const uri = targetUri(doc.uri, template?.name);
            if (!uri) {
                return;
            }
            if (fragment && at(fragment, offset)) {
                const location = await definition(uri, fragment.name);
                return token.isCancellationRequested ? undefined : location;
            }
            return new vscode.Location(uri, new vscode.Position(0, 0));
        }
    }

    async provideCompletionItems(doc: vscode.TextDocument, position: vscode.Position, token: vscode.CancellationToken) {
        const context = completionAt(doc.getText(new vscode.Range(new vscode.Position(0, 0), position)));
        if (!context) {
            return;
        }
        const uri = targetUri(doc.uri, context.template);
        const template = uri && await readTemplate(uri);
        if (!template || token.isCancellationRequested) {
            return;
        }
        const suffix = doc.lineAt(position).text.slice(position.character).match(/^[\w-]*/)![0];
        const replacement = new vscode.Range(doc.positionAt(context.start), position.translate(0, suffix.length));
        return template.definitions.map(({ name }) => {
            const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Reference);
            item.range = replacement;
            item.detail = path.basename(uri.path);
            return item;
        });
    }

    async provideReferences(doc: vscode.TextDocument, position: vscode.Position,
        context: vscode.ReferenceContext, token: vscode.CancellationToken) {
        const offset = doc.offsetAt(position);
        const parsed = parseDocument(doc);
        const ref = parsed.references.find(r => at(r.fragment, offset));
        const name = ref?.fragment?.name ?? parsed.definitions.find(d => at(d, offset))?.name;
        const target = targetUri(doc.uri, ref?.template?.name);
        if (!target || !name) {
            return;
        }

        const results: vscode.Location[] = [];
        const folder = vscode.workspace.getWorkspaceFolder(doc.uri);
        const extension = path.extname(doc.uri.path);
        const files = folder && extension ? await vscode.workspace.findFiles(
            new vscode.RelativePattern(folder, '**/*' + extension), undefined, undefined, token,
        ) : [];
        const candidates = new Map(files.map(uri => [uri.toString(), uri]));
        candidates.set(doc.uri.toString(), doc.uri);
        candidates.set(target.toString(), target);
        for (const uri of candidates.values()) {
            if (token.isCancellationRequested) {
                return;
            }
            const file = await readTemplate(uri);
            if (!file) {
                continue;
            }
            if (context.includeDeclaration && uri.toString() === target.toString()) {
                const id = file.definitions.find(d => d.name === name);
                if (id) {
                    results.push(file.location(id));
                }
            }
            for (const { template, fragment } of file.references) {
                if (fragment?.name === name && targetUri(uri, template?.name)?.toString() === target.toString()) {
                    results.push(file.location(fragment));
                }
            }
        }
        return results;
    }
}

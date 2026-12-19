import * as vscode from 'vscode';
import { Identifier, ParsedTemplate, parseTemplate } from './parser';

// An open document is authoritative, including unsaved edits. A reopened file has
// a different TextDocument identity, even when its version starts at 1 again.
const cache = new WeakMap<vscode.TextDocument, { version: number; parsed: ParsedTemplate }>();

export function parseDocument(doc: vscode.TextDocument): ParsedTemplate {
    const entry = cache.get(doc);
    if (entry?.version === doc.version) {
        return entry.parsed;
    }
    const parsed = parseTemplate(doc.getText());
    cache.set(doc, { version: doc.version, parsed });
    return parsed;
}

export function range(doc: vscode.TextDocument, id: Identifier): vscode.Range {
    return new vscode.Range(doc.positionAt(id.start), doc.positionAt(id.end));
}

export interface Template extends ParsedTemplate {
    location(id: Identifier): vscode.Location;
}

// Read closed files without creating editor documents, especially for reference searches.
// Only cache open documents, whose versions we can track reliably.
export async function readTemplate(uri: vscode.Uri): Promise<Template | undefined> {
    const open = vscode.workspace.textDocuments.find(doc => doc.uri.toString() === uri.toString());
    if (open) {
        return {
            ...parseDocument(open),
            location: id => new vscode.Location(uri, range(open, id)),
        };
    }

    let text: string;
    try {
        text = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
    } catch (error) {
        if (error instanceof vscode.FileSystemError) {
            return undefined;
        }
        throw error;
    }
    return {
        ...parseTemplate(text),
        location(id) {
            const lines = text.slice(0, id.start).split(/\r\n?|\n/);
            const start = new vscode.Position(lines.length - 1, lines[lines.length - 1].length);
            return new vscode.Location(uri, new vscode.Range(start, start.translate(0, id.name.length)));
        },
    };
}

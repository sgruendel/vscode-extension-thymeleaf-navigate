export interface Identifier {
    name: string;
    start: number;
    end: number;
}

export interface Reference {
    template?: Identifier;
    fragment?: Identifier;
}

export interface ParsedTemplate {
    definitions: Identifier[];
    references: Reference[];
}

// Skip HTML comments and capture only complete, quoted Thymeleaf attributes.
const attributes = /<!--[\s\S]*?(?:-->|$)|\s(?:th:|data-th-)(fragment|replace|insert)\s*=\s*(?:"([^"]*)"|'([^']*)')/gd;
const definition = /^\s*([\w-]+)\s*(?:\([\s\S]*\))?\s*$/d;
const expression = /^\s*~\{\s*(?:([\w/-]+)\s*)?(?:::\s*([\w-]+)\s*(?:\([\s\S]*\)\s*)?)?\}\s*$/d;
const partial = /\s(?:th:|data-th-)(?:replace|insert)\s*=\s*['"]\s*~\{\s*(?:([\w/-]+)\s*)?::\s*([\w-]*)$/;

function identifier(match: RegExpExecArray, group: number, offset: number): Identifier {
    const [start, end] = match.indices![group]!;
    return { name: match[group], start: offset + start, end: offset + end };
}

export function parseTemplate(text: string): ParsedTemplate {
    const definitions: Identifier[] = [];
    const references: Reference[] = [];
    for (const attr of text.matchAll(attributes)) {
        if (!attr[1]) {
            continue;
        }
        const value = attr[2] ?? attr[3];
        const offset = attr.indices![attr[2] === undefined ? 3 : 2]![0];
        if (attr[1] === 'fragment') {
            const match = definition.exec(value);
            if (match) {
                definitions.push(identifier(match, 1, offset));
            }
        } else {
            const match = expression.exec(value);
            if (match) {
                const template = match[1] && match[1] !== 'this' ? identifier(match, 1, offset) : undefined;
                const fragment = match[2] ? identifier(match, 2, offset) : undefined;
                if (template || fragment) {
                    references.push({ template, fragment });
                }
            }
        }
    }
    return { definitions, references };
}

// The text ends at the cursor. The closing brace and quote can still be missing.
export function completionAt(text: string) {
    const match = partial.exec(text);
    if (match && text.lastIndexOf('<!--') <= text.lastIndexOf('-->')) {
        return { template: match[1] === 'this' ? undefined : match[1], start: text.length - match[2].length };
    }
}

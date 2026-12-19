import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTemplate, completionAt } from '../parser';

test('single and double quotes, data attributes and multiple definitions on one line', () => {
    const text = '<i th:fragment="one(a)"></i><b data-th-fragment=\'two-b(b)\'></b>';
    const { definitions } = parseTemplate(text);
    assert.deepEqual(definitions.map(d => d.name), ['one', 'two-b']);
    for (const def of definitions) {
        assert.equal(text.slice(def.start, def.end), def.name);
    }
});

test('multiline expressions preserve exact offsets, even for repeated names', () => {
    const text = `<div data-th-replace = '~{
        ui/card
        ::\tcard(
            title = \${title}
        )
    }'></div>`;
    const [ref] = parseTemplate(text).references;
    assert.equal(ref.template?.name, 'ui/card');
    assert.equal(ref.template?.start, text.indexOf('ui/card'));
    assert.equal(ref.fragment?.name, 'card');
    assert.equal(ref.fragment?.start, text.lastIndexOf('card'));
});

test('local, explicit this and file-only selections', () => {
    const text = '<i th:replace="~{ :: a }"><i data-th-insert=\'~{this::b}\'><i th:insert="~{ui/card}">';
    const refs = parseTemplate(text).references;
    assert.deepEqual(refs.map(r => [r.template?.name, r.fragment?.name]),
        [[undefined, 'a'], [undefined, 'b'], ['ui/card', undefined]]);
});

test('ignore unrelated attributes, comments, incomplete, dynamic and CSS selectors', () => {
    for (const text of [
        '<i data-path:replace="~{:: card}">',
        '<!-- <i th:insert="~{:: card}"> -->',
        '<i th:replace="~{:: card">',
        '<i th:replace="~{:: card.title}">',
        '<i th:replace="~{:: card(}">',
        '<i th:replace="~{page :: #card}">',
        '<i th:replace="~{page :: ${card}}">',
        '<i th:replace="~{../outside :: card}">',
    ]) {
        assert.deepEqual(parseTemplate(text).references, [], text);
    }
});

test('completion context accepts incomplete selectors only in fragment attributes', () => {
    const text = '<i data-th-insert=\'~{ui/button :: bu-t';
    assert.equal(completionAt(text)?.template, 'ui/button');
    assert.equal(completionAt(text)?.start, text.indexOf('bu-t'));
    const local = '<i th:replace="~{ :: ';
    assert.deepEqual(completionAt(local), { template: undefined, start: local.length });
    assert.equal(completionAt('<!-- <i th:insert="~{ :: ca'), undefined);
    assert.equal(completionAt('<i title="~{ :: ca'), undefined);
    assert.equal(completionAt('<i th:replace="~{ :: card}">'), undefined);
});

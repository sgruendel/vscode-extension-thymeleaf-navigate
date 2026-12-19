# Thymeleaf Navigation

[![CI Tests](https://github.com/sgruendel/vscode-extension-thymeleaf-navigate/actions/workflows/ci-tests.js.yaml/badge.svg)](https://github.com/sgruendel/vscode-extension-thymeleaf-navigate/actions/workflows/ci-tests.js.yaml)
[![Version](https://vsmarketplacebadges.dev/version/sgruendel.thymeleaf-navigate.svg)](https://marketplace.visualstudio.com/items?itemName=sgruendel.thymeleaf-navigate)
[![Installs](https://vsmarketplacebadges.dev/downloads-short/sgruendel.thymeleaf-navigate.svg)](https://marketplace.visualstudio.com/items?itemName=sgruendel.thymeleaf-navigate)

Navigate Thymeleaf 3 fragments in HTML or XML templates with VS Code 1.85 or later.

## Navigate fragments

Suppose `fragments/cards.html` defines a fragment.

```html
<article th:fragment="card(title)">
    <h2 th:text="${title}"></h2>
</article>
```

You can insert it into another template with a fragment expression.

```html
<div th:replace="~{fragments/cards :: card('Welcome')}"></div>
```

- **Open the file** with Ctrl+Click (Cmd+Click on macOS) on `fragments/cards`.
- **Jump to the definition** by clicking `card` with the same modifier or pressing F12 on the name.
  This works even if you have never opened the file.
- **Complete a fragment name** after `::`. Press Ctrl+Space to request suggestions manually.
- **Find all references** with Shift+F12 on a fragment definition or use. The search checks files with
  the same extension in the current workspace folder.
- **Check missing names** in the Problems panel. Warnings update when you edit a referenced template.

![Thymeleaf navigation demo](assets/images/demo.gif)

## Supported expressions

| Example | Destination |
| --- | --- |
| `th:insert="~{fragments/cards}"` | Entire template |
| `th:replace="~{fragments/cards :: card}"` | Named fragment in another template |
| `th:insert="~{:: card}"` | Fragment in the current file |
| `data-th-replace='~{this :: card}'` | Fragment in the current file |

The extension recognizes `th:fragment`, `th:insert`, `th:replace` and their `data-th-*` equivalents.
It accepts single or double quotes, multiline expressions and fragment arguments.
Local navigation also works in a standalone file outside a workspace.

CSS selectors such as `~{footer :: #copy-section}`, dynamic selectors such as `~{footer :: #{footer.admin}}`
and Thymeleaf syntax before version 3 are unsupported.

## Settings

The default settings match a typical Spring Boot project.

```json
{
    "thymeleaf-navigate.language": "html",
    "thymeleaf-navigate.fragmentsPath": "src/main/resources/templates"
}
```

Set `thymeleaf-navigate.language` to the VS Code language ID of your templates, for example `xml`.
The extension uses the source file's extension when resolving other templates.

Set `thymeleaf-navigate.fragmentsPath` relative to the workspace folder containing the source file.
For example, use `"views"` to resolve `fragments/cards` from an HTML file to `views/fragments/cards.html`.
In a multi-root workspace you can configure a different path for each folder.

## Development

Use Node.js 24 and run `npm ci`. Press F5 in VS Code to launch an Extension Development Host.

| Command | Purpose |
| --- | --- |
| `npm run test:parser` | Compile and test the parser without starting VS Code |
| `npm test` | Compile, lint, run parser tests and launch the integration suite in an isolated profile |
| `npm run package` | Build a clean VSIX without publishing it |

Local integration tests use VS Code Insiders by default. Set `VSCODE_TEST_VERSION` to `stable` or
`1.85.0` to test another build. The first run downloads the selected build.
On headless Linux, use `xvfb-run -a npm test`.

CI runs Stable on Linux, macOS and Windows, plus the minimum version and Insiders on Linux.
Keep `@types/vscode` aligned with the minimum editor version. The test runner uses Mocha 11
for compatibility with the Node.js runtime in VS Code 1.85.

See the [changelog](CHANGELOG.md) for release history.

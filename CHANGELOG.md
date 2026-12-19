# Change Log

All notable changes to the "thymeleaf-navigate" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [1.4.0] - 2026-12-19

### Added

- Press F12 to open a template or jump to a fragment definition. Use Shift+F12 to find references.
- Complete fragment names after `::` with Ctrl+Space.
- See warnings for missing templates and fragments in the editor and Problems panel.
- Use `data-th-*` attributes, single quotes and multiline fragment expressions.
- Navigate local fragments in standalone files and configure a templates path per workspace folder.

### Fixed

- Jump to the correct line on the first click, even when the target template has never been opened.
- Follow moved definitions and refresh warnings after unsaved edits in another template.
- Resolve templates relative to the source file's workspace folder in multi-root projects.
- Recognize multiple fragment definitions on one line and ignore incomplete expressions and HTML comments.

## [1.3.1] - 2024-01-21

### Fixed

-   fragment expression without selector does not work [#5](https://github.com/sgruendel/vscode-extension-thymeleaf-navigate/issues/5)

## [1.3.0] - 2024-01-21

### Fixed

-   multi-line Fragment Selectors Not Recognized [#1](https://github.com/sgruendel/vscode-extension-thymeleaf-navigate/issues/1)
-   referencing current template via 'this::' [#4](https://github.com/sgruendel/vscode-extension-thymeleaf-navigate/issues/4)

## [1.2.0] - 2024-01-12

### Added

-   tooltips for links
-   separate links to file defining fragment and fragment itself

## [1.1.1] - 2024-01-10

### Added

-   settings for language and fragments path

## [1.0.4] - 2023-12-31

-   Initial release

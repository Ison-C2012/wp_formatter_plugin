# ローカルWordPress検証環境

WordPress Playground（PHP WASM + SQLite）で実際のWordPress管理画面を動かします。システムへのPHP・MySQL・Dockerの導入は不要です。

## インストール済みの構成
- WordPress 7.1.1
- PHP 8.3.33 / SQLite
- Classic Editor 1.7.0（エディター切替を許可）
- WordPress Formatter（このリポジトリのソース）
- Playground CLI 3.1.55
- Node.js 24.21.0 / npm 11.19.1（プロジェクト内）
- Playwright 1.63.0 / Chromium 153

## 起動とアクセス
```sh
npm run dev
```
管理画面: http://127.0.0.1:9400/wp-admin/

検証専用アカウントはユーザー名 `admin`、パスワード `password`。起動スクリプトは127.0.0.1だけで待ち受けます。停止は起動したターミナルで Ctrl+C。

- ブロックの新規投稿: http://127.0.0.1:9400/wp-admin/post-new.php
- クラシックの新規投稿: http://127.0.0.1:9400/wp-admin/post-new.php?classic-editor=1&classic-editor__forget=1
- 辞書設定: http://127.0.0.1:9400/wp-admin/options-general.php?page=wpf-dictionary

投稿一覧の「編集（ブロック／クラシック）」や編集画面の切替メニューからも変更できます。英語表示の環境では「Edit (block editor)」「Edit (classic editor)」です。

## 編集内容の反映
開発依存や環境データをWeb公開しないよう、プラグインファイルだけを `.local/plugin` にコピーしてマウントしています。

```sh
npm run dev:sync
```
実行後に編集画面を再読み込みしてください。サーバー再起動時にも同期します。

WordPress本体・投稿・設定は `.local/wordpress` に保存され、再起動しても維持されます。Playgroundのダウンロードキャッシュは `~/.wordpress-playground` です。ブラウザは `.local/browsers` に格納します。

## テスト
起動中の環境に対して実行します。
```sh
npm test
npm run lint:php
npm run test:e2e
npm run package
```
ブラウザテストは検証用の下書きを作成し、辞書の保存テスト後に元の辞書へ戻します。開発専用環境で実行してください。HTMLレポートは `playwright-report/index.html`、失敗時のスクリーンショット・トレースは `test-results/` に出力します。

制限付きの実行環境では、ダウンロード・サーバー起動・ブラウザ実行・PHP WASMの内部通信にサンドボックス外での実行許可が必要です。

## 別の環境で再構築する場合
Node.js 24.18以上とnpm 11.16以上を用意して `npm ci` を実行し、ブラウザを導入します。
```sh
PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/browsers" npx playwright install chromium
npm run dev
```
Linuxで共有ライブラリが不足する場合はPlaywrightが案内するOS依存パッケージを導入してください。この環境では追加のOSパッケージは不要でした。

## 検証の範囲
SQLiteを使う開発環境です。MySQL/MariaDB、本番テーマ、独自ブロック、旧WordPressバージョンでの互換性は別途確認が必要です。

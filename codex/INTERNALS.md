# WordPress Formatter 内部説明

現行実装（0.1.1）の辞書管理、ファイルの役割、処理の流れをまとめます。パスはこのディレクトリからの相対パスです。

## 1. JSON辞書はどこで追加するか

### 運用中のサイトに追加する場合

WordPress管理画面の **「設定 → Formatter 辞書」** を使います。

ローカル環境: http://127.0.0.1:9400/wp-admin/options-general.php?page=wpf-dictionary

1. JSON編集欄の配列に項目を追加します。
2. 「変更を保存」を押します。
3. 開いていた投稿編集画面を再読み込みし、「チェック」を実行します。

例として、次の配列には3つの置換ルールが入っています。既存の辞書を残す場合は、既存配列に必要な項目だけ追加してください。

```json
[
  { "variant": "予め", "preferred": "あらかじめ", "note": "ひらがなに統一" },
  { "variant": "行なう", "preferred": "行う", "note": "送り仮名を統一" },
  { "variant": "wordpress", "preferred": "WordPress", "note": "製品名を維持" }
]
```

| キー | 意味 | 必須か |
| --- | --- | --- |
| `variant` | 修正対象の表記 | 必須。空でない文字列 |
| `preferred` | 採用する表記 | 必須。空でない文字列 |
| `note` | 候補一覧に表示する理由 | 任意。指定する場合は文字列 |

JSONなので、文字列はダブルクォートで囲み、コメントや末尾の余分なカンマは入れません。空配列 `[]` は許可されます。この場合、辞書による修正はなくなりますが、英字・記号・数字の変換は続きます。

### JSONファイルから読み込む場合

設定画面の「JSONファイルを読み込む」でファイルを選び、その後「変更を保存」を押します。

**読み込みは編集欄全体の置き換えです。既存の辞書に自動で追記・統合はしません。** 既存の項目を残す場合は、読み込むファイルに既存分と追加分の両方を含めます。

「JSONを書き出す」は、現在の編集欄の内容を `dictionary.json` としてダウンロードします。保存前の編集内容も書き出されます。ファイル選択時はJSONとして読めるかを確認し、項目の形式や重複などは保存時に検証します。

### プラグインに同梱する初期辞書を変える場合

ソースの [data/dictionary.json](data/dictionary.json) を編集します。

ただし、**管理画面で一度でも辞書を保存したサイトでは、データベース内の辞書が優先されます。初期辞書ファイルを変更しただけでは、そのサイトの辞書は更新されません。**

初期辞書の変更を既存サイトにも反映したい場合は、更新したJSONを設定画面で読み込み、保存します。プラグイン更新時にサイト独自の辞書を自動で上書きする処理はありません。

### 辞書の保存先と読込順序

[formatter.php](formatter.php) の `wpf_dictionary()` が次の順序で取得します。

1. WordPressのoption名 `wpf_dictionary` に保存されたJSON文字列。
2. そのoptionが存在しなければ `data/dictionary.json`。

通常はデータベースの `wp_options` テーブルに保存されます。テーブル接頭辞はサイトによって異なります。管理画面で保存しても、同梱のJSONファイル自体は変更されません。

編集画面を開いた時点の辞書が `window.WPFConfig.dictionary` に渡されます。そのため、別タブで辞書を更新した後は編集画面の再読み込みが必要です。

### 辞書の優先順位と制約

- URLやコードなどの保護対象は辞書より先に除外します。
- 文章の各位置で、長い表記から照合します。正規表現ではなく文字列一致で、大文字・小文字も区別します。
- `preferred` 自体も照合対象にし、すでに正しい表記は変更しません。
- 辞書で採用した表記には、その後の英数字・記号変換を適用しません。例の `WordPress` は半角のままです。
- 置換結果を同じ処理の中で再び辞書置換することはありません。
- 重複する `variant`、空の必須項目、推奨表記に未解決のゆれ表記が含まれる組み合わせは拒否します。
- 文脈や日本語の単語境界は解析しません。一般的すぎる短い語の登録には、実際の文章で確認が必要です。

## 2. ディレクトリとファイルの役割

| パス | 役割 |
| --- | --- |
| [formatter.php](formatter.php) | WordPressへの登録、設定画面、辞書の保存・読込、権限とnonceの確認、JS/CSSの読込 |
| [assets/formatter.js](assets/formatter.js) | 両エディター共通の校正処理。辞書照合、英字・記号・数字変換、HTML内の文章処理 |
| [assets/editor.js](assets/editor.js) | エディターからの取得・反映、候補一覧、個別／一括適用、取り消し、場所移動 |
| [assets/settings.js](assets/settings.js) | 設定画面のJSONファイル読み込み・書き出し |
| [assets/editor.css](assets/editor.css) | 校正パネルの余白、ボタン、候補一覧の見た目 |
| [data/dictionary.json](data/dictionary.json) | 初期辞書 |
| [tests/formatter.test.js](tests/formatter.test.js) | Node.jsで実行する共通変換テスト |
| [tests/html.html](tests/html.html) | ブラウザで実行するHTML処理のテスト |
| [tests/e2e/editor.spec.cjs](tests/e2e/editor.spec.cjs) | WordPress画面を操作するPlaywrightテスト |
| [playwright.config.cjs](playwright.config.cjs) | テスト先URL、ブラウザ、タイムアウト、レポートなどの設定 |
| [package.json](package.json) / [package-lock.json](package-lock.json) | 開発用コマンドと依存パッケージの固定 |
| [dev/start.mjs](dev/start.mjs) | Playground起動、PHP・WordPressバージョンとマウントの指定 |
| [dev/blueprint.json](dev/blueprint.json) | FormatterとClassic Editorの有効化、エディター切替などの初期設定 |
| [dev/loopback.cjs](dev/loopback.cjs) | 開発サーバーの待受先を127.0.0.1に限定 |
| [dev/sync.mjs](dev/sync.mjs) | ソースを検証環境のプラグイン用ディレクトリへコピー |
| [dev/lint-php.mjs](dev/lint-php.mjs) | PHP WASMを使った構文検査 |
| [dev/package.mjs](dev/package.mjs) | 配布ZIPの作成 |
| `dist/wordpress-formatter.zip` | 配布用成果物。ソースを変更しても自動では更新されない |
| `.local/plugin/` | 検証環境で使うソースのコピー。普段はこちらを直接編集しない |
| `.local/wordpress/` | 検証用WordPress本体・投稿・設定などの永続データ |
| `.local/browsers/` | テスト用Chromiumなど |
| `node_modules/` | 開発ツールの依存パッケージ |
| `test-results/` / `playwright-report/` | ブラウザテストの生成結果 |

`.local/`、`node_modules/`、テストの生成結果は `.gitignore` の対象です。実際に配布するファイルの一覧は `dev/package.mjs` にあります。WordPress上で校正するためにNode.jsを動かす必要はありません。

## 3. どの関数に何があるか

### `formatter.php`：WordPressとの接続

| 名前・フック | 実装内容 |
| --- | --- |
| ファイル冒頭のプラグインヘッダー | プラグイン名、バージョン、必要環境 |
| `wpf_dictionary()` | 保存済み辞書または初期辞書の取得 |
| `admin_menu` | 「設定 → Formatter 辞書」の登録 |
| `wpf_settings()` | 設定画面のHTML、POSTされた辞書の検証、`update_option()`で保存 |
| `add_meta_boxes` | クラシック用の校正パネルの置き場所を追加 |
| `admin_enqueue_scripts` | 編集画面の判定、必要なJS/CSSを読込、`WPFConfig`に辞書とエディター種別を設定 |

辞書編集は `manage_options` 権限を持つ利用者向けです。保存時は `check_admin_referer()` でも検証します。

### `assets/formatter.js`：共通の校正処理

公開名はブラウザでは `window.WPFFormatter`、Node.jsのテストでは `module.exports` です。

| 関数 | 入力と結果 |
| --- | --- |
| `validate(rows)` | 辞書配列を検証し、不正なら例外を投げる |
| `changes(text, rows)` | 文字列と辞書から修正候補の配列を返す。入力文字列は変更しない |
| `apply(text, edits)` | 選んだ候補を後方から適用し、修正後の文字列を返す |
| `html(source, rows, selected)` | HTMLを解析し、テキスト部分の候補と修正後HTMLを返す。`selected`で適用候補を限定できる |
| `narrow(s)` | 内部用。数値の正規化で全角ASCII相当の文字を半角へ変換 |

`changes()` の候補は `{ start, end, from, to, reason }` です。位置はJavaScript文字列のインデックス（UTF-16コード単位）です。`html()` はHTML内のテキストのまとまりを識別する `group` も付けます。

`changes()` は左から順に、URL等の保護 → 辞書 → 数字 → 英字・記号を判定します。数字の正規表現は関数内の `number`、英字・記号の対象は `/[A-Za-z!?()]/` にあります。

`html()` はDOMを作り、段落や表セルなどの境界で文章を区切ります。`code`、`pre`、`script`等は除外し、属性やコメントを校正処理へ渡しません。装飾をまたぐ文字列は連結して照合します。置換文字列を先頭のテキストノードへ入れる実装なので、複数ノードにまたがる置換では装飾がかかる範囲が変わる場合があります。タグそのものは残りますが、元のHTMLのバイト単位での保持を保証する処理ではありません。

### `assets/editor.js`：取得・反映と画面操作

| 名前 | 実装内容 |
| --- | --- |
| `fields` | 対応ブロック名と、文章が入る属性名の対応表 |
| `containers` | 入れ子の文章を走査するための、対応コンテナーブロックの一覧 |
| `classicEditor()` | TinyMCEの本文エディターを取得 |
| `units()` | 校正対象の文章と、それぞれの読み書き・場所移動の関数をまとめる |
| `units()`内の`add()` | `RichTextData`をHTML文字列に変換し、共通形式へ揃える |
| `mount(host)` | 候補一覧、ボタン、通知欄を組み立てる |
| `mount()`内の`inspect()` | 辞書検証、文章取得、候補生成と表示 |
| `mount()`内の`apply()` | チェック後の編集を検知し、候補を反映、取り消し用の値を保持 |
| `PanelContent()` / `Panel()` | ブロック用サイドバーの登録と、表示時の初期化 |
| 末尾の`boot()` | クラシック用メタボックス内の初期化 |

ブロックでは `core/editor` からタイトルを、`core/block-editor` からブロックを取得します。修正は `editPost()` または `updateBlockAttributes()` を通して反映します。表のセルは入れ子の配列なので、`core/table` の専用処理があります。

クラシックでは、タイトルは `#title`、テキスト編集は `#content`、ビジュアル編集はTinyMCEの `getContent()` / `setContent()` を使います。ビジュアル編集への反映は `undoManager.transact()` で囲みます。

プラグインの「直前の修正を戻す」は、パネル内の `undo` 配列から元の値を復元します。履歴はデータベースに保存しません。修正後に対象フィールドが手動で変わっていた場合は復元を中止します。

## 4. 処理全体の流れ

```text
WordPressの保存済み辞書（なければ初期JSON）
    ↓ formatter.php
編集画面の WPFConfig.dictionary
    ↓ 「チェック」
editor.js の units() でタイトル・本文などを取得
    ↓
formatter.js の changes() / html() で候補を作る
    ↓
editor.js で候補を表示
    ↓ 「適用」または「一括適用」
チェック時の値と現在値を比較 → 一致すれば修正を反映
    ↓
利用者がWordPressの通常操作で保存
```

校正内容を送る専用APIや、公開ページを表示するたびに自動変換する処理はありません。変更するのは編集中の原稿です。

## 5. 機能を変更するときの入口

| やりたいこと | 主に変更する場所 |
| --- | --- |
| サイトの辞書に単語を追加 | WordPressの「設定 → Formatter 辞書」 |
| 新規導入向けの初期辞書を追加 | `data/dictionary.json` |
| 全角にする記号を増やす | `assets/formatter.js` の `changes()` |
| 数字の区切りや桁数の規則を変える | 同上の `number` と `narrow()` 周辺 |
| URL等の保護範囲を変える | 同上の `protectedText` |
| 校正しないHTML要素を増やす | 同上の `html()` 内の `node.matches()` |
| 対応ブロックを増やす | `assets/editor.js` の `fields`。複雑な属性は`units()`に専用の取得・反映処理も追加 |
| 候補表示やボタン操作を変える | 同上の `mount()` と `assets/editor.css` |
| 辞書の項目・検証条件を変える | `formatter.php`の保存処理と`assets/formatter.js`の`validate()`の両方 |
| JSONファイル入出力を変える | `assets/settings.js` |
| 検証環境のPHP・WordPressバージョンを変える | `dev/start.mjs`。既存環境をそのまま別バージョンに上書きする用途ではなく、別の保存先での検証を検討 |

未対応・共有・外部データのブロック、テーマのメニューやサイト名などは、文章の保存元を調査してから対応を追加します。属性をすべて文字列置換するとURLや設定値まで変わるため、表示文の属性を指定する方式にしています。

## 6. ソースを変更してから確認するまで

1. このディレクトリ直下のソースを編集します。
2. 起動していなければ `npm run dev`。起動済みなら `npm run dev:sync`。
3. WordPressの編集画面を再読み込みして確認します。
4. 変更に応じて `npm test`、`npm run lint:php`、`npm run test:e2e` を実行します。
5. 配布する場合は `npm run package` でZIPを作り直します。

初期辞書ファイルを変更した場合も、保存済み辞書があるサイトでは設定画面からの読み込み・保存が別途必要です。コードの同期と辞書の保存は別の操作です。

## 関連資料

- [README.md](README.md)：利用方法と対応範囲
- [PLAN.md](PLAN.md)：実装計画と残っている作業
- [dev/README.md](dev/README.md)：ローカル環境の起動・ログイン・テスト手順
- [dev/VERIFICATION.md](dev/VERIFICATION.md)：確認した動作と未検証項目

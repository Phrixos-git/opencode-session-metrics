# opencode-session-metrics

OpenCode V2 Desktop のセッション右側に「セッション分析」パネルを追加するプラグインです。コンテキストの使用量と推定内訳、ツール別・シェルコマンド別の呼び出し回数、処理時間、トークン数と費用、スキルの一覧と読み込み回数、サブエージェントの概要を表示します。仕様は [docs/design.md](docs/design.md) にあります。

GUI プラグイン API は実験的な機能です。

## 開発

```sh
npm install
npm test           # 単体テスト
npm run typecheck  # 型検査
npm run build      # dist/gui-experimental.cjs を作る
```

## OpenCode Desktop で使う

この手順は OpenCode V2 Desktop 向けです。ビルドには Node.js 22.12 以上と npm を使います。別の場所にリポジトリを置いた場合は、以下の絶対パスを置き換えてください。

### 1. プラグインをビルドする

```sh
cd /home/Arietis/Documents/OpenCode/opencode-session-metrics
npm ci
npm run build
```

ビルドが成功すると `dist/gui-experimental.cjs` が作成されます。

### 2. グローバル設定に追加する

`~/.config/opencode/opencode.json` または `~/.config/opencode/opencode.jsonc` のうち、すでに使っているファイルを編集します。どちらもなければ `opencode.jsonc` を作成します。既存の `plugins` 配列がある場合は、ほかの項目を残してこのプラグインの項目だけを追加してください。

```jsonc
{
  "plugins": [
    { "package": "/home/Arietis/Documents/OpenCode/opencode-session-metrics" }
  ]
}
```

指定するのはリポジトリの絶対パスです。ビルドした `.cjs` ファイルや `dist` ディレクトリは指定しません。`cli.json` やプロジェクト個別の設定ではなく、Desktop が使うグローバル設定に追加してください。

### 3. セッション分析を開く

1. Desktop でローカルのセッションを開きます。
2. コマンドパレットで「セッション分析を開く」（英語表示では `Open session analysis`）を実行します。セッションの右側にパネルが開きます。
3. パネル上部の「表示設定」で項目ごとの表示を切り替えます。コマンドパレットの「セッション分析の設定を開く」からも同じ画面を開けます。

「送信前の入力内訳（推定）」が「計測前」の場合は、そのセッションでメッセージを送信し、応答後に確認してください。「サブエージェント」は子セッションがある場合だけ表示され、初期状態では折りたたまれています。

### コマンドが見つからないとき

- Desktop のローカルサーバーを選び、設定の **Extensions → Plugins** で `session-metrics` の読み込み状態とスイッチを確認します。読み込みに失敗している場合は、表示されるエラーを確認し、原因を直してから `Reload` を実行します。
- 一覧に表示されない場合は、グローバル設定に指定したパスと `dist/gui-experimental.cjs` の有無を確認します。設定の変更は自動で反映されます。

GUI の読み込み方法は [OpenCode の公式ドキュメント](https://opencode.ai/docs/build/plugins/gui#where-gui-entries-load) を参照してください。

# opencode-session-metrics

OpenCode V2 Desktop のセッション右側に「セッション分析」パネルを追加するプラグインです。コンテキストの使用量と推定内訳、スキルの一覧と読み込み回数、ツール別・シェルコマンド別の使用率を表示します。仕様は [docs/design.md](docs/design.md) にあります。

GUI プラグイン API は実験的な機能です。

## 開発

```sh
npm install
npm test           # 単体テスト
npm run typecheck  # 型検査
npm run build      # dist/gui-experimental.cjs を作る
```

## 導入

`npm run build` のあと、グローバル設定 `~/.config/opencode/opencode.jsonc` の `plugins` にこのディレクトリを追加します。Desktop はグローバル設定のプラグインだけ GUI 部分を読み込みます。

```jsonc
{
  "plugins": [{ "package": "/path/to/opencode-session-metrics" }],
}
```

Desktop のコマンドパレットで「セッション分析を開く」を実行すると、パネルが開きます。

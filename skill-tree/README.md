# 機能スキルツリー

GitHub の Issue から、プロダクトの機能・依存関係・選択肢・開発状況を「スキルツリー」として表示するページです。
Issue や PR が変わると GitHub Actions が自動でデータを作り直し、GitHub Pages のページが最新の状態になります。

- ノードの色で状態がわかる（着手できる／進行中／ブロック中／検討中の選択肢／完了／不採用）
- ノードを押すと、前提と「それが終わると着手できるもの」が強調され、Issue・PR へのリンクが出る
- 何も選んでいないときは「着手できるもの」「決めるべき選択肢」「多くの作業を止めているもの」を一覧表示
- ドラッグで移動、ホイール／ピンチで拡大縮小、子 Issue を持つノードは右端の「−」で折りたたみ
- 検索欄に機能名か `#番号` を入れて Enter で、そのノードへ移動

## ファイル構成

```
.github/workflows/skill-tree.yml   # 自動更新と GitHub Pages への公開
skill-tree/index.html              # 表示ページ（このファイル1つで動く）
skill-tree/fetch-tree.mjs          # GitHub API から tree.json を作るスクリプト
skill-tree/README.md               # この説明
```

## セットアップ（GitHub Pages で常に最新を見る）

1. 上の構成どおりにファイルを置き、デフォルトブランチ（main など）にコミットしてプッシュする
   - Issue の変更や定期実行で動くワークフローは、デフォルトブランチにあるものしか使われません
2. リポジトリの **Settings → Pages → Build and deployment → Source** を「**GitHub Actions**」にする
3. **Actions** タブで「skill-tree」を選び、「**Run workflow**」で一度手動実行する
4. build と deploy が成功したら、Settings → Pages に出る URL（通常 `https://オーナー名.github.io/リポジトリ名/`）を開く

トークンの登録は不要です。ワークフローが自動で発行されるトークン（`GITHUB_TOKEN`）を使います。

### 更新されるタイミング

| きっかけ | 内容 |
|---|---|
| Issue の操作 | 作成・編集・クローズ・再オープン・ラベルの付け外し |
| PR の操作 | 作成・編集・クローズ（マージ）・再オープン・下書きとレビュー待ちの切り替え |
| 定期実行 | 3時間ごと（sub-issues や Blocked by の変更だけでは起動しないことがあるため） |
| 手動 | Actions タブの「Run workflow」 |

反映まではおおむね1〜2分です。定期実行の間隔は `skill-tree.yml` の `cron`（UTC）で変更できます。
`skill-tree/` 以外のフォルダに置く場合は、`skill-tree.yml` の `cp skill-tree/index.html` と `node skill-tree/fetch-tree.mjs` の2か所も書き換えてください。

## 手元で使う（Pages を使わない場合）

Node.js 18 以上が必要です。追加パッケージは不要です。

```sh
GITHUB_TOKEN=github_pat_xxx node skill-tree/fetch-tree.mjs owner/repo tree.json
# 特定のラベルが付いた Issue だけにする場合
GITHUB_TOKEN=github_pat_xxx node skill-tree/fetch-tree.mjs owner/repo tree.json --label roadmap
```

できた `tree.json` を、ページ右上の「データを読み込む」→「JSONを貼り付け」からファイルで選ぶか、中身を貼り付けて表示します。
トークンは fine-grained token で、対象リポジトリの **Issues** と **Pull requests** の読み取り権限があれば足ります。公開リポジトリならトークンなしでも動きますが、API の回数制限（1時間60回）にかかりやすくなります。

`index.html` と `tree.json` を同じフォルダに置いて Web サーバーで配信すると、ページを開いたときに自動で読み込まれます。

## GitHub 側での書き方

| 表したいこと | 書き方 |
|---|---|
| 機能の親子 | sub-issues（親 Issue に子 Issue を追加） |
| 前提・依存 | Issue の Relationships で「Blocked by」を設定 |
| 選択肢 | 案ごとの Issue に同じラベル `option:グループ名`（例: `option:payment`）を付ける |
| 採用した案 | ラベル `selected`（着手した案・完了した案も自動で採用扱い） |
| 不採用の案 | 「Close as not planned」で閉じる、またはラベル `rejected` |
| 進行中 | PR の本文かタイトルに `Closes #12`、ブランチ名を `12-xxx` や `issue-12`、またはラベル `in progress` |

PR との結び付けは、本文・タイトルの `close` / `closes` / `closed` / `fix` / `fixes` / `fixed` / `resolve` / `resolves` / `resolved` に続く `#番号` と、ブランチ名から判定します。
GitHub の Issue 画面にある「Create a branch」で作ったブランチ（`12-xxx` の形）はそのまま認識されます。

### 状態の判定ルール

上から順に判定し、最初に当てはまったものになります。

| 状態 | 条件 |
|---|---|
| 不採用 | not planned で Closed、ラベル `rejected`、または同じ選択肢グループで別の案が採用済み |
| 完了 | Closed |
| 検討中の選択肢 | 選択肢グループのどの案もまだ採用されていない |
| 進行中 | 開いている PR（下書きを含む）がある、ラベル `in progress` などがある、または子 Issue のどれかが進行中か完了 |
| ブロック中 | Blocked by の Issue のうち、完了も不採用もしていないものがある |
| 着手できる | 上のどれにも当てはまらない Open の Issue |

進行中とみなすラベルは `in progress` / `wip` / `doing` / `進行中`、採用は `selected` / `採用`、不採用は `rejected` / `不採用` / `wontfix` です（大文字小文字は区別しません）。変えたい場合は `index.html` 冒頭の `SEL` / `REJ` / `WIP` を編集してください。

## tree.json の形式

スクリプトを使わずに、他のツールからデータを作ることもできます。

```json
{
  "repo": "owner/repo",
  "generatedAt": "2026-12-05T10:00:00Z",
  "issues": [
    {
      "id": "12",
      "title": "カレンダー表示",
      "url": "https://github.com/owner/repo/issues/12",
      "state": "open",
      "stateReason": null,
      "labels": ["option:view"],
      "assignees": ["kimura"],
      "parent": "10",
      "blockedBy": ["11"],
      "prs": [
        { "number": 55, "title": "週表示カレンダー", "url": "https://github.com/owner/repo/pull/55",
          "state": "open", "draft": false, "merged": false }
      ]
    }
  ]
}
```

- `id` は番号（文字列でも数値でも可）。別リポジトリの Issue は `owner/repo#7` の形
- `state` は `open` か `closed`、`stateReason` は `completed` か `not_planned`
- `parent` と `blockedBy` は `id` で指定。データにない Issue を指定すると「このデータにない Issue」として前提に数えます

## 注意点

- **プラン**: 非公開リポジトリで GitHub Pages を使うには GitHub Pro / Team / Enterprise が必要です（無料プランは公開リポジトリのみ）。
- **ページの公開範囲**: 非公開リポジトリから作ったページでも、通常は誰でも見られる公開ページになり、Issue のタイトルや担当者名が外から見えます。閲覧をリポジトリにアクセスできる人に限定できるのは GitHub Enterprise Cloud です。それ以外で社外秘にしたい場合は Pages を使わず、「手元で使う」の方法にしてください。
- **Actions の実行時間**: 非公開リポジトリでは、プランの無料枠から実行時間が差し引かれます（1回あたり1分前後）。
- **取得件数の上限**: Issue は最大1,000件、PR は最大500件まで読み込みます。多い場合は `--label` で対象を絞ってください。
- **ブラウザからの直接取得**: 「データを読み込む」→「GitHubから直接取得」は、ページを自分の Web サーバーや GitHub Pages に置いたときだけ使えます。claude.ai 上で開いたページからは外部への通信が制限されているため使えません。

## うまく動かないとき

| 症状 | 確認すること |
|---|---|
| Settings → Pages に「GitHub Actions」が出ない | 組織の管理者が Actions や Pages を無効にしていないか |
| build が 404 や 403 で失敗する | ワークフローがデフォルトブランチにあるか、`permissions` が書き換わっていないか |
| ページにサンプルデータが表示される | `tree.json` が `index.html` と同じ場所に公開されているか（deploy の成果物を確認） |
| 親子や依存が反映されない | 定期実行を待つか、「Run workflow」で手動実行する |
| PR が Issue に結び付かない | PR 本文の `Closes #番号` かブランチ名の付け方を確認する |

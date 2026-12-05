# skill-tree デモ

[機能スキルツリー](skill-tree/README.md) を試すための、小さな TODO アプリのリポジトリです。

- `app/index.html` … TODO アプリ本体（ブラウザで開くだけで動きます）
- `skill-tree/` … Issue からスキルツリーを作るページとスクリプト
- `.github/workflows/skill-tree.yml` … Issue・PR が変わるとスキルツリーを作り直して GitHub Pages に公開

## Issue の構成

TODO アプリの機能を Issue にしてあり、スキルツリーの状態がひと通り出るようにしています。

| 状態 | 例 | どう表しているか |
|---|---|---|
| 完了 | タスクを追加する / タスクを完了にする | Close 済み（後者はマージした PR で自動 Close） |
| 進行中 | タスクを削除する | 下書き PR（ブランチ名 `番号-delete-task`） |
| 着手できる | 絞り込み、OS の設定に合わせる | 前提が完了している Open の Issue |
| ブロック中 | タスクを編集する、複数端末で同期 | Blocked by の Issue が未完了 |
| 検討中の選択肢 | localStorage / サーバー保存 | ラベル `option:storage`、どちらも未採用 |
| 不採用 | 手動切り替え、ドラッグで並べ替え | 同じグループの別案が `selected`／Close as not planned |

## 試してみること

- 「ブラウザ（localStorage）に保存」に `selected` ラベルを付ける → その案が着手できるようになり、もう一方は不採用になる
- 「保存先を決める」を Close する → 「期限の表示」が着手できるようになる
- 「タスクを削除する」の PR をマージする → 完了になり、「タスクを編集する」が着手できるようになる
- 新しい Issue を作り、どれかの Issue の sub-issue や Blocked by に設定する（反映は定期実行か手動の Run workflow 後）

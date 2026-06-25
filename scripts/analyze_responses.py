"""survey_responses.csv の簡易集計と棒グラフ生成スクリプト。

前提:
- 入力: data/survey_responses.csv
- Supabase API から取得したCSV、または Supabase Table Editor からExportしたCSVを使う
- AGGREGATE_EVENT_ID / AGGREGATE_ENVIRONMENT が設定されていれば絞り込む
- answers カラム内の questionId ごとに集計する
- 全質問の横棒グラフを1枚にまとめて outputs/{event_id}/chart.png に出力する
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import matplotlib
import matplotlib.pyplot as plt
import pandas as pd
from matplotlib import font_manager

from aggregate_cli import init_aggregate_env

INPUT_CSV = Path("data/survey_responses.csv")
OUTPUT_DIR = Path("outputs")

EVENT_SURVEY_METADATA: dict[str, dict[str, dict[str, list[str] | str]]] = {
    "natori-park": {
        "titles": {
            "q1": "今日は何名様でのご来場ですか？",
            "q2": "お子様の年齢について、当てはまる年代は？",
            "q3": "本日はどこからお越しいただきましたか？",
            "q4": "何回目のご利用ですか？",
        },
        "short_titles": {
            "q1": "Q1. ご来場人数",
            "q2": "Q2. お子様の年齢",
            "q3": "Q3. ご来訪エリア",
            "q4": "Q4. ご利用回数",
        },
        "options_order": {
            "q1": ["1人", "2人", "3人", "4名以上"],
            "q2": ["0~1歳", "2~3歳", "4~6歳", "7歳以上"],
            "q3": ["名取市内", "仙台市内", "それ以外の地域"],
            "q4": ["初めて", "2回目", "3回目", "4回以上"],
        },
    },
    "ibaraki-vanilladome": {
        "titles": {
            "q1": "今回のライトアップ・ライトショー全体の満足度を教えてください",
            "q2": "特に良かったと感じたものは何ですか？",
            "q3": "もっと良くなると感じた点はありますか？",
            "q4": "どのような雰囲気の企画があると、より参加したいと思いますか？",
            "q5": "今後、追加であったら嬉しい企画はどれですか？",
            "q6": "滞在中に不便・不安に感じたことはありましたか？",
        },
        "short_titles": {
            "q1": "Q1. 全体の満足度",
            "q2": "Q2. 良かった点",
            "q3": "Q3. 改善してほしい点",
            "q4": "Q4. 参加したい雰囲気",
            "q5": "Q5. 追加企画",
            "q6": "Q6. 不便・不安",
        },
        "options_order": {
            "q1": ["とても満足", "満足", "どちらともいえない", "やや不満", "不満"],
            "q2": [
                "植物のライトアップがきれいだった",
                "ライトショーの音楽や光の演出",
                "夜の植物園ならではの雰囲気",
                "子どもが楽しんでいたこと",
                "写真・動画を撮りたくなる場所があったこと",
                "園内を歩きながら楽しめたこと",
                "非日常感・特別感があったこと",
            ],
            "q3": [
                "ライトアップされている植物をもっと増やしてほしい",
                "ライトショーの回数や時間を増やしてほしい",
                "音楽や演出にもっと迫力がほしい",
                "園内の順路や案内表示をわかりやすくしてほしい",
                "写真を撮れるスポットを増やしてほしい",
                "子どもが参加できる体験要素がほしい",
                "休憩できる場所がもっとあるとよい",
                "夜間の安全面・足元の明るさを改善してほしい",
            ],
            "q4": [
                "幻想的・ロマンチックな雰囲気",
                "子どもがワクワクする冒険感のある雰囲気",
                "学びや発見がある雰囲気",
                "写真映えする華やかな雰囲気",
                "音楽フェスのようなにぎやかな雰囲気",
                "静かにゆっくり楽しめる雰囲気",
            ],
            "q5": [
                "光るスタンプラリー・ナイトラリー",
                "子ども向けの探検マップやミッション企画",
                "植物や生き物について学べるクイズ企画",
                "親子で撮影できるフォトスポット",
                "シャボン玉・ミスト・香りなどを使った幻想的な演出",
                "音楽に合わせたライトショーの追加演出",
                "期間限定のフード・ドリンク販売",
                "ワークショップ・工作体験",
                "キャラクターや物語性のある演出",
                "プロジェクションマッピング",
            ],
            "q6": [
                "足元が暗くて歩きづらかった",
                "順路がわかりにくかった",
                "混雑していて見づらかった",
                "子どもが飽きてしまった",
                "ベビーカーで移動しづらかった",
                "休憩場所が少なかった",
                "トイレや売店の場所がわかりにくかった",
                "音が大きい／小さいと感じた",
            ],
        },
    },
}

DEFAULT_EVENT_ID = "natori-park"


def main() -> None:
    event_id_filter, environment_filter = init_aggregate_env()

    if not INPUT_CSV.exists():
        raise SystemExit(f"入力CSVが見つかりません: {INPUT_CSV}")

    df = pd.read_csv(INPUT_CSV)
    if "answers" not in df.columns:
        raise SystemExit("'answers' カラムがCSVに存在しません")

    df = apply_filters(df, event_id_filter, environment_filter)
    metadata = resolve_event_metadata(df, event_id_filter)

    rows = []
    for _, response in df.dropna(subset=["answers"]).iterrows():
        answers_json = response["answers"]
        answers = json.loads(answers_json)
        for question_id, answer in answers.items():
            answer_values = answer if isinstance(answer, list) else [answer]
            for answer_value in answer_values:
                rows.append(
                    {
                        "event_id": response.get("event_id", ""),
                        "environment": response.get("environment", ""),
                        "survey_version": response.get("survey_version", ""),
                        "question_id": question_id,
                        "answer": answer_value,
                    }
                )

    if not rows:
        raise SystemExit("集計できる回答が1件も見つかりません")

    answers_df = pd.DataFrame(rows)
    counts = (
        answers_df.groupby(
            ["event_id", "environment", "survey_version", "question_id", "answer"],
            dropna=False,
        )
        .size()
        .reset_index(name="count")
    )

    def option_index(row: pd.Series) -> int:
        order = metadata["options_order"].get(row["question_id"], [])
        try:
            return order.index(row["answer"])
        except ValueError:
            return len(order)

    counts["_order"] = counts.apply(option_index, axis=1)
    counts = (
        counts.sort_values(["question_id", "_order"])
        .drop(columns="_order")
        .reset_index(drop=True)
    )
    counts.insert(
        1,
        "question",
        counts["question_id"].map(metadata["titles"]).fillna(counts["question_id"]),
    )

    output_dir = get_output_dir(event_id_filter)
    summary_csv = output_dir / "summary.csv"
    chart_png = output_dir / "chart.png"
    output_dir.mkdir(parents=True, exist_ok=True)
    counts.to_csv(summary_csv, index=False, encoding="utf-8-sig")
    print(f"summary saved: {summary_csv}")

    set_japanese_font()
    matplotlib.rcParams["axes.unicode_minus"] = False

    question_ids = counts["question_id"].drop_duplicates().tolist()
    heights = [
        max(2.0, 0.6 * len(metadata["options_order"].get(question_id, [])) + 1.4)
        for question_id in question_ids
    ]
    fig, axes = plt.subplots(
        len(question_ids),
        1,
        figsize=(10, sum(heights)),
        gridspec_kw={"height_ratios": heights},
    )
    if len(question_ids) == 1:
        axes = [axes]

    for ax, question_id in zip(axes, question_ids):
        group = counts[counts["question_id"] == question_id]
        short_title = metadata["short_titles"].get(question_id, question_id)
        answers_list = group["answer"].tolist()
        count_list = group["count"].tolist()

        y_positions = list(range(len(answers_list)))
        bars = ax.barh(y_positions, count_list)
        ax.set_yticks(y_positions)
        ax.set_yticklabels(answers_list)
        ax.invert_yaxis()
        ax.set_title(short_title, fontsize=14, pad=10)
        ax.set_xlabel("件数")
        ax.grid(axis="x", linestyle="--", alpha=0.3)
        ax.set_axisbelow(True)
        for spine in ("top", "right"):
            ax.spines[spine].set_visible(False)

        max_count = max(count_list) if count_list else 0
        ax.set_xlim(0, max_count * 1.15 if max_count > 0 else 1)
        for bar, count in zip(bars, count_list):
            ax.text(
                bar.get_width() + max_count * 0.02,
                bar.get_y() + bar.get_height() / 2,
                str(count),
                va="center",
                fontsize=11,
            )

    plt.tight_layout()
    plt.savefig(chart_png, dpi=150)
    plt.close(fig)
    print(f"chart saved: {chart_png}")


def resolve_event_metadata(
    df: pd.DataFrame,
    event_id_filter: str | None,
) -> dict[str, dict[str, list[str] | str]]:
    event_id = event_id_filter
    if not event_id and "event_id" in df.columns:
        unique_ids = df["event_id"].dropna().unique().tolist()
        if len(unique_ids) == 1:
            event_id = str(unique_ids[0])

    if event_id and event_id in EVENT_SURVEY_METADATA:
        return EVENT_SURVEY_METADATA[event_id]

    return EVENT_SURVEY_METADATA[DEFAULT_EVENT_ID]


def apply_filters(
    df: pd.DataFrame,
    event_id_filter: str | None,
    environment_filter: str | None,
) -> pd.DataFrame:
    filtered = df
    if event_id_filter:
        require_column(filtered, "event_id", "AGGREGATE_EVENT_ID")
        filtered = filtered[filtered["event_id"] == event_id_filter]
        print(f"event_id filter: {event_id_filter} ({len(filtered)} rows)")

    if environment_filter:
        require_column(filtered, "environment", "AGGREGATE_ENVIRONMENT")
        filtered = filtered[filtered["environment"] == environment_filter]
        print(f"environment filter: {environment_filter} ({len(filtered)} rows)")

    return filtered


def require_column(df: pd.DataFrame, column: str, env_name: str) -> None:
    if column not in df.columns:
        raise SystemExit(
            f"{env_name} が設定されていますが、CSVに '{column}' カラムが存在しません。"
            "Supabase のカラム追加後に fetch_responses.py を再実行してください。"
        )


def get_output_dir(event_id_filter: str | None) -> Path:
    if not event_id_filter:
        return OUTPUT_DIR
    return OUTPUT_DIR / event_id_filter


def set_japanese_font() -> None:
    candidates = [
        "Yu Gothic",
        "Meiryo",
        "MS Gothic",
        "Hiragino Sans",
        "Hiragino Maru Gothic Pro",
        "Arial Unicode MS",
    ]
    installed_fonts = {font.name for font in font_manager.fontManager.ttflist}
    for candidate in candidates:
        if candidate in installed_fonts:
            matplotlib.rcParams["font.family"] = candidate
            return
    matplotlib.rcParams["font.family"] = "sans-serif"


if __name__ == "__main__":
    main()

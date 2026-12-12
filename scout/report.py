import json
from pathlib import Path

from scout.schemas import AgentState, MarketBrief


def render_markdown(brief: MarketBrief) -> str:
    rec = brief.recommendation
    lines = [
        f"# Talent market brief: {brief.role}, {brief.location}",
        "",
        brief.summary,
        "",
        "## Insights",
        "",
        "| Finding | Postings | Confidence |",
        "| --- | --- | --- |",
    ]
    for insight in brief.insights:
        finding = insight.finding.replace("|", "/")
        lines.append(f"| {finding} | {insight.posting_count} | {insight.confidence} |")
    lines += [
        "",
        "## Recommendations",
        "",
        f"- **Job title:** {rec.job_title}",
        f"- **Salary band:** {rec.salary_band or 'Not available'}",
        f"- **Lead skills:** {', '.join(rec.top_skills) or 'Not available'}",
        "",
        "## Hiring outlook",
        "",
        f"**{brief.outlook.rating}** - {brief.outlook.reason}",
        "",
        "## Run notes",
        "",
        *[f"- {note}" for note in brief.run_notes],
        "",
        "## Sources",
        "",
        "Each insight's posting IDs are listed in brief.json.",
        "",
        *[f"- {source_id}: {url}" for source_id, url in brief.sources.items()],
    ]
    return "\n".join(lines) + "\n"


def save_brief(folder: Path, state: AgentState) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    request = {
        "request": state["original_request"],
        "clarifications": state.get("clarifications", []),
    }
    (folder / "request.json").write_text(json.dumps(request, indent=2) + "\n")
    brief = state["brief"]
    (folder / "brief.json").write_text(brief.model_dump_json(indent=2) + "\n")
    (folder / "brief.md").write_text(render_markdown(brief))

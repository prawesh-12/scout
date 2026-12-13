import json

import pytest
from pydantic import ValidationError

from scout.brief import build_brief
from scout.insights import confidence
from scout.providers import Models
from scout.report import render_markdown, save_brief
from scout.schemas import (
    BriefDraft,
    HiringOutlook,
    HiringRequest,
    Insight,
    MarketAnalysis,
    NameCount,
    PayStats,
    SearchPlan,
)
from tests.test_analysis import posting

REQUEST = HiringRequest(
    role="Data Analyst",
    location="Bangalore",
    country="in",
    seniority=None,
    work_arrangement=None,
    currency=None,
    questions=[],
)


class DraftModel:
    def __init__(self, title="Data Analyst"):
        self.title = title

    def with_structured_output(self, schema, **kwargs):
        return self

    def with_retry(self, **kwargs):
        return self

    def invoke(self, messages):
        outlook = HiringOutlook(rating="Competitive", reason="Many employers hiring.")
        return BriefDraft(
            summary="Steady demand.", job_title=self.title, outlook=outlook
        )


def state_for(count, pay=True, target=30):
    ids = [str(i) for i in range(count)]
    analysis = MarketAnalysis(
        search_date="2026-12-13",
        posting_count=count,
        target=target,
        recent_count=count,
        top_employers=[NameCount(name="Acme", count=2, source_ids=ids[:2])],
        pay=PayStats(
            currency="INR", median=80000, p25=70000, p75=90000, source_ids=ids[:3]
        )
        if pay
        else None,
        top_skills=[NameCount(name="SQL", count=count, source_ids=ids)],
        unextracted_ids=[],
    )
    return {
        "original_request": "Data Analyst, Bangalore",
        "hiring_request": REQUEST,
        "search_plan": SearchPlan(
            titles=["Data Analyst"], location="Bangalore", country="in"
        ),
        "postings": [posting(i) for i in ids],
        "analysis": analysis,
    }


@pytest.mark.parametrize(
    "count, shortfall, level",
    [
        (4, False, "Low"),
        (5, False, "Medium"),
        (19, False, "Medium"),
        (20, False, "High"),
        (20, True, "Medium"),
        (4, True, "Low"),
    ],
)
def test_confidence_boundaries(count, shortfall, level):
    assert confidence(count, shortfall) == level


def test_three_salaries_are_low_confidence_even_with_many_postings():
    brief = build_brief(state_for(100, target=30), Models(DraftModel()))["brief"]
    pay = next(i for i in brief.insights if i.finding.startswith("Median"))
    assert (pay.posting_count, pay.confidence) == (3, "Low")
    assert brief.recommendation.salary_band == "INR 70,000 - INR 90,000"


def test_missing_pay_gives_no_band_and_a_note():
    brief = build_brief(state_for(10, pay=False), Models(DraftModel()))["brief"]
    assert brief.recommendation.salary_band is None
    assert any("No posting advertised pay" in note for note in brief.run_notes)


def test_invented_title_falls_back_to_requested_role():
    brief = build_brief(state_for(10), Models(DraftModel("Chief Data Wizard")))["brief"]
    assert brief.recommendation.job_title == "Data Analyst"


def test_unknown_outlook_is_rejected():
    with pytest.raises(ValidationError):
        HiringOutlook(rating="Easy", reason="Lots of people.")


def test_unknown_evidence_id_is_rejected():
    brief = build_brief(state_for(5), Models(DraftModel()))["brief"]
    bad = Insight(
        finding="Made up", posting_count=1, confidence="Low", source_ids=["x"]
    )
    with pytest.raises(ValidationError, match="Unknown evidence ID"):
        brief.model_validate({**brief.model_dump(), "insights": [bad.model_dump()]})


def test_json_and_markdown_show_the_same_numbers(tmp_path):
    state = state_for(25)
    state["brief"] = build_brief(state, Models(DraftModel()))["brief"]
    save_brief(tmp_path, state)
    saved = json.loads((tmp_path / "brief.json").read_text())
    markdown = (tmp_path / "brief.md").read_text()
    assert markdown == render_markdown(state["brief"])
    for insight in saved["insights"]:
        assert f"| {insight['posting_count']} | {insight['confidence']} |" in markdown
    assert saved["recommendation"]["salary_band"] in markdown
    request = json.loads((tmp_path / "request.json").read_text())
    assert request == {"request": "Data Analyst, Bangalore", "clarifications": []}

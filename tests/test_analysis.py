import json
from datetime import date

from scout.analysis import analyse_postings, extract_posting_facts
from scout.metrics import annual_salary, calculate_pay, count_recent, count_skills
from scout.schemas import JobPosting, PostingFacts, PostingFactsBatch, SearchPlan

PLAN = SearchPlan(titles=["Data Analyst"], location="Bangalore", country="in")


def posting(source_id, salary=None, predicted=False, created=None, employer=None):
    return JobPosting(
        source_id=str(source_id),
        url=f"https://example.com/{source_id}",
        title="Data Analyst",
        employer=employer,
        location="Bangalore",
        created=created,
        description="SQL and Python",
        salary_min=salary,
        salary_max=salary,
        salary_is_predicted=predicted,
    )


class EchoModel:
    """Returns one SQL fact per posting it receives and records batch sizes."""

    def __init__(self, drop_ids=()):
        self.batch_sizes = []
        self.drop_ids = set(drop_ids)

    def with_structured_output(self, schema):
        return self

    def with_retry(self, **kwargs):
        return self

    def invoke(self, messages):
        rows = json.loads(messages[1][1])
        self.batch_sizes.append(len(rows))
        facts = [
            PostingFacts(source_id=row["source_id"], skills=["SQL"], pay_period="year")
            for row in rows
            if row["source_id"] not in self.drop_ids
        ]
        facts.append(PostingFacts(source_id="invented", skills=[], pay_period="year"))
        return PostingFactsBatch(postings=facts)


def test_four_postings_give_75_percent_disclosure_and_80000_median():
    postings = [posting(1, 60000), posting(2, 80000), posting(3, 100000), posting(4)]
    state = {"postings": postings, "search_plan": PLAN}
    analysis = analyse_postings(state, EchoModel())["analysis"]
    assert len(analysis.pay.source_ids) / analysis.posting_count == 0.75
    assert analysis.pay.median == 80000
    assert (analysis.pay.p25, analysis.pay.p75) == (70000, 90000)
    assert analysis.pay.currency == "INR"


def test_hourly_monthly_estimated_and_missing_pay():
    assert annual_salary(posting(1, 20), "hour") == 20 * 40 * 52
    assert annual_salary(posting(2, 5000), "month") == 60000
    assert annual_salary(posting(3, 90000, predicted=True), "year") is None
    assert annual_salary(posting(4), "year") is None


def test_one_salary_is_its_own_range():
    assert calculate_pay([50000]) == (50000, 50000, 50000)


def test_skill_spellings_merge_and_count_once_per_posting():
    facts = [
        PostingFacts(
            source_id="1", skills=["Postgres", "PostgreSQL"], pay_period="year"
        ),
        PostingFacts(source_id="2", skills=["postgresql", "sql"], pay_period="year"),
        PostingFacts(source_id="3", skills=["SQL"], pay_period="year"),
    ]
    counts = {skill.name: skill.source_ids for skill in count_skills(facts)}
    assert counts == {"PostgreSQL": ["1", "2"], "sql": ["2", "3"]}


def test_only_dated_postings_from_the_last_week_are_recent():
    today = date(2026, 12, 13)
    postings = [
        posting(1, created="2026-12-10T08:00:00Z"),
        posting(2, created="2026-11-01T08:00:00Z"),
        posting(3, created=None),
        posting(4, created="not a date"),
    ]
    assert count_recent(postings, today) == 1


def test_201_postings_use_batches_and_one_median():
    postings = [posting(i, 1000 + i) for i in range(201)]
    model = EchoModel(drop_ids={"5"})
    facts = extract_posting_facts(postings, model)
    assert model.batch_sizes == [20] * 10 + [1]
    assert len(facts) == 200 and "invented" not in facts

    analysis = analyse_postings({"postings": postings, "search_plan": PLAN}, model)
    analysis = analysis["analysis"]
    assert analysis.pay.median == 1100  # middle of all 201 salaries
    assert analysis.top_skills[0].count == 200
    assert analysis.unextracted_ids == ["5"]

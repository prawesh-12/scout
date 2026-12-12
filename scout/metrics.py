from datetime import date
from statistics import quantiles

from scout.schemas import JobPosting, NameCount, PostingFacts

RECENT_DAYS = 7
TOP_COUNT = 5
PERIODS_PER_YEAR = {"year": 1, "month": 12, "hour": 40 * 52}
SKILL_ALIASES = {
    "postgres": "PostgreSQL",
    "postgresql": "PostgreSQL",
    "ms excel": "Excel",
    "microsoft excel": "Excel",
    "powerbi": "Power BI",
    "js": "JavaScript",
    "k8s": "Kubernetes",
    "golang": "Go",
}


def annual_salary(job: JobPosting, pay_period: str) -> float | None:
    if job.salary_is_predicted:  # Adzuna's own estimate, not advertised pay
        return None
    amounts = [amount for amount in (job.salary_min, job.salary_max) if amount]
    if not amounts:
        return None
    return sum(amounts) / len(amounts) * PERIODS_PER_YEAR[pay_period]


def calculate_pay(salaries: list[float]) -> tuple[float, float, float]:
    if len(salaries) == 1:
        return salaries[0], salaries[0], salaries[0]
    p25, median, p75 = quantiles(salaries, n=4, method="inclusive")
    return p25, median, p75


def rank_groups(groups: dict[str, list[str]]) -> list[NameCount]:
    ranked = sorted(groups.items(), key=lambda item: (-len(item[1]), item[0]))
    return [
        NameCount(name=name, count=len(ids), source_ids=ids)
        for name, ids in ranked[:TOP_COUNT]
    ]


def count_skills(facts: list[PostingFacts]) -> list[NameCount]:
    labels = {}
    groups = {}
    for posting in facts:
        seen = set()  # Count each skill once per posting
        for skill in posting.skills:
            name = SKILL_ALIASES.get(skill.strip().casefold(), skill.strip())
            label = labels.setdefault(name.casefold(), name)  # "sql" joins "SQL"
            if not label or label in seen:
                continue
            seen.add(label)
            groups.setdefault(label, []).append(posting.source_id)
    return rank_groups(groups)


def count_recent(postings: list[JobPosting], today: date) -> tuple[int, int]:
    recent = undated = 0
    for job in postings:
        try:
            posted = date.fromisoformat((job.created or "")[:10])
        except ValueError:
            undated += 1
            continue
        if (today - posted).days <= RECENT_DAYS:
            recent += 1
    return recent, undated

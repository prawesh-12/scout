from scout.schemas import Insight, MarketAnalysis

# Posting counts that separate a handful of examples from recurring evidence.
MEDIUM_MIN_POSTINGS = 5
HIGH_MIN_POSTINGS = 20
CONFIDENCE_LEVELS = ["Low", "Medium", "High"]


def confidence(posting_count: int, shortfall: bool) -> str:
    level = 0
    if posting_count >= HIGH_MIN_POSTINGS:
        level = 2
    elif posting_count >= MEDIUM_MIN_POSTINGS:
        level = 1
    if shortfall:  # A search below target is weaker evidence for every claim
        level = max(level - 1, 0)
    return CONFIDENCE_LEVELS[level]


def build_insights(
    analysis: MarketAnalysis, all_ids: list[str], shortfall: bool
) -> list[Insight]:
    def insight(finding: str, source_ids: list[str]) -> Insight:
        count = len(source_ids)
        return Insight(
            finding=finding,
            posting_count=count,
            confidence=confidence(count, shortfall),
            source_ids=source_ids,
        )

    total = analysis.posting_count
    insights = [
        insight(
            f"{total} relevant postings found, {analysis.recent_count} posted "
            "in the last 7 days.",
            all_ids,
        )
    ]
    if analysis.top_employers:
        names = ", ".join(f"{e.name} ({e.count})" for e in analysis.top_employers)
        ids = [i for e in analysis.top_employers for i in e.source_ids]
        insights.append(insight(f"Top hiring employers: {names}.", ids))
    pay = analysis.pay
    disclosed = len(pay.source_ids) if pay else 0
    insights.append(
        insight(
            f"{disclosed} of {total} postings advertise pay ({disclosed / total:.0%}).",
            all_ids,
        )
    )
    if pay:
        insights.append(
            insight(
                f"Median advertised annual pay is {money(pay.median, pay.currency)}, "
                f"middle 50% {salary_band(analysis)}.",
                pay.source_ids,
            )
        )
    for skill in analysis.top_skills[:3]:
        insights.append(
            insight(
                f"{skill.name} is requested in {skill.count} of {total} postings.",
                skill.source_ids,
            )
        )
    return insights


def money(amount: float, currency: str) -> str:
    return f"{currency} {amount:,.0f}"


def salary_band(analysis: MarketAnalysis) -> str | None:
    pay = analysis.pay
    if not pay:
        return None
    return f"{money(pay.p25, pay.currency)} - {money(pay.p75, pay.currency)}"

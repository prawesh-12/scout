import re

from scout.schemas import JobPosting, SearchPlan


def match_terms(text: str) -> set[str]:
    return set(
        re.findall(r"[\w+#]+", text.casefold().replace("bengaluru", "bangalore"))
    )


def merge_postings(
    previous: list[JobPosting], incoming: list[JobPosting], plan: SearchPlan
) -> list[JobPosting]:
    postings = previous.copy()
    ids = {job.source_id for job in previous if job.source_id}
    urls = {job.url.split("?")[0] for job in previous if job.url}
    location_terms = match_terms(plan.location.split(",")[0])
    titles = [match_terms(title) for title in plan.titles]
    for job in incoming:
        url = job.url.split("?")[0]
        if not (job.source_id or url) or job.source_id in ids or url in urls:
            continue
        if not location_terms.issubset(match_terms(job.location)):
            continue
        job_terms = match_terms(job.title)
        if not any(title and title.issubset(job_terms) for title in titles):
            continue
        if job.source_id:
            ids.add(job.source_id)
        if url:
            urls.add(url)
        postings.append(job)
    return postings

INTAKE_PROMPT = """Extract the hiring request using the recruiter's latest answers.
Use the city or region for location and a lowercase two-letter country code.
Ask 1-3 short questions only if the role or geography is ambiguous.
For a broad job family, ask for the discipline. For a region without a
clear scope, ask whether to search the whole region or a particular city.
A specific role and city need no questions. Respect prior answers.
Leave unspecified optional preferences null. Never invent a role or city."""

TITLE_PROMPT = (
    "Suggest 1-3 equivalent titles, distinct from the original. "
    "Keep the same discipline, level and work arrangement."
)

SEARCH_PROMPT = (
    "Call search_jobs once. Pick one title from {titles!r}. "
    "Use location={location!r}, country={country!r}, days_back={days_back}. "
    "Respect the request: {request}"
)

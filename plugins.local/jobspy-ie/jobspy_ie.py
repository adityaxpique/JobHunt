"""jobspy_ie.py: low-volume, personal-use job search for Ireland via python-jobspy.

career-ops-ie, fork-local plugin helper. Called by index.mjs; never run by tests.

Input: one JSON object on stdin
  {
    "sites": ["indeed", "linkedin", "glassdoor", "google"],
    "search_terms": ["software engineer"],
    "locations": ["Dublin, Ireland"],
    "results_wanted": 25,
    "hours_old": 72,
    "delay_seconds": [20, 45],
    "linkedin_fetch_description": false
  }
Output: JSON lines on stdout, one per event:
  {"type": "job", "site": ..., "title": ..., "company": ..., "location": ...,
   "job_url": ..., "job_url_direct": ..., "date_posted": ..., "description": ...}
  {"type": "site_stopped", "site": ..., "reason": ...}
  {"type": "search_done", "site": ..., "term": ..., "location": ..., "count": N}

Politeness and risk controls (see README.md):
  - one search at a time, a random delay between searches
  - a small results_wanted per site per term
  - never a proxy, never a login, never a cookie from a browser
  - on any 429 / block / captcha the site is stopped for the rest of the run
"""

import json
import random
import sys
import time

BLOCK_MARKERS = ("429", "too many requests", "blocked", "captcha", "403", "forbidden", "rate limit")


def emit(obj):
    sys.stdout.write(json.dumps(obj, default=str) + "\n")
    sys.stdout.flush()


def main():
    cfg = json.loads(sys.stdin.read() or "{}")
    try:
        from jobspy import scrape_jobs  # python-jobspy
    except Exception as exc:  # noqa: BLE001
        emit({"type": "fatal", "reason": f"python-jobspy is not installed in this venv: {exc}"})
        return 2

    sites = cfg.get("sites") or ["indeed", "linkedin", "glassdoor", "google"]
    terms = cfg.get("search_terms") or []
    locations = cfg.get("locations") or ["Ireland"]
    results_wanted = max(1, min(int(cfg.get("results_wanted", 25)), 50))
    hours_old = max(1, int(cfg.get("hours_old", 72)))
    lo, hi = (cfg.get("delay_seconds") or [20, 45])[:2]
    fetch_desc = bool(cfg.get("linkedin_fetch_description", False))

    stopped = set()
    first = True
    for site in sites:
        for term in terms:
            for location in locations:
                if site in stopped:
                    break
                if not first:
                    time.sleep(random.uniform(float(lo), float(hi)))
                first = False
                kwargs = dict(
                    site_name=[site],
                    search_term=term,
                    location=location,
                    results_wanted=results_wanted,
                    hours_old=hours_old,
                    country_indeed="Ireland",
                    verbose=0,
                )
                if site == "google":
                    kwargs["google_search_term"] = f"{term} jobs near {location} since {max(1, hours_old // 24)} days ago"
                if site == "linkedin":
                    kwargs["linkedin_fetch_description"] = fetch_desc
                try:
                    df = scrape_jobs(**kwargs)
                except Exception as exc:  # noqa: BLE001
                    msg = str(exc).lower()
                    reason = str(exc)[:300]
                    if any(m in msg for m in BLOCK_MARKERS):
                        stopped.add(site)
                        emit({"type": "site_stopped", "site": site, "reason": reason})
                        break
                    emit({"type": "search_error", "site": site, "term": term, "location": location, "reason": reason})
                    continue
                count = 0
                if df is not None and len(df):
                    for row in df.to_dict(orient="records"):
                        emit({
                            "type": "job",
                            "site": row.get("site") or site,
                            "title": row.get("title"),
                            "company": row.get("company"),
                            "location": row.get("location"),
                            "job_url": row.get("job_url"),
                            "job_url_direct": row.get("job_url_direct"),
                            "date_posted": row.get("date_posted"),
                            "is_remote": row.get("is_remote"),
                            "description": row.get("description"),
                        })
                        count += 1
                emit({"type": "search_done", "site": site, "term": term, "location": location, "count": count})
    return 0


if __name__ == "__main__":
    sys.exit(main())

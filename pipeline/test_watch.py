# Run: python3 pipeline/test_watch.py
from watch import unique_slug

ex = {"the-halloween-movie-draft": "2026-10-27", "the-summer-movie-mailbag": "2025-07-01"}
# An episode's own published file is not a collision (the double-ingest regression).
assert unique_slug("The Halloween Movie Draft", "2026-10-27", ex) == "the-halloween-movie-draft"
# A recurring title from another year still gets the year suffix...
assert unique_slug("The Summer Movie Mailbag", "2026-07-02", ex) == "the-summer-movie-mailbag-2026"
# ...and keeps it once published.
ex["the-summer-movie-mailbag-2026"] = "2026-07-02"
assert unique_slug("The Summer Movie Mailbag", "2026-07-02", ex) == "the-summer-movie-mailbag-2026"
assert unique_slug("Brand New", "2026-12-11", ex) == "brand-new"
print("ok")

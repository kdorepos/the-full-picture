# Run: python3 pipeline/test_watch.py
from watch import unique_slug, credits

ex = {"the-halloween-movie-draft": "2026-10-27", "the-summer-movie-mailbag": "2025-07-01"}
# An episode's own published file is not a collision (the double-ingest regression).
assert unique_slug("The Halloween Movie Draft", "2026-10-27", ex) == "the-halloween-movie-draft"
# A recurring title from another year still gets the year suffix...
assert unique_slug("The Summer Movie Mailbag", "2026-07-02", ex) == "the-summer-movie-mailbag-2026"
# ...and keeps it once published.
ex["the-summer-movie-mailbag-2026"] = "2026-07-02"
assert unique_slug("The Summer Movie Mailbag", "2026-07-02", ex) == "the-summer-movie-mailbag-2026"
assert unique_slug("Brand New", "2026-12-11", ex) == "brand-new"
# A suffixed slug stays within the 60-char limit transcribe_serverless.py enforces.
t = "10 Way-Too-Early Oscar Predictions and the Best Movies at Telluride and Venice"
s = unique_slug(t, "2022-09-06", {unique_slug(t, "2023-09-01", {}): "2023-09-01"})
assert len(s) <= 60 and s.endswith("-2022") and "--" not in s, s
# Credits come from the feed's escaped-HTML description, in the formats seen across 2017-2026.
c = credits("&lt;p&gt;(41:00).&lt;/p&gt;&lt;p&gt;Hosts; Sean Fennessey and Amanda Dobbins&lt;br&gt;Guests: Danny and Michael Philippou, "
            "Coodie &amp;amp; Chike; Chris Ryan, and Amanda Dobbins (and Amanda's dad)&lt;br&gt;Producer: Bobby Wagner&lt;/p&gt;")
assert c == ["Sean Fennessey", "Amanda Dobbins", "Danny Philippou", "Michael Philippou", "Coodie", "Chike", "Chris Ryan"], c
assert credits("<p>so over.”Host: Amanda Dobbins</p><p>Guests: Jade Whaley</p>") == ["Amanda Dobbins", "Jade Whaley"]
assert credits("<p>Sean Fennessey and Amanda Dobbins<br>Guest: Joseph Kosinski</p>") == []  # no Host line
print("ok")

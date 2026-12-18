"""Offline regressions for title normalization and catalog enrichment."""
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

with patch.dict(os.environ, {"TMDB_KEY": "test"}):
    from pipeline import enrich_tmdb as tmdb


class CliffBoothEnrichmentTests(unittest.TestCase):
    match = {
        "id": tmdb.CLIFF_BOOTH_ID, "poster": "/test.jpg",
        "title": tmdb.CLIFF_BOOTH_TITLE.upper(), "year": 2026,
    }

    def enrich(self, entry, overrides=None, *, search=None, by_id=None, referenced=None):
        ep = {
            "published": "2026-12-16",
            "segments": [{"kind": "discussion", "films": [entry]}],
            "referenced": [{"films": ["Cliff Booth"] if referenced is None else referenced}],
            "tmdbOverrides": {} if overrides is None else overrides,
        }
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "episode.json"
            p.write_text(json.dumps(ep))
            with (
                patch.object(sys, "argv", ["enrich_tmdb.py", str(p)]),
                patch.object(tmdb, "search", side_effect=search, return_value=(None, [])),
                patch.object(tmdb, "by_id", side_effect=by_id or (lambda _: self.match)) as lookup,
                patch.object(tmdb.time, "sleep"),
                contextlib.redirect_stdout(io.StringIO()),
            ):
                tmdb.main()
            return json.loads(p.read_text()), lookup

    def test_different_spellings_and_stale_null_overrides(self):
        for title in ("The Adventures of Cliff Booth", "The Further Misadventures of Cliff Booth",
                      tmdb.CLIFF_BOOTH_TITLE):
            with self.subTest(title=title):
                ep, lookup = self.enrich({"title": title, "year": 2026, "note": "Keep me"},
                                         {"The Further Misadventures of Cliff Booth": None, "Unrelated": None})
                lookup.assert_called_once_with(1457866)
                self.assertEqual(ep["segments"][0]["films"], [
                    {"title": tmdb.CLIFF_BOOTH_TITLE, "year": 2026, "note": "Keep me"}
                ])
                self.assertEqual(ep["tmdb"][tmdb.CLIFF_BOOTH_TITLE], self.match)
                self.assertIsNone(ep["tmdb"]["Cliff Booth"])
                self.assertEqual(ep["tmdbOverrides"], {"Unrelated": None})

    def test_character_and_wrong_year_not_rewritten(self):
        for title, year in (("Cliff Booth", 2026), ("The Adventures of Cliff Booth", 2019)):
            with self.subTest(title=title, year=year):
                ep, lookup = self.enrich({"title": title, "year": year})
                lookup.assert_not_called()
                self.assertEqual(ep["segments"][0]["films"][0]["title"], title)
                self.assertNotIn(tmdb.CLIFF_BOOTH_TITLE, ep["tmdb"])

    def test_does_not_guess_when_catalog_cannot_verify(self):
        def wrong_match(title, year):
            return ({"id": 999, "title": title, "year": year}, []) if year else (None, [])
        ep, _ = self.enrich({"title": tmdb.CLIFF_BOOTH_TITLE, "year": 2026}, search=wrong_match,
                            by_id=lambda _: None)
        self.assertIsNone(ep["tmdb"][tmdb.CLIFF_BOOTH_TITLE])

    def test_conflicting_explicit_override_is_preserved(self):
        title = "The Adventures of Cliff Booth"
        ep, lookup = self.enrich({"title": title, "year": 2026}, {title: 999}, by_id=lambda _: None)
        lookup.assert_called_once_with(999)
        self.assertEqual(ep["tmdbOverrides"], {title: 999})
        self.assertEqual(ep["segments"][0]["films"][0]["title"], title)

    def test_published_year_suffixed_reference_overrides(self):
        alias = "The Adventures of Cliff Booth (2026)"
        canonical = tmdb.CLIFF_BOOTH_TITLE
        ep, lookup = self.enrich({"title": "Some Film"}, {
            alias: None, f"{canonical} (2026)": None, "Another Film": None
        }, referenced=[alias, "Cliff Booth", "The Adventures of Cliff Booth (2019)"])
        lookup.assert_called_once_with(1457866)
        self.assertEqual(ep["referenced"][0]["films"], [
            canonical, "Cliff Booth", "The Adventures of Cliff Booth (2019)"
        ])
        self.assertEqual(ep["tmdb"][canonical], self.match)
        self.assertNotIn(alias, ep["tmdb"])
        self.assertEqual(ep["tmdbOverrides"], {"Another Film": None})
        replay, _ = self.enrich(ep["segments"][0]["films"][0], ep["tmdbOverrides"],
                                referenced=ep["referenced"][0]["films"])
        self.assertEqual(ep, replay)

    def test_conflicting_suffixed_override_is_preserved(self):
        alias = "The Adventures of Cliff Booth (2026)"
        ep, lookup = self.enrich({"title": "Some Film"}, {alias: 999},
                                 referenced=[alias], by_id=lambda _: None)
        lookup.assert_called_once_with(999)
        self.assertEqual(ep["referenced"][0]["films"], [alias])
        self.assertEqual(ep["tmdbOverrides"], {alias: 999})
        self.assertNotIn(tmdb.CLIFF_BOOTH_TITLE, ep["tmdb"])

    def test_explicit_wrong_year_cannot_be_overruled_by_suffix(self):
        alias = "The Adventures of Cliff Booth (2026)"
        ep, lookup = self.enrich({"title": alias, "year": 2019}, referenced=[])
        lookup.assert_not_called()
        self.assertEqual(ep["segments"][0]["films"][0]["title"], alias)

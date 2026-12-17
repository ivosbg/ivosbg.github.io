import unittest

from scripts.build_pages import build_route_lookup, lookup_route, normalize_route_id


class RouteLookupTests(unittest.TestCase):
    def test_csv_quotes_and_commas_are_preserved(self):
        csv_text = (
            "route_id,route_short_name,route_long_name,route_type\n"
            'A3,111,"Mladost, ""Lyulin""",3\n'
        )
        route = lookup_route(build_route_lookup(csv_text), "A3")
        self.assertEqual(route["routeName"], 'Mladost, "Lyulin"')
        self.assertEqual(route["routeNumber"], "111")

    def test_public_line_number_comes_from_short_name(self):
        csv_text = "\n".join([
            "route_id,agency_id,route_short_name,route_long_name,route_type",
            'A3,,111,"Bus line 111",3',
            'A64,,64,"Bus line 64",3',
            'TM5,,5,"Tram line 5",0',
            'TB9,,9,"Trolleybus line 9",11',
        ])
        routes = build_route_lookup(csv_text)
        self.assertEqual(lookup_route(routes, "A3")["routeNumber"], "111")
        self.assertEqual(lookup_route(routes, "TM5")["routeType"], 0)
        self.assertEqual(lookup_route(routes, "TB9")["routeType"], 11)
        self.assertIsNone(lookup_route(routes, "NOT_IN_GTFS"))

    def test_route_id_prefix_is_normalized_case_insensitively(self):
        self.assertEqual(normalize_route_id("sofia:A3"), "A3")
        self.assertEqual(normalize_route_id("SOFIA:A3"), "A3")


if __name__ == "__main__":
    unittest.main()

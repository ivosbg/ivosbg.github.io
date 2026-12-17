import unittest
from types import SimpleNamespace

import io
import zipfile

from scripts.build_pages import build_stops_data, build_planner_data, build_route_lookup, lookup_route, normalize_route_id, translation_text, optional_number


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

    def test_translated_string_reads_translation_field(self):
        message = SimpleNamespace(translation=[
            SimpleNamespace(language="en", text="Diversion"),
            SimpleNamespace(language="bg", text="Обход"),
        ])
        self.assertEqual(translation_text(message), "Обход")


class StopsTests(unittest.TestCase):
    def make_zip(self, with_times=True):
        files = {
            "stops.txt": "stop_id,stop_code,stop_name,stop_lat,stop_lon,location_type\n"
                         "S1,0101,Орлов мост,42.69,23.33,0\nS2,0202,Метро,42.70,23.31,0\n"
                         "S3,,Гара,42.71,23.32,1\nS4,0404,Без линия,42.68,23.30,0\nS5,0505,Грешка,x,y,0\n",
            "routes.txt": "route_id,route_short_name,route_long_name,route_type\nA1,94,Bus,3\nTM5,5,Tram,0\nM1,M1,Metro,1\n",
            "trips.txt": "route_id,trip_id\nA1,t1\nTM5,t2\nM1,t3\n",
            "stop_times.txt": "trip_id,stop_id,stop_sequence\nt1,S1,1\nt2,S1,2\nt3,S2,1\n",
        }
        if not with_times:
            del files["stop_times.txt"]
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            for name, text in files.items():
                archive.writestr(name, text)
        return zipfile.ZipFile(io.BytesIO(buffer.getvalue()))

    def test_stops_include_metro_lines_and_skip_bad_rows(self):
        data = build_stops_data(self.make_zip())
        self.assertTrue(data["linesAvailable"])
        self.assertEqual(data["stops"], [
            ["S1", "0101", "Орлов мост", 42.69, 23.33, ["94"], ["5"], [], []],
            ["S2", "0202", "Метро", 42.7, 23.31, [], [], [], ["M1"]],
        ])

    def test_without_stop_times_all_boarding_stops_are_kept(self):
        data = build_stops_data(self.make_zip(with_times=False))
        self.assertFalse(data["linesAvailable"])
        self.assertEqual([s[0] for s in data["stops"]], ["S1", "S2", "S4"])

    def test_planner_graph_uses_scheduled_adjacent_stop_times(self):
        files = {
            "stops.txt": "stop_id,stop_code,stop_name,stop_lat,stop_lon,location_type\n"
                         "S1,1,Начало,42.69,23.33,0\nS2,2,Край,42.70,23.31,0\nS3,1,Начало,42.6901,23.3301,0\n",
            "routes.txt": "route_id,route_short_name,route_long_name,route_type,route_color\nA1,94,Автобус 94,3,16915F\n",
            "trips.txt": "route_id,service_id,trip_id\nA1,weekday,t1\nA1,weekday,t2\n",
            "stop_times.txt": "trip_id,arrival_time,departure_time,stop_id,stop_sequence\n"
                              "t1,08:00:00,08:00:00,S1,1\n"
                              "t1,08:10:00,08:10:00,S2,2\n"
                              "t2,09:00:00,09:00:00,S1,1\n"
                              "t2,09:12:00,09:12:00,S2,2\n",
        }
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            for name, value in files.items():
                archive.writestr(name, value)
        data = build_planner_data(zipfile.ZipFile(io.BytesIO(buffer.getvalue())))
        self.assertEqual(data["stopCount"], 3)
        transit_edges = [edge for edge in data["edges"] if edge["mode"] != "walk"]
        walking_edges = [edge for edge in data["edges"] if edge["mode"] == "walk"]
        self.assertEqual(len(transit_edges), 1)
        self.assertEqual(len(walking_edges), 2)
        self.assertEqual(transit_edges[0]["line"], "94")
        self.assertEqual(transit_edges[0]["minutes"], 11)
        self.assertEqual(transit_edges[0]["color"], "#16915F")


class OdometerFieldTests(unittest.TestCase):
    def test_optional_odometer_is_read_in_source_meters(self):
        class Position:
            odometer = 123456.0

            def HasField(self, field):
                return field == "odometer"

        self.assertEqual(optional_number(Position(), "odometer"), 123456.0)

    def test_missing_odometer_is_not_fabricated(self):
        class Position:
            odometer = 0.0

            def HasField(self, field):
                return False

        self.assertIsNone(optional_number(Position(), "odometer"))


if __name__ == "__main__":
    unittest.main()

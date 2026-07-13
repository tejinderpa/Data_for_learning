from faker import Faker
from .base import FieldGenerator, registry
from typing import Any, Dict

fake = Faker()


class DateGenerator(FieldGenerator):
    category = "Date/Time"
    description = "Calendar date with semantic subtypes"

    def generate(self, config: Dict[str, Any]) -> Any:
        subtype = config.get("subtype", "generic")
        fmt = config.get("format", "%Y-%m-%d")

        if subtype == "birthdate":
            start_date = config.get("min", "-90y")
            end_date = config.get("max", "-18y")
        elif subtype == "past":
            start_date = config.get("min", "-5y")
            end_date = config.get("max", "now")
        elif subtype == "future":
            start_date = config.get("min", "now")
            end_date = config.get("max", "+2y")
        elif subtype == "recent":
            start_date = config.get("min", "-30d")
            end_date = config.get("max", "now")
        elif subtype == "business_day":
            # Approximate: any past year weekday-ish date
            start_date = config.get("min", "-2y")
            end_date = config.get("max", "now")
        else:
            start_date = config.get("min", "-30y")
            end_date = config.get("max", "now")

        d = fake.date_between(start_date=start_date, end_date=end_date)
        # Prefer Mon-Fri for business_day
        if subtype == "business_day":
            for _ in range(10):
                if d.weekday() < 5:
                    break
                d = fake.date_between(start_date=start_date, end_date=end_date)
        return d.strftime(fmt)

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "subtype": {
                "type": "string",
                "enum": ["generic", "birthdate", "past", "future", "recent", "business_day"],
                "default": "generic",
            },
            "min": {"type": "string", "default": "-30y"},
            "max": {"type": "string", "default": "now"},
            "format": {"type": "string", "default": "%Y-%m-%d"},
        }


class DateTimeGenerator(FieldGenerator):
    category = "Date/Time"
    description = "Date and time"

    def generate(self, config: Dict[str, Any]) -> Any:
        fmt = config.get("format", "%Y-%m-%dT%H:%M:%S")
        subtype = config.get("subtype", "generic")
        if subtype == "past":
            dt = fake.date_time_between(start_date="-2y", end_date="now")
        elif subtype == "future":
            dt = fake.date_time_between(start_date="now", end_date="+1y")
        elif subtype == "recent":
            dt = fake.date_time_between(start_date="-7d", end_date="now")
        else:
            dt = fake.date_time()
        return dt.strftime(fmt)

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "subtype": {
                "type": "string",
                "enum": ["generic", "past", "future", "recent"],
                "default": "generic",
            },
            "format": {"type": "string", "default": "%Y-%m-%dT%H:%M:%S"},
        }


class TimestampGenerator(FieldGenerator):
    category = "Date/Time"
    description = "Unix timestamp"

    def generate(self, config: Dict[str, Any]) -> Any:
        ms = config.get("milliseconds", False)
        ts = fake.unix_time()
        return ts * 1000 if ms else ts

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "milliseconds": {"type": "boolean", "default": False}
        }


class TimeGenerator(FieldGenerator):
    category = "Date/Time"
    description = "Time of day"

    def generate(self, config: Dict[str, Any]) -> Any:
        fmt = config.get("format", "%H:%M:%S")
        t = fake.time()
        return t

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "format": {"type": "string", "default": "%H:%M:%S"}
        }


class DateBetweenGenerator(FieldGenerator):
    category = "Date/Time"
    description = "Date in a relative window"

    def generate(self, config: Dict[str, Any]) -> Any:
        relative = config.get("relative", "last_30_days")
        fmt = config.get("format", "%Y-%m-%d")

        if relative == "last_30_days":
            d = fake.date_between(start_date="-30d", end_date="now")
        elif relative == "next_year":
            d = fake.date_between(start_date="now", end_date="+1y")
        else:
            d = fake.date_this_century()

        return d.strftime(fmt)

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "relative": {
                "type": "string",
                "enum": ["last_30_days", "next_year", "this_century"],
                "default": "last_30_days",
            },
            "format": {"type": "string", "default": "%Y-%m-%d"},
        }


# Registering
registry.register("date", DateGenerator())
registry.register("datetime", DateTimeGenerator())
registry.register("timestamp", TimestampGenerator())
registry.register("time", TimeGenerator())
registry.register("date_between", DateBetweenGenerator())

from faker import Faker
from .base import FieldGenerator, registry
from typing import Any, Dict

fake = Faker()

# Locale-specific Faker instances (lazy)
_FAKER_CACHE: Dict[str, Faker] = {}

PHONE_LOCALES = {
    "US": {"faker": "en_US", "format": "###-###-####"},
    "UK": {"faker": "en_GB", "format": "07### ######"},
    "IN": {"faker": "en_IN", "format": "+91 ##########"},
    "DE": {"faker": "de_DE", "format": "+49 ### #######"},
    "FR": {"faker": "fr_FR", "format": "+33 # ## ## ## ##"},
    "BR": {"faker": "pt_BR", "format": "+55 ## #####-####"},
    "JP": {"faker": "ja_JP", "format": "+81 ##-####-####"},
    "AU": {"faker": "en_AU", "format": "+61 4## ### ###"},
    "E164": {"faker": "en_US", "format": "+1##########"},
    "generic": {"faker": "en_US", "format": "###-###-####"},
}


def _faker_for(locale_key: str) -> Faker:
    meta = PHONE_LOCALES.get(locale_key, PHONE_LOCALES["generic"])
    code = meta["faker"]
    if code not in _FAKER_CACHE:
        try:
            _FAKER_CACHE[code] = Faker(code)
        except Exception:
            _FAKER_CACHE[code] = fake
    return _FAKER_CACHE[code]


class NameGenerator(FieldGenerator):
    category = "Personal"
    description = "Person name variants"

    def generate(self, config: Dict[str, Any]) -> Any:
        subtype = config.get("subtype", "full_name")
        if subtype == "first_name":
            return fake.first_name()
        elif subtype == "last_name":
            return fake.last_name()
        elif subtype == "middle_name":
            return fake.first_name()
        elif subtype == "prefix":
            return fake.prefix()
        elif subtype == "suffix":
            return fake.suffix()
        elif subtype == "full_with_prefix":
            return f"{fake.prefix()} {fake.name()}"
        if subtype == "NONE":
            return None
        return fake.name()

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "subtype": {
                "type": "string",
                "enum": [
                    "NONE",
                    "full_name",
                    "first_name",
                    "last_name",
                    "middle_name",
                    "prefix",
                    "suffix",
                    "full_with_prefix",
                ],
                "default": "full_name",
            }
        }


class EmailGenerator(FieldGenerator):
    category = "Personal"
    description = "Email address with domain subtypes"

    def generate(self, config: Dict[str, Any]) -> Any:
        domains = config.get("domains")
        subtype = config.get("subtype", "personal")
        if not domains:
            if subtype == "corporate":
                domains = ["corp.example.com", "company.io", "enterprise.com", "biz.co"]
            elif subtype == "edu":
                domains = ["university.edu", "college.edu", "school.edu"]
            elif subtype == "free_provider":
                domains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "proton.me"]
            else:
                domains = None

        if domains:
            return f"{fake.user_name()}@{fake.random_element(domains)}"
        return fake.email()

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "subtype": {
                "type": "string",
                "enum": ["personal", "corporate", "edu", "free_provider"],
                "default": "personal",
            },
            "domains": {"type": "array", "items": {"type": "string"}, "optional": True},
        }


class PhoneGenerator(FieldGenerator):
    category = "Personal"
    description = "Phone numbers by country / locale"

    def generate(self, config: Dict[str, Any]) -> Any:
        subtype = config.get("subtype") or config.get("locale") or "US"
        meta = PHONE_LOCALES.get(subtype, PHONE_LOCALES["generic"])
        format_str = config.get("format") or meta["format"]
        locale_faker = _faker_for(subtype)
        # Prefer Faker's phone when available and no custom format override beyond locale
        if not config.get("format"):
            try:
                return locale_faker.phone_number()
            except Exception:
                pass
        return fake.numerify(format_str)

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "subtype": {
                "type": "string",
                "enum": list(PHONE_LOCALES.keys()),
                "default": "US",
            },
            "format": {
                "type": "string",
                "default": "###-###-####",
                "optional": True,
            },
        }


class AddressGenerator(FieldGenerator):
    category = "Personal"
    description = "Address components"

    def generate(self, config: Dict[str, Any]) -> Any:
        subtype = config.get("subtype", "full_address")
        if subtype == "street" or subtype == "street_only":
            return fake.street_address()
        elif subtype == "city":
            return fake.city()
        elif subtype == "state":
            return fake.state()
        elif subtype == "zip":
            return fake.postcode()
        elif subtype == "country":
            return fake.country()
        elif subtype == "city_state":
            return f"{fake.city()}, {fake.state_abbr()}"
        elif subtype == "full_multiline":
            return fake.address()
        if subtype == "NONE":
            return None
        return fake.address().replace("\n", ", ")

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "subtype": {
                "type": "string",
                "enum": [
                    "NONE",
                    "full_address",
                    "full_multiline",
                    "street",
                    "street_only",
                    "city",
                    "state",
                    "zip",
                    "country",
                    "city_state",
                ],
                "default": "full_address",
            }
        }


class SSNGenerator(FieldGenerator):
    category = "Personal"
    description = "SSN / national-style ID"

    def generate(self, config: Dict[str, Any]) -> Any:
        subtype = config.get("subtype", "US")
        if subtype == "US":
            return fake.ssn()
        if subtype == "UK_NINO":
            # Approximate National Insurance format
            return fake.bothify(text="??######?").upper()
        if subtype == "IN_AADHAAR":
            return fake.numerify(text="#### #### ####")
        if subtype == "generic":
            return fake.numerify(text="###-##-####")
        return fake.ssn()

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "subtype": {
                "type": "string",
                "enum": ["US", "UK_NINO", "IN_AADHAAR", "generic"],
                "default": "US",
            }
        }


class CompanyGenerator(FieldGenerator):
    category = "Personal"
    description = "Company or organization name"

    def generate(self, config: Dict[str, Any]) -> Any:
        subtype = config.get("subtype", "company")
        if subtype == "catch_phrase":
            return fake.catch_phrase()
        if subtype == "bs":
            return fake.bs()
        return fake.company()

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "subtype": {
                "type": "string",
                "enum": ["company", "catch_phrase", "bs"],
                "default": "company",
            }
        }


class ProductNameGenerator(FieldGenerator):
    category = "Text"
    description = "Realistic product / item name"

    def generate(self, config: Dict[str, Any]) -> Any:
        adjectives = [
            "Pro", "Ultra", "Smart", "Eco", "Prime", "Lite", "Max", "Core", "Flex", "Nova"
        ]
        base = fake.word().capitalize()
        return f"{fake.random_element(adjectives)} {base}"

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {}


# Registering
registry.register("name", NameGenerator())
registry.register("email", EmailGenerator())
registry.register("phone", PhoneGenerator())
registry.register("address", AddressGenerator())
registry.register("ssn", SSNGenerator())
registry.register("company", CompanyGenerator())
registry.register("product_name", ProductNameGenerator())

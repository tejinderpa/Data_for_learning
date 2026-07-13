from .base import registry
from . import personal, numeric, datetime, text, location, identifiers, categorical, formula_generator, timeseries, nlp
from .formula_generator import FormulaGenerator

registry.register("formula", FormulaGenerator())

# Friendly aliases so templates / AI schemas map cleanly to real generators
_ALIASES = {
    "str": "string",
    "int": "integer",
    "bool": "boolean",
    "fullname": "name",
    "full_name": "name",
    "telephone": "phone",
    "mobile": "phone",
    "postcode": "zip_code",
    "postal": "zip_code",
    "lat_lng": "coordinates",
    "datetime_between": "date_between",
    "product": "product_name",
    "organization": "company",
    "org": "company",
    "id": "increment",  # generic id type → sequential
}

for alias, target in _ALIASES.items():
    gen = registry.get_generator(target)
    if gen and not registry.get_generator(alias):
        registry.register(alias, gen)

__all__ = ["registry"]

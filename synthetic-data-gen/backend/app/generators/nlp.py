import os
import random
from .base import FieldGenerator, registry
from typing import Any, Dict, Optional

def _get_genai_client(api_key: str):
    """Lazy import so the app boots even if google-genai is not installed."""
    try:
        from google import genai
        return genai.Client(api_key=api_key)
    except Exception:
        return None


class NLPTextGenerator(FieldGenerator):
    category = "NLP"
    description = "AI-powered text generation (Sentiment, Intent, etc.)"

    def __init__(self):
        self.api_key = os.getenv("GOOGLE_API_KEY")
        self._client = None
        if self.api_key:
            self._client = _get_genai_client(self.api_key)

    def generate(self, config: Dict[str, Any]) -> Any:
        if not self._client:
            # Offline fallback — still produces usable text without Gemini
            domain = config.get("domain", "general")
            tone = config.get("tone", "neutral")
            return f"Sample {tone} {domain} feedback #{random.randint(1000, 9999)}."

        task = config.get("task", "sentiment")
        domain = config.get("domain", "general")
        tone = config.get("tone", "neutral")
        label = config.get("__context_label__", "neutral")

        prompt = f"""
        Generate a single short sentence for a {task} dataset.
        Domain: {domain}
        Tone: {tone}
        Label: {label}

        Return ONLY the sentence text.
        """

        try:
            response = self._client.models.generate_content(
                model='gemini-2.5-flash', contents=prompt
            )
            return response.text.strip()
        except Exception:
            return f"Sample {tone} {domain} text."

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "task": {"type": "string", "default": "sentiment"},
            "domain": {"type": "string", "default": "general"},
            "tone": {"type": "string", "default": "neutral"},
        }


class NLPNerGenerator(FieldGenerator):
    category = "NLP"
    description = "Named-entity style text sample"

    def generate(self, config: Dict[str, Any]) -> Any:
        entity_type = config.get("entity_type", "ORG")
        samples = {
            "ORG": ["Acme Corp", "Globex Inc", "Initech", "Umbrella LLC"],
            "PERSON": ["Jane Doe", "John Smith", "Alex Rivera", "Sam Chen"],
            "LOC": ["Cupertino", "Austin", "Berlin", "Tokyo"],
        }
        pool = samples.get(entity_type, samples["ORG"])
        return random.choice(pool)

    def validate_config(self, config: Dict[str, Any]) -> bool:
        return True

    @property
    def config_schema(self) -> Dict[str, Any]:
        return {
            "entity_type": {
                "type": "string",
                "enum": ["ORG", "PERSON", "LOC"],
                "default": "ORG",
            }
        }


registry.register("nlp_text", NLPTextGenerator())
registry.register("nlp_ner", NLPNerGenerator())

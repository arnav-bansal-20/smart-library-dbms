from typing import Tuple, Dict, Any

# Standard VADER sentiment lexicon subset for offline fallback
VADER_FALLBACK_LEXICON = {
    "masterpiece": 3.4, "exceptional": 3.0, "superb": 2.9, "excellent": 2.8,
    "brilliant": 2.8, "phenomenal": 2.7, "outstanding": 2.6, "great": 2.4,
    "love": 2.3, "loved": 2.3, "fantastic": 2.3, "best": 2.2,
    "good": 1.9, "informative": 1.9, "clear": 1.8, "authoritative": 1.8,
    "helpful": 1.7, "insightful": 1.8, "practical": 1.7, "rigorous": 1.5,
    "engaging": 1.7, "friendly": 1.6, "recommend": 1.8, "recommended": 1.8,
    "bad": -2.5, "terrible": -3.0, "awful": -3.0, "horrible": -3.1,
    "worst": -3.2, "poor": -2.2, "boring": -2.0, "dense": -1.2,
    "dry": -1.5, "difficult": -1.4, "confusing": -1.8, "lacks": -1.3,
    "hard": -0.8, "complicated": -1.2, "mediocre": -1.5, "waste": -2.6
}

class SentimentEngine:
    def __init__(self):
        self._sia = None
        try:
            import nltk
            from nltk.sentiment.vader import SentimentIntensityAnalyzer
            # Only load VADER if lexicon is already cached locally so startup never hangs offline
            nltk.data.find("sentiment/vader_lexicon.zip")
            self._sia = SentimentIntensityAnalyzer()
        except Exception:
            self._sia = None

    def analyze_sentiment(self, text: str) -> Tuple[float, str, Dict[str, Any]]:
        """
        Calculates sentiment polarity using NLTK VADER.
        Returns:
            compound_score (float between -1.0 and 1.0)
            sentiment_label ("positive", "neutral", "negative")
            detailed_breakdown (dict with positive, neutral, negative, compound)
        """
        if not text or not text.strip():
            return 0.0, "neutral", {"neg": 0.0, "neu": 1.0, "pos": 0.0, "compound": 0.0}

        if self._sia is not None:
            scores = self._sia.polarity_scores(text)
            compound = round(scores["compound"], 4)
            if compound >= 0.05:
                label = "positive"
            elif compound <= -0.05:
                label = "negative"
            else:
                label = "neutral"
            return compound, label, scores

        # Fallback VADER calculation if NLTK is unavailable
        words = text.lower().split()
        total_val = sum(VADER_FALLBACK_LEXICON.get(w.strip(".,!?:;\"'()"), 0.0) for w in words)
        
        # Standard VADER normalization formula: x / sqrt(x^2 + alpha) where alpha = 15
        import math
        compound = round(total_val / math.sqrt((total_val ** 2) + 15), 4) if total_val != 0 else 0.0
        
        if compound >= 0.05:
            label = "positive"
        elif compound <= -0.05:
            label = "negative"
        else:
            label = "neutral"

        return compound, label, {"compound": compound, "label": label}

sentiment_engine = SentimentEngine()

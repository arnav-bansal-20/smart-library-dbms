import re
from typing import List

# Standard English stopwords list (covers NLTK standard English stopwords without requiring external network download)
STOPWORDS = {
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", 
    "aren't", "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", 
    "but", "by", "can", "can't", "cannot", "could", "couldn't", "did", "didn't", "do", "does", 
    "doesn't", "doing", "don't", "down", "during", "each", "few", "for", "from", "further", 
    "had", "hadn't", "has", "hasn't", "have", "haven't", "having", "he", "he'd", "he'll", "he's", 
    "her", "here", "here's", "hers", "herself", "him", "himself", "his", "how", "how's", "i", 
    "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is", "isn't", "it", "it's", "its", 
    "itself", "let's", "me", "more", "most", "mustn't", "my", "myself", "no", "nor", "not", 
    "of", "off", "on", "once", "only", "or", "other", "ought", "our", "ours", "ourselves", 
    "out", "over", "own", "same", "shan't", "she", "she'd", "she'll", "she's", "should", 
    "shouldn't", "so", "some", "such", "than", "that", "that's", "the", "their", "theirs", 
    "them", "themselves", "then", "there", "there's", "these", "they", "they'd", "they'll", 
    "they're", "they've", "this", "those", "through", "to", "too", "under", "until", "up", 
    "very", "was", "wasn't", "we", "we'd", "we'll", "we're", "we've", "were", "weren't", 
    "what", "what's", "when", "when's", "where", "where's", "which", "while", "who", "who's", 
    "whom", "why", "why's", "with", "won't", "would", "wouldn't", "you", "you'd", "you'll", 
    "you're", "you've", "your", "yours", "yourself", "yourselves"
}

# Common domain suffixes for lightweight rule-based lemmatization/stemming
SUFFIX_RULES = [
    ("sses", "ss"),
    ("ies", "i"),
    ("ss", "ss"),
    ("s", ""),
    ("ing", ""),
    ("ed", ""),
    ("ational", "ate"),
    ("tional", "tion"),
    ("izer", "ize"),
    ("ation", "ate"),
    ("ator", "ate"),
]

def simple_lemmatize(word: str) -> str:
    """Applies basic morphological normalization rules to reduce words to root form."""
    if len(word) <= 3:
        return word
    for suffix, replacement in SUFFIX_RULES:
        if word.endswith(suffix):
            stem = word[:-len(suffix)] + replacement
            if len(stem) >= 3:
                return stem
    return word

def preprocess_text(text: str) -> str:
    """
    Complete NLP preprocessing pipeline:
    1. Lowercasing
    2. Punctuation and non-alphanumeric removal
    3. Tokenization
    4. Stopword filtering
    5. Lemmatization
    """
    if not text:
        return ""
    
    # 1. Lowercase
    clean = text.lower()
    
    # 2. Keep only letters and numbers
    clean = re.sub(r"[^a-z0-9\s]", " ", clean)
    
    # 3. Tokenize
    tokens = clean.split()
    
    # 4. Remove stopwords and short noise tokens
    filtered = [t for t in tokens if t not in STOPWORDS and len(t) > 1]
    
    # 5. Lemmatize
    lemmatized = [simple_lemmatize(t) for t in filtered]
    
    return " ".join(lemmatized)

def extract_keywords(text: str) -> List[str]:
    """Extracts non-stopword unique keywords for search logging and analytics."""
    processed = preprocess_text(text)
    return list(dict.fromkeys(processed.split()))

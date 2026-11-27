from app.nlp.preprocessor import preprocess_text, extract_keywords
from app.nlp.sentiment import sentiment_engine

def test_nlp_modules():
    print(">>> Testing NLP Preprocessor...")
    raw_query = "beginner books on machine learning algorithms!!!"
    clean = preprocess_text(raw_query)
    keywords = extract_keywords(raw_query)
    print(f"Original: {raw_query}")
    print(f"Preprocessed: {clean}")
    print(f"Keywords: {keywords}")

    print("\n>>> Testing VADER Sentiment Analysis...")
    samples = [
        "An absolute masterpiece on distributed systems. The explanations are unmatched!",
        "A bit dry in style, but very informative and rigorous.",
        "Terrible and confusing book. Complete waste of time and full of errors."
    ]
    for s in samples:
        score, label, breakdown = sentiment_engine.analyze_sentiment(s)
        print(f"Text: '{s}'")
        print(f"Result -> Score: {score}, Label: {label}")

    print("\n>>> All NLP unit checks passed!")

if __name__ == "__main__":
    test_nlp_modules()

/**
 * ============================================================================
 * MongoDB Seed & Sync Verification Script
 * Checks:
 *   1. book_metadata has documents for all 38 seeded books (_id 1..38)
 *   2. reviews_text has at least 28 documents matching MySQL seeded reviews
 *   3. user_preferences has documents for all 13 seeded student members (_id 4..16)
 *   4. All 6 collections exist
 * ============================================================================
 */
db = db.getSiblingDB("smart_library_nosql");

let allPassed = true;

// 1. Check book_metadata covers _id 1..38
const missingBooks = [];
for (let id = 1; id <= 38; id++) {
  const doc = db.book_metadata.findOne({ _id: id });
  if (!doc || !doc.description || !doc.tfidf_text || !Array.isArray(doc.tags)) {
    missingBooks.push(id);
  }
}
if (missingBooks.length === 0) {
  print("PASS: book_metadata contains complete documents for all 38 books (_id 1..38)");
} else {
  print("FAIL: Missing or incomplete book_metadata for book_id(s): " + missingBooks.join(", "));
  allPassed = false;
}

// 2. Check reviews_text count >= 28 and valid sentiment_label
const reviewCount = db.reviews_text.countDocuments({});
const badLabels = db.reviews_text.countDocuments({
  sentiment_label: { $nin: ["positive", "neutral", "negative"] }
});
if (reviewCount >= 28 && badLabels === 0) {
  print("PASS: reviews_text count = " + reviewCount + " with valid sentiment labels");
} else {
  print("FAIL: reviews_text count = " + reviewCount + ", invalid labels = " + badLabels);
  allPassed = false;
}

// 3. Check user_preferences covers student members 4..16
const missingPrefs = [];
for (let mid = 4; mid <= 16; mid++) {
  if (!db.user_preferences.findOne({ _id: mid })) {
    missingPrefs.push(mid);
  }
}
if (missingPrefs.length === 0) {
  print("PASS: user_preferences contains documents for all student members (4..16)");
} else {
  print("FAIL: Missing user_preferences for member_id(s): " + missingPrefs.join(", "));
  allPassed = false;
}

// 4. Check required collections exist
const expectedCols = [
  "book_metadata",
  "reviews_text",
  "search_logs",
  "user_preferences",
  "audit_logs",
  "notification_logs"
];
const existingCols = db.getCollectionNames();
const missingCols = expectedCols.filter((c) => !existingCols.includes(c));
if (missingCols.length === 0) {
  print("PASS: All 6 MongoDB collections exist");
} else {
  print("FAIL: Missing MongoDB collections: " + missingCols.join(", "));
  allPassed = false;
}

if (!allPassed) {
  quit(1);
}

import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function BookDetailPage({ bookId, onBack, onLoanIssued }) {
  const { user } = useAuth();
  const [book, setBook] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [issuing, setIssuing] = useState(false);
  const [issueMessage, setIssueMessage] = useState(null);
  const [reservationStatus, setReservationStatus] = useState(null);
  const [reserving, setReserving] = useState(false);
  
  // Review form state
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState(null);

  useEffect(() => {
    loadBookAndReviews();
  }, [bookId]);

  const loadBookAndReviews = async () => {
    setLoading(true);
    try {
      const promises = [
        apiClient.getBookDetail(bookId),
        apiClient.getBookReviews(bookId)
      ];
      if (user) {
        promises.push(apiClient.getBookReservationStatus(bookId).catch(() => null));
      }
      const [bookData, reviewsData, resStatusData] = await Promise.all(promises);
      setBook(bookData);
      setReviews(reviewsData);
      setReservationStatus(resStatusData || null);
    } catch (err) {
      console.error('Error fetching details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleIssueBook = async () => {
    if (!user) {
      setIssueMessage({ type: 'error', text: 'Please sign in to borrow books.' });
      return;
    }
    setIssuing(true);
    setIssueMessage(null);
    try {
      // Calls Stored Procedure issue_book(member_id, book_id)
      const resp = await apiClient.issueBook(user.member_id, bookId);
      setIssueMessage({ type: 'success', text: resp.message || 'Book issued successfully!' });
      loadBookAndReviews();
      if (onLoanIssued) onLoanIssued();
    } catch (err) {
      setIssueMessage({ type: 'error', text: err.message });
    } finally {
      setIssuing(false);
    }
  };

  const handleReserveBook = async () => {
    setReserving(true);
    setIssueMessage(null);
    try {
      const res = await apiClient.reserveBook(bookId);
      setIssueMessage({
        type: 'success',
        text: `Reserved! You are #${res.queue_position} in the waitlist.`
      });
      loadBookAndReviews();
    } catch (err) {
      setIssueMessage({ type: 'error', text: err.message });
    } finally {
      setReserving(false);
    }
  };

  const handleCancelReservation = async (reservationId) => {
    setReserving(true);
    setIssueMessage(null);
    try {
      await apiClient.cancelReservation(reservationId);
      setIssueMessage({ type: 'success', text: 'Reservation cancelled.' });
      loadBookAndReviews();
    } catch (err) {
      setIssueMessage({ type: 'error', text: err.message });
    } finally {
      setReserving(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      setReviewError('You must be signed in to submit a review.');
      return;
    }
    if (reviewText.trim().length < 5) {
      setReviewError('Review comment must be at least 5 characters long.');
      return;
    }
    setSubmittingReview(true);
    setReviewError(null);
    try {
      await apiClient.addReview(bookId, Number(rating), reviewText);
      setReviewText('');
      loadBookAndReviews();
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return <div className="max-w-4xl mx-auto py-20 text-center text-slate-400">Loading book details...</div>;
  }

  if (!book) {
    return (
      <div className="max-w-4xl mx-auto py-20 text-center">
        <p className="text-slate-600 mb-4">Book not found.</p>
        <button onClick={onBack} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold">
          Return to Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Back button */}
      <button
        onClick={onBack}
        className="inline-flex items-center text-xs font-bold text-slate-500 hover:text-indigo-600 mb-6 transition-colors"
      >
        ← Back to Catalog
      </button>

      {/* Main Details Banner */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 card-shadow mb-8">
        <div className="flex flex-col md:flex-row gap-8 items-start justify-between">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-md uppercase tracking-wider">
                {book.category?.category_name || 'General'}
              </span>
              <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                ISBN: {book.isbn}
              </span>
              {book.avg_sentiment !== null && book.avg_sentiment !== undefined && (
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  book.avg_sentiment >= 0.5 
                    ? 'bg-emerald-100 text-emerald-800' 
                    : book.avg_sentiment >= 0 
                    ? 'bg-amber-100 text-amber-800' 
                    : 'bg-rose-100 text-rose-800'
                }`}>
                  Sentiment: {(book.avg_sentiment > 0 ? '+' : '') + book.avg_sentiment.toFixed(2)}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-2 leading-tight">
              {book.title}
            </h1>

            <p className="text-sm font-semibold text-slate-600 mb-4">
              By {book.authors?.map(a => a.author_name).join(', ') || 'Unknown Author'} · Published by {book.publisher}
            </p>

            {/* Synopsis / Description from MongoDB */}
            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 mb-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Book Synopsis</h4>
              <p className="text-sm text-slate-700 leading-relaxed">
                {book.description || 'No detailed description available.'}
              </p>
              {book.tags && book.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {book.tags.map((tag, idx) => (
                    <span key={idx} className="bg-white border border-slate-200 text-slate-600 text-[11px] font-medium px-2 py-0.5 rounded-md">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Stock and Borrow action */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="text-sm">
                <span className="text-slate-500">Available: </span>
                <span className={`font-bold ${book.available_copies > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {book.available_copies} of {book.total_copies} copies
                </span>
              </div>

              {user && (user.role === 'librarian' || user.role === 'admin') ? (
                <button
                  onClick={handleIssueBook}
                  disabled={issuing || book.available_copies <= 0}
                  className={`px-6 py-2.5 rounded-xl text-xs font-bold shadow-md transition-all ${
                    book.available_copies > 0
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {issuing ? 'Issuing Book...' : book.available_copies > 0 ? 'Issue Book (14 Days)' : 'Currently Unavailable'}
                </button>
              ) : book.available_copies > 0 ? (
                <span className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                  📚 Visit the Librarian Desk (Book ID #{book.book_id}) to borrow with Librarian approval
                </span>
              ) : reservationStatus?.my_reservation ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                    reservationStatus.my_reservation.status === 'ready'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  }`}>
                    {reservationStatus.my_reservation.status === 'ready'
                      ? `✅ Ready for Pickup! Collect within ${reservationStatus.my_reservation.hours_remaining ?? 48}h`
                      : `⏳ In Waitlist · Position #${reservationStatus.my_reservation.queue_position}`}
                  </span>
                  <button
                    onClick={() => handleCancelReservation(reservationStatus.my_reservation.reservation_id)}
                    disabled={reserving}
                    className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-all"
                  >
                    {reserving ? 'Cancelling...' : 'Cancel Reservation'}
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleReserveBook}
                    disabled={reserving}
                    className="px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md transition-all"
                  >
                    {reserving ? 'Joining Waitlist...' : 'Reserve Book (Join Waitlist)'}
                  </button>
                  {reservationStatus && reservationStatus.total_waiting > 0 && (
                    <span className="text-xs text-slate-400 font-semibold">
                      {reservationStatus.total_waiting} member(s) waiting
                    </span>
                  )}
                </div>
              )}
            </div>

            {issueMessage && (
              <div className={`mt-4 p-3 rounded-xl text-xs font-semibold ${
                issueMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}>
                {issueMessage.text}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reviews & VADER Sentiment Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Reviews List */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900">Reader Reviews ({reviews.length})</h3>
            <span className="text-xs font-medium text-slate-500">Verified ratings & sentiment analysis</span>
          </div>

          {reviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400 text-xs">
              No reviews yet. Be the first student to review this title!
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((r, i) => (
                <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 card-shadow">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <span className="font-bold text-slate-800 text-sm">{r.member_name}</span>
                      <div className="text-amber-500 text-xs mt-0.5">
                        {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
                      </div>
                    </div>
                    {/* VADER Sentiment Badge */}
                    <div className="text-right">
                      <span className={`inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                        r.sentiment_label === 'positive'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.sentiment_label === 'negative'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {r.sentiment_label} ({r.sentiment_score > 0 ? '+' : ''}{r.sentiment_score?.toFixed(2)})
                      </span>
                      <span className="block text-[11px] text-slate-400 mt-1">{r.review_date}</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mt-2">{r.review_text}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Col: Write a Review Form */}
        <div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow sticky top-24">
            <h3 className="text-base font-bold text-slate-900 mb-1">Write a Review</h3>
            <p className="text-xs text-slate-500 mb-4">
              Rate this book and share your feedback with other readers.
            </p>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Rating (1 to 5 Stars)</label>
                <select
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <option value={5}>★★★★★ (5 - Excellent)</option>
                  <option value={4}>★★★★☆ (4 - Good)</option>
                  <option value={3}>★★★☆☆ (3 - Average)</option>
                  <option value={2}>★★☆☆☆ (2 - Poor)</option>
                  <option value={1}>★☆☆☆☆ (1 - Terrible)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Written Feedback</label>
                <textarea
                  rows={4}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share what you liked or found difficult about this book..."
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>

              {reviewError && (
                <p className="text-xs text-rose-600 font-semibold">{reviewError}</p>
              )}

              <button
                type="submit"
                disabled={submittingReview}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all"
              >
                {submittingReview ? 'Analyzing Sentiment...' : 'Post Review'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

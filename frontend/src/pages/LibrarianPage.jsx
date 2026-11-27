import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function LibrarianPage() {
  const { user } = useAuth();

  // Sub-navigation inside Librarian Console: 'circulation' or 'books'
  const [subTab, setSubTab] = useState('circulation');

  // Circulation state
  const [overdueLoans, setOverdueLoans] = useState([]);
  const [allLoans, setAllLoans] = useState([]);
  const [memberId, setMemberId] = useState('');
  const [bookId, setBookId] = useState('');

  // Book Management state
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [editingBookId, setEditingBookId] = useState(null);
  const [bookForm, setBookForm] = useState({
    title: '',
    isbn: '',
    publisher: '',
    category_id: '',
    total_copies: 1,
    author_ids: []
  });

  // Shared UI state
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadLibrarianData();
  }, []);

  const loadLibrarianData = async () => {
    setLoading(true);
    try {
      const [overdue, loans, booksData, catsData, authorsData, resData] = await Promise.all([
        apiClient.getOverdueLoans(),
        apiClient.getAllLoans(),
        apiClient.getBooks({ limit: 100 }),
        apiClient.getCategories(),
        apiClient.getAuthors(),
        apiClient.getAllReservations().catch(() => [])
      ]);
      setOverdueLoans(overdue);
      setAllLoans(loans);
      setBooks(booksData);
      setCategories(catsData);
      setAuthors(authorsData);
      setReservations(resData);

      // Default category selection for new books
      if (catsData.length > 0 && !bookForm.category_id) {
        setBookForm((prev) => ({ ...prev, category_id: catsData[0].category_id }));
      }
    } catch (err) {
      console.error('Error loading librarian console data:', err);
    } finally {
      setLoading(false);
    }
  };

  // --- Circulation Handlers ---
  const handleIssueBook = async (e) => {
    e.preventDefault();
    if (!memberId || !bookId) {
      setActionMsg({ type: 'error', text: 'Please provide both Member ID and Book ID.' });
      return;
    }
    setProcessing(true);
    setActionMsg(null);
    try {
      const res = await apiClient.issueBook(Number(memberId), Number(bookId));
      setActionMsg({ type: 'success', text: res.message });
      setMemberId('');
      setBookId('');
      loadLibrarianData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  const handleReturnBook = async (loanId) => {
    if (!window.confirm(`Mark loan #${loanId} as returned? This invokes stored procedure return_book and calculates overdue fines.`)) {
      return;
    }
    setProcessing(true);
    setActionMsg(null);
    try {
      const res = await apiClient.returnBook(loanId);
      setActionMsg({ type: 'success', text: res.message });
      loadLibrarianData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  // --- Book CRUD Handlers ---
  const resetBookForm = () => {
    setEditingBookId(null);
    setBookForm({
      title: '',
      isbn: '',
      publisher: '',
      category_id: categories.length > 0 ? categories[0].category_id : '',
      total_copies: 1,
      author_ids: []
    });
  };

  const handleToggleAuthor = (authorId) => {
    setBookForm((prev) => {
      const exists = prev.author_ids.includes(authorId);
      return {
        ...prev,
        author_ids: exists
          ? prev.author_ids.filter((id) => id !== authorId)
          : [...prev.author_ids, authorId]
      };
    });
  };

  const handleEditClick = (book) => {
    setEditingBookId(book.book_id);
    setBookForm({
      title: book.title,
      isbn: book.isbn,
      publisher: book.publisher,
      category_id: book.category_id,
      total_copies: book.total_copies,
      author_ids: book.authors ? book.authors.map((a) => a.author_id) : []
    });
    setActionMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    setActionMsg(null);

    // Basic client-side validation
    if (bookForm.title.trim().length < 2) {
      setActionMsg({ type: 'error', text: 'Book title must be at least 2 characters.' });
      return;
    }
    if (!editingBookId && bookForm.isbn.trim().length < 5) {
      setActionMsg({ type: 'error', text: 'Please enter a valid ISBN (at least 5 characters).' });
      return;
    }
    if (bookForm.publisher.trim().length < 2) {
      setActionMsg({ type: 'error', text: 'Please enter the publisher name.' });
      return;
    }
    if (!bookForm.category_id) {
      setActionMsg({ type: 'error', text: 'Please select a category.' });
      return;
    }
    if (Number(bookForm.total_copies) < 1) {
      setActionMsg({ type: 'error', text: 'Total copies must be at least 1.' });
      return;
    }
    if (bookForm.author_ids.length === 0) {
      setActionMsg({ type: 'error', text: 'Please select at least one author.' });
      return;
    }

    setProcessing(true);
    try {
      if (editingBookId) {
        // PUT /api/books/{book_id}
        await apiClient.updateBook(editingBookId, {
          title: bookForm.title.trim(),
          publisher: bookForm.publisher.trim(),
          category_id: Number(bookForm.category_id),
          total_copies: Number(bookForm.total_copies),
          author_ids: bookForm.author_ids
        });
        setActionMsg({ type: 'success', text: `Book #${editingBookId} updated successfully.` });
      } else {
        // POST /api/books
        const created = await apiClient.createBook({
          title: bookForm.title.trim(),
          isbn: bookForm.isbn.trim(),
          publisher: bookForm.publisher.trim(),
          category_id: Number(bookForm.category_id),
          total_copies: Number(bookForm.total_copies),
          author_ids: bookForm.author_ids
        });
        setActionMsg({ type: 'success', text: `Book "${created.title}" added to catalog (ID #${created.book_id}).` });
      }
      resetBookForm();
      loadLibrarianData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteBook = async (book) => {
    if (!window.confirm(`Delete "${book.title}" (ID #${book.book_id})? This cannot be undone.`)) {
      return;
    }
    setProcessing(true);
    setActionMsg(null);
    try {
      // DELETE /api/books/{book_id}
      await apiClient.deleteBook(book.book_id);
      setActionMsg({ type: 'success', text: `Deleted "${book.title}" from catalog.` });
      if (editingBookId === book.book_id) {
        resetBookForm();
      }
      loadLibrarianData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  // --- Reservation Handlers ---
  const handleFulfillReservation = async (resId) => {
    setProcessing(true);
    setActionMsg(null);
    try {
      const resp = await apiClient.fulfillReservation(resId);
      setActionMsg({ type: 'success', text: resp.message });
      loadLibrarianData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  const handleCancelReservation = async (resId) => {
    setProcessing(true);
    setActionMsg(null);
    try {
      await apiClient.cancelReservation(resId);
      setActionMsg({ type: 'success', text: `Reservation #${resId} cancelled.` });
      loadLibrarianData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  const handleExpireOverdue = async () => {
    setProcessing(true);
    setActionMsg(null);
    try {
      const resp = await apiClient.expireOverdueReservations();
      setActionMsg({ type: 'success', text: `Expired ${resp.expired_count} stale hold(s) and reallocated freed copies.` });
      loadLibrarianData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="bg-gradient-to-r from-amber-950 via-orange-900/80 to-slate-900 border border-amber-500/30 rounded-3xl p-6 sm:p-8 text-white shadow-2xl mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-2 bg-amber-500/20 border border-amber-400/30 text-amber-200 px-3 py-1 rounded-full text-xs font-bold mb-2">
              <span>🛠️ Librarian Console</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              {subTab === 'circulation' ? 'Issue & Return Circulation' : 'Manage Library Catalog'}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              {subTab === 'circulation'
                ? 'Manage book borrowing, returns, and overdue fine tracking.'
                : 'Add new titles, update stock copies, and manage catalog metadata.'}
            </p>
          </div>

          {/* Sub-tab Switcher */}
          <div className="inline-flex bg-slate-900/70 border border-slate-700 rounded-xl p-1 shadow-sm">
            <button
              onClick={() => { setSubTab('circulation'); setActionMsg(null); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                subTab === 'circulation' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Issue & Return
            </button>
            <button
              onClick={() => { setSubTab('books'); setActionMsg(null); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                subTab === 'books' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Manage Books ({books.length})
            </button>
            <button
              onClick={() => { setSubTab('reservations'); setActionMsg(null); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                subTab === 'reservations' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Reservations ({reservations.filter((r) => r.status === 'waiting' || r.status === 'ready').length})
            </button>
          </div>
        </div>
      </div>

      {actionMsg && (
        <div className={`mb-6 p-4 rounded-xl text-xs font-semibold ${
          actionMsg.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            : 'bg-rose-50 text-rose-800 border border-rose-200'
        }`}>
          {actionMsg.text}
        </div>
      )}

      {subTab === 'circulation' ? (
        <>
          {/* Grid: Issue Form + Overdue Alert Box */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            {/* Issue Book Form */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
              <h3 className="text-base font-bold text-slate-900 mb-1">Issue Book</h3>
              <p className="text-xs text-slate-500 mb-4">
                Automatically checks 3-loan limit, stock availability, and unpaid fines.
              </p>

              <form onSubmit={handleIssueBook} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Member ID</label>
                  <input
                    type="number"
                    placeholder="e.g. 4 (Aarav), 5 (Diya)"
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Book ID</label>
                  <input
                    type="number"
                    placeholder="e.g. 1 to 32"
                    value={bookId}
                    onChange={(e) => setBookId(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={processing}
                  className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all"
                >
                  {processing ? 'Executing Procedure...' : 'Issue Book to Member'}
                </button>
              </form>
            </div>

            {/* Overdue Loans from View: overdue_books_view */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-base font-bold text-slate-900">Overdue Books</h3>
                <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                  {overdueLoans.length} Overdue
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4">Active loans past their due date with estimated late fees (Rs. 2/day).</p>

              {overdueLoans.length === 0 ? (
                <p className="text-xs text-emerald-600 font-semibold py-6 text-center">No overdue books at this time!</p>
              ) : (
                <div className="overflow-x-auto max-h-64 scrollbar-thin">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase font-semibold sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">Loan</th>
                        <th className="py-2.5 px-3">Borrower</th>
                        <th className="py-2.5 px-3">Book</th>
                        <th className="py-2.5 px-3">Days Late</th>
                        <th className="py-2.5 px-3">Est. Fine</th>
                        <th className="py-2.5 px-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {overdueLoans.map((ol) => (
                        <tr key={ol.loan_id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono text-slate-500">#{ol.loan_id}</td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-slate-800 block">{ol.member_name}</span>
                            <span className="text-[10px] text-slate-400">{ol.member_email}</span>
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-900">{ol.book_title}</td>
                          <td className="py-2.5 px-3 font-bold text-rose-600">+{ol.days_overdue} days</td>
                          <td className="py-2.5 px-3 font-bold text-slate-800">Rs. {ol.estimated_fine_rs}</td>
                          <td className="py-2.5 px-3">
                            <button
                              onClick={() => handleReturnBook(ol.loan_id)}
                              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[11px] font-bold"
                            >
                              Return Book
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Live Circulation Loans Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
            <h3 className="text-base font-bold text-slate-900 mb-4">All Library Loans</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Loan ID</th>
                    <th className="py-3 px-4">Borrower</th>
                    <th className="py-3 px-4">Book Title</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {allLoans.map((l) => (
                    <tr key={l.loan_id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-slate-500">#{l.loan_id}</td>
                      <td className="py-3 px-4 font-bold text-slate-800">{l.member_name}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{l.book_title}</td>
                      <td className="py-3 px-4 text-slate-600">{l.due_date}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          l.status === 'returned'
                            ? 'bg-emerald-100 text-emerald-800'
                            : l.status === 'overdue'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}>
                          {l.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {l.status !== 'returned' && (
                          <button
                            onClick={() => handleReturnBook(l.loan_id)}
                            className="px-3 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-xs font-bold transition-all"
                          >
                            Return
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : subTab === 'reservations' ? (
        /* Reservations & Waitlist Queue Management */
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Reservation & Waitlist Queue</h3>
              <p className="text-xs text-slate-500">Fulfill ready holds, cancel reservations, or sweep expired 48-hour holds.</p>
            </div>
            <button
              onClick={handleExpireOverdue}
              disabled={processing}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl transition-all"
            >
              Sweep Expired Holds (48h)
            </button>
          </div>

          {reservations.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No reservations recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Book</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Queue / Window</th>
                    <th className="py-3 px-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {reservations.map((r) => (
                    <tr key={r.reservation_id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-slate-500">#{r.reservation_id}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{r.member_name || `Member #${r.member_id}`}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{r.book_title || `Book #${r.book_id}`}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          r.status === 'ready'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'waiting'
                            ? 'bg-indigo-100 text-indigo-700'
                            : r.status === 'fulfilled'
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {r.status === 'waiting' && r.queue_position ? `Queue #${r.queue_position}` :
                         r.status === 'ready' && r.hours_remaining !== null ? `${r.hours_remaining}h left` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {r.status === 'ready' && (
                            <button
                              onClick={() => handleFulfillReservation(r.reservation_id)}
                              disabled={processing}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-bold"
                            >
                              Fulfill (Issue)
                            </button>
                          )}
                          {(r.status === 'waiting' || r.status === 'ready') && (
                            <button
                              onClick={() => handleCancelReservation(r.reservation_id)}
                              disabled={processing}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-[11px] font-bold"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Book CRUD Management Tab */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Add / Edit Book Form */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow h-fit">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-base font-bold text-slate-900">
                {editingBookId ? `Edit Book #${editingBookId}` : 'Add New Book'}
              </h3>
              {editingBookId && (
                <button
                  type="button"
                  onClick={resetBookForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 mb-4">
              {editingBookId
                ? 'Update book details, stock copies, and assigned authors.'
                : 'Add a new book with category and author details to the library catalog.'}
            </p>

            <form onSubmit={handleBookSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Book Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Designing Distributed Systems"
                  value={bookForm.title}
                  onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ISBN * {editingBookId && <span className="text-slate-400 font-normal">(locked on edit)</span>}
                </label>
                <input
                  type="text"
                  required={!editingBookId}
                  disabled={Boolean(editingBookId)}
                  placeholder="e.g. 978-0134685991"
                  value={bookForm.isbn}
                  onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Publisher *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. O'Reilly Media"
                  value={bookForm.publisher}
                  onChange={(e) => setBookForm({ ...bookForm, publisher: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
                  <select
                    value={bookForm.category_id}
                    onChange={(e) => setBookForm({ ...bookForm, category_id: e.target.value })}
                    className="w-full text-xs px-2.5 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {categories.map((cat) => (
                      <option key={cat.category_id} value={cat.category_id}>
                        {cat.category_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Total Copies *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={bookForm.total_copies}
                    onChange={(e) => setBookForm({ ...bookForm, total_copies: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Authors * <span className="text-slate-400 font-normal">({bookForm.author_ids.length} selected)</span>
                </label>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1 bg-slate-50">
                  {authors.map((a) => (
                    <label
                      key={a.author_id}
                      className="flex items-center space-x-2 text-xs text-slate-700 px-2 py-1 rounded hover:bg-white cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={bookForm.author_ids.includes(a.author_id)}
                        onChange={() => handleToggleAuthor(a.author_id)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>{a.author_name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={processing}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all"
              >
                {processing ? 'Saving...' : editingBookId ? 'Update Book' : 'Add Book to Catalog'}
              </button>
            </form>
          </div>

          {/* Right 2 Columns: Existing Books Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
            <h3 className="text-base font-bold text-slate-900 mb-4">Catalog Inventory ({books.length} Books)</h3>
            {loading ? (
              <p className="text-xs text-slate-400 py-8 text-center">Loading books...</p>
            ) : (
              <div className="overflow-x-auto max-h-[600px] scrollbar-thin">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-semibold sticky top-0">
                    <tr>
                      <th className="py-3 px-3">ID</th>
                      <th className="py-3 px-3">Title & Authors</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Stock</th>
                      <th className="py-3 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {books.map((b) => (
                      <tr key={b.book_id} className="hover:bg-slate-50">
                        <td className="py-3 px-3 font-mono text-slate-500">#{b.book_id}</td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900 block">{b.title}</span>
                          <span className="text-[11px] text-slate-400">
                            {b.authors?.map((a) => a.author_name).join(', ') || '—'} · {b.isbn}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-600">{b.category?.category_name || '—'}</td>
                        <td className="py-3 px-3 font-semibold text-slate-800">
                          {b.available_copies} / {b.total_copies}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleEditClick(b)}
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-[11px] font-bold border border-indigo-200"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteBook(b)}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded text-[11px] font-bold border border-rose-200"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

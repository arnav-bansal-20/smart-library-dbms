import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function MyLoansPage() {
  const { user } = useAuth();
  const [loans, setLoans] = useState([]);
  const [fines, setFines] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingFineId, setPayingFineId] = useState(null);
  const [paymentMsg, setPaymentMsg] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [loansData, finesData, resData] = await Promise.all([
        apiClient.getMyLoans(),
        apiClient.getMyFines(),
        apiClient.getMyReservations().catch(() => [])
      ]);
      setLoans(loansData);
      setFines(finesData);
      setReservations(resData);
    } catch (err) {
      console.error('Error fetching loan/fine profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelReservation = async (reservationId) => {
    setPaymentMsg(null);
    try {
      await apiClient.cancelReservation(reservationId);
      setPaymentMsg({ type: 'success', text: `Reservation #${reservationId} cancelled.` });
      loadData();
    } catch (err) {
      setPaymentMsg({ type: 'error', text: err.message });
    }
  };

  const handlePayFine = async (paymentId) => {
    const ref = window.prompt('Enter your UPI / Card Transaction Reference (min 6 characters):', `UPI-${Date.now()}`);
    if (!ref || ref.trim().length < 6) {
      setPaymentMsg({ type: 'error', text: 'A valid transaction reference (at least 6 characters) is required.' });
      return;
    }
    setPayingFineId(paymentId);
    setPaymentMsg(null);
    try {
      const res = await apiClient.payFine(paymentId, 'upi', ref.trim());
      setPaymentMsg({ type: 'success', text: res.message });
      loadData();
    } catch (err) {
      setPaymentMsg({ type: 'error', text: err.message });
    } finally {
      setPayingFineId(null);
    }
  };

  const activeLoans = loans.filter(l => l.status === 'issued' || l.status === 'overdue');
  const pastLoans = loans.filter(l => l.status === 'returned');
  const pendingFines = fines.filter(f => f.paid_status === 'pending');
  const totalPendingFine = pendingFines.reduce((sum, f) => sum + f.amount, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">My Borrowings & Fines</h1>
        <p className="text-xs text-slate-500 mt-1">
          Track your active loans, return due dates, and fine payment history.
        </p>
      </div>

      {paymentMsg && (
        <div className={`mb-6 p-4 rounded-xl text-xs font-semibold ${
          paymentMsg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
        }`}>
          {paymentMsg.text}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 card-shadow">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Active Loans</span>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-slate-900">{activeLoans.length}</span>
            <span className="text-xs font-semibold text-slate-500">/ 3 allowed</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 card-shadow">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Overdue Loans</span>
          <div className="flex items-baseline space-x-2">
            <span className={`text-3xl font-extrabold ${activeLoans.some(l => l.status === 'overdue') ? 'text-rose-600' : 'text-slate-900'}`}>
              {activeLoans.filter(l => l.status === 'overdue').length}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 card-shadow">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Outstanding Fines</span>
          <div className="flex items-baseline space-x-2">
            <span className={`text-3xl font-extrabold ${totalPendingFine > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
              Rs. {totalPendingFine.toFixed(2)}
            </span>
          </div>
          {(() => {
            const accruing = activeLoans.reduce((sum, l) => {
              if (l.fine_amount || (l.status !== 'overdue' && new Date(l.due_date) >= new Date())) return sum;
              const days = Math.max(0, Math.floor((new Date() - new Date(l.due_date)) / (1000 * 60 * 60 * 24)));
              return sum + days * 2;
            }, 0);
            return accruing > 0 ? (
              <span className="text-[11px] font-semibold text-rose-600 block mt-1">
                + Est. Rs. {accruing.toFixed(2)} accruing (billed on return)
              </span>
            ) : null;
          })()}
        </div>
      </div>

      {/* Active Loans Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow mb-8">
        <h3 className="text-base font-bold text-slate-900 mb-4">Currently Borrowed Books</h3>
        {activeLoans.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">You have no active loans. Browse the catalog to borrow books.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="py-3 px-4">Book Title</th>
                  <th className="py-3 px-4">Issue Date</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Late Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {activeLoans.map((l) => (
                  <tr key={l.loan_id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-bold text-slate-900">{l.book_title}</td>
                    <td className="py-3 px-4 text-slate-600">{l.issue_date}</td>
                    <td className="py-3 px-4 text-slate-600">{l.due_date}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        l.status === 'overdue' ? 'bg-rose-100 text-rose-700' : 'bg-indigo-100 text-indigo-700'
                      }`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {l.fine_amount ? (
                        `Rs. ${l.fine_amount.toFixed(2)}`
                      ) : l.status === 'overdue' || (l.status === 'issued' && new Date(l.due_date) < new Date()) ? (
                        (() => {
                          const days = Math.max(0, Math.floor((new Date() - new Date(l.due_date)) / (1000 * 60 * 60 * 24)));
                          return days > 0 ? (
                            <span className="text-rose-600 font-semibold" title="Accruing at Rs. 2.00/day; billed to Fine Ledger on return">
                              Est. Rs. {(days * 2).toFixed(2)} ({days}d)
                            </span>
                          ) : 'Rs. 0.00';
                        })()
                      ) : (
                        'Rs. 0.00'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Fines Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow mb-8">
        <h3 className="text-base font-bold text-slate-900 mb-4">Fine Ledger (Rs. 2 per day late)</h3>
        {fines.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No fines on record. Excellent job returning on time!</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="py-3 px-4">Loan Reference</th>
                  <th className="py-3 px-4">Book Title</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Payment Date</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {fines.map((f) => (
                  <tr key={f.payment_id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-slate-500">#{f.loan_id}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{f.book_title}</td>
                    <td className="py-3 px-4 font-bold text-slate-800">Rs. {f.amount.toFixed(2)}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        f.paid_status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {f.paid_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">{f.payment_date || 'Pending'}</td>
                    <td className="py-3 px-4">
                      {f.paid_status === 'pending' && (
                        <button
                          onClick={() => handlePayFine(f.payment_id)}
                          disabled={payingFineId === f.payment_id}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm"
                        >
                          {payingFineId === f.payment_id ? 'Processing...' : 'Pay Fine'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reservations & Waitlist Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
        <h3 className="text-base font-bold text-slate-900 mb-4">My Reservations & Waitlist</h3>
        {reservations.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">You have no book reservations. Reserve unavailable books from the catalog.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="py-3 px-4">Book Title</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Queue Position</th>
                  <th className="py-3 px-4">Pickup Window</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {reservations.map((r) => (
                  <tr key={r.reservation_id} className="hover:bg-slate-50">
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
                    <td className="py-3 px-4 text-slate-600">
                      {r.queue_position ? `#${r.queue_position}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {r.status === 'ready' && r.hours_remaining !== null
                        ? `${r.hours_remaining}h remaining`
                        : '—'}
                    </td>
                    <td className="py-3 px-4">
                      {(r.status === 'waiting' || r.status === 'ready') && (
                        <button
                          onClick={() => handleCancelReservation(r.reservation_id)}
                          className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-all"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

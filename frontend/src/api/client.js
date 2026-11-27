const API_BASE = '/api';

export const apiClient = {
  // --- Token Management ---
  getToken() {
    return localStorage.getItem('token');
  },
  setToken(token) {
    localStorage.setItem('token', token);
  },
  removeToken() {
    localStorage.removeItem('token');
  },

  // --- Base Fetch Wrapper ---
  async request(endpoint, options = {}) {
    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    if (response.status === 204) {
      return null;
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data.detail || 'An error occurred during request processing';
      throw new Error(errorMsg);
    }

    return data;
  },

  // --- Auth Endpoints ---
  async login(email, password) {
    const data = await this.request('/auth/login-json', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(data.access_token);
    return data;
  },

  async register(userData) {
    return await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  async getCurrentUser() {
    return await this.request('/auth/me');
  },

  async logout() {
    try {
      if (this.getToken()) {
        await this.request('/auth/logout', { method: 'POST' });
      }
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      this.removeToken();
    }
  },

  // --- Books & Catalog ---
  async getBooks(params = {}) {
    const query = new URLSearchParams(params).toString();
    return await this.request(`/books${query ? `?${query}` : ''}`);
  },

  async getBookDetail(bookId) {
    return await this.request(`/books/${bookId}`);
  },

  async getCategories() {
    return await this.request('/books/categories');
  },

  async getAuthors() {
    return await this.request('/books/authors');
  },

  async createBook(bookData) {
    return await this.request('/books', {
      method: 'POST',
      body: JSON.stringify(bookData),
    });
  },

  async updateBook(bookId, bookData) {
    return await this.request(`/books/${bookId}`, {
      method: 'PUT',
      body: JSON.stringify(bookData),
    });
  },

  async deleteBook(bookId) {
    return await this.request(`/books/${bookId}`, {
      method: 'DELETE',
    });
  },

  // --- NLP Features ---
  async searchNLP(query) {
    return await this.request(`/search?q=${encodeURIComponent(query)}`);
  },

  async getRecommendations(memberId) {
    return await this.request(`/recommend/${memberId}`);
  },

  async getTrendingSearches() {
    return await this.request('/trending-searches');
  },

  async testSentiment(text) {
    return await this.request('/sentiment-test', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  // --- Loans & Circulation ---
  async issueBook(memberId, bookId) {
    return await this.request('/loans/issue', {
      method: 'POST',
      body: JSON.stringify({ member_id: memberId, book_id: bookId }),
    });
  },

  async returnBook(loanId) {
    return await this.request(`/loans/${loanId}/return`, {
      method: 'POST',
    });
  },

  async getMyLoans() {
    return await this.request('/loans/my-loans');
  },

  async getAllLoans(statusFilter = '') {
    const query = statusFilter ? `?status_filter=${statusFilter}` : '';
    return await this.request(`/loans/all${query}`);
  },

  async getOverdueLoans() {
    return await this.request('/loans/overdue');
  },

  // --- Fines ---
  async getMyFines() {
    return await this.request('/fines/my-fines');
  },

  async getAllFines(statusFilter = '') {
    const query = statusFilter ? `?status_filter=${statusFilter}` : '';
    return await this.request(`/fines/all${query}`);
  },

  async payFine(paymentId, paymentMethod = 'upi', transactionRef = '') {
    return await this.request(`/fines/${paymentId}/pay`, {
      method: 'POST',
      body: JSON.stringify({
        payment_method: paymentMethod,
        transaction_ref: transactionRef,
      }),
    });
  },

  // --- Reviews ---
  async addReview(bookId, rating, reviewText) {
    return await this.request('/reviews', {
      method: 'POST',
      body: JSON.stringify({
        book_id: bookId,
        rating,
        review_text: reviewText,
      }),
    });
  },

  async getBookReviews(bookId) {
    return await this.request(`/reviews/book/${bookId}`);
  },

  // --- Admin ---
  async getAdminStats() {
    return await this.request('/admin/stats');
  },

  async getMembersSummary() {
    return await this.request('/admin/members-summary');
  },

  // --- Reservations & Waitlist ---
  async reserveBook(bookId) {
    return await this.request('/reservations', {
      method: 'POST',
      body: JSON.stringify({ book_id: bookId }),
    });
  },

  async getMyReservations() {
    return await this.request('/reservations/my');
  },

  async getBookReservationStatus(bookId) {
    return await this.request(`/reservations/book/${bookId}/status`);
  },

  async getMyNotifications() {
    return await this.request('/reservations/notifications');
  },

  async markNotificationRead(notifId) {
    return await this.request(`/reservations/notifications/${notifId}/read`, {
      method: 'POST',
    });
  },

  async cancelReservation(reservationId) {
    return await this.request(`/reservations/${reservationId}/cancel`, {
      method: 'POST',
    });
  },

  async getAllReservations(statusFilter = '') {
    const query = statusFilter ? `?status_filter=${statusFilter}` : '';
    return await this.request(`/reservations/all${query}`);
  },

  async fulfillReservation(reservationId) {
    return await this.request(`/reservations/${reservationId}/fulfill`, {
      method: 'POST',
    });
  },

  async expireOverdueReservations() {
    return await this.request('/reservations/expire-overdue', {
      method: 'POST',
    });
  },
};

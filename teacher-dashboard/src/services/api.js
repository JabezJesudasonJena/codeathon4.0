import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth
export const login = (email, password) => api.post('/auth/login', { email, password });
export const register = (data) => api.post('/auth/register', data);
export const getMe = () => api.get('/auth/me');

// Lessons
export const getLessons = (params) => api.get('/lessons', { params });
export const getLesson = (id) => api.get(`/lessons/${id}`);
export const createLesson = (formData) => api.post('/lessons', formData, {
  headers: { 'Content-Type': 'multipart/form-data' },
});
export const updateLesson = (id, data) => api.put(`/lessons/${id}`, data);
export const deleteLesson = (id) => api.delete(`/lessons/${id}`);

// Quizzes
export const getQuizzesForLesson = (lessonId) => api.get(`/quizzes/lesson/${lessonId}`);
export const getQuiz = (id) => api.get(`/quizzes/${id}`);
export const createQuiz = (data) => api.post('/quizzes', data);

// Analytics
export const getClassAnalytics = () => api.get('/analytics/class');
export const getAtRiskStudents = () => api.get('/analytics/at-risk');

export default api;
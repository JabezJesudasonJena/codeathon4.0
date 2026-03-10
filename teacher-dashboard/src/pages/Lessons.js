import React, { useState, useEffect } from 'react';
import { getLessons, createLesson, updateLesson, deleteLesson } from '../services/api';
import LessonModal from '../components/LessonModal';
import '../styles/App.css';

function Lessons() {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingLesson, setEditingLesson] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  useEffect(() => {
    fetchLessons();
  }, []);

  const fetchLessons = async () => {
    try {
      const response = await getLessons({
        search: searchTerm,
        subject: subjectFilter,
      });
      setLessons(response.data.lessons);
    } catch (error) {
      console.error('Error fetching lessons:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateLesson = () => {
    setEditingLesson(null);
    setShowModal(true);
  };

  const handleEditLesson = (lesson) => {
    setEditingLesson(lesson);
    setShowModal(true);
  };

  const handleDeleteLesson = async (lessonId) => {
    if (!window.confirm('Are you sure you want to delete this lesson?')) return;
    
    try {
      await deleteLesson(lessonId);
      setLessons(lessons.filter(l => l.id !== lessonId));
    } catch (error) {
      console.error('Error deleting lesson:', error);
      alert('Failed to delete lesson');
    }
  };

  const handleSaveLesson = async (lessonData) => {
    try {
      if (editingLesson) {
        const response = await updateLesson(editingLesson.id, lessonData);
        setLessons(lessons.map(l => 
          l.id === editingLesson.id ? response.data.lesson : l
        ));
      } else {
        const response = await createLesson(lessonData);
        setLessons([response.data.lesson, ...lessons]);
      }
      setShowModal(false);
    } catch (error) {
      console.error('Error saving lesson:', error);
      throw error;
    }
  };

  const subjects = [...new Set(lessons.map(l => l.subject))];

  const filteredLessons = lessons.filter(lesson => {
    const matchesSearch = lesson.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         lesson.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = !subjectFilter || lesson.subject === subjectFilter;
    return matchesSearch && matchesSubject;
  });

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>Lessons</h1>
        <button className="btn btn-primary" onClick={handleCreateLesson}>
          Create New Lesson
        </button>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px', gap: '1rem' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <input
                type="text"
                className="form-input"
                placeholder="Search lessons..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <select
                className="form-select"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="">All Subjects</option>
                {subjects.map(subject => (
                  <option key={subject} value={subject}>{subject}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Lessons Grid */}
      <div className="lessons-grid">
        {filteredLessons.map(lesson => (
          <div key={lesson.id} className="lesson-card">
            <div className="lesson-image">
              📚
            </div>
            <div className="lesson-content">
              <h3 className="lesson-title">{lesson.title}</h3>
              <p className="lesson-description">{lesson.description}</p>
              
              <div className="lesson-meta">
                <span>📖 {lesson.subject}</span>
                <span>🎯 Grade {lesson.gradeLevel}</span>
              </div>

              <div className="lesson-meta">
                <span>⏱️ {lesson.estimatedDuration} min</span>
                <span>📊 {lesson.difficulty}</span>
              </div>

              <div className="lesson-actions">
                <button 
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleEditLesson(lesson)}
                >
                  Edit
                </button>
                <button 
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDeleteLesson(lesson.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredLessons.length === 0 && (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: '3rem' }}>
            <h3 style={{ color: '#666', marginBottom: '1rem' }}>No lessons found</h3>
            <p style={{ color: '#888' }}>
              {searchTerm || subjectFilter 
                ? 'Try adjusting your search criteria'
                : 'Create your first lesson to get started'
              }
            </p>
          </div>
        </div>
      )}

      {/* Lesson Modal */}
      {showModal && (
        <LessonModal
          lesson={editingLesson}
          onSave={handleSaveLesson}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}

export default Lessons;
import React, { useState, useEffect } from 'react';
import '../styles/App.css';

function LessonModal({ lesson, onSave, onClose }) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    content: '',
    subject: '',
    gradeLevel: '',
    difficulty: 'beginner',
    estimatedDuration: '',
    learningObjectives: '',
    prerequisites: '',
    resources: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (lesson) {
      setFormData({
        title: lesson.title || '',
        description: lesson.description || '',
        content: lesson.content || '',
        subject: lesson.subject || '',
        gradeLevel: lesson.gradeLevel || '',
        difficulty: lesson.difficulty || 'beginner',
        estimatedDuration: lesson.estimatedDuration || '',
        learningObjectives: lesson.learningObjectives || '',
        prerequisites: lesson.prerequisites || '',
        resources: lesson.resources || ''
      });
    }
  }, [lesson]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Create FormData for file upload support
      const submitData = new FormData();
      Object.keys(formData).forEach(key => {
        if (formData[key]) {
          submitData.append(key, formData[key]);
        }
      });

      await onSave(submitData);
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to save lesson');
    } finally {
      setLoading(false);
    }
  };

  const subjects = [
    'Mathematics', 'Science', 'English', 'History', 'Geography', 
    'Physics', 'Chemistry', 'Biology', 'Computer Science', 'Art'
  ];

  const gradeLevels = [
    '6', '7', '8', '9', '10', '11', '12'
  ];

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">
            {lesson ? 'Edit Lesson' : 'Create New Lesson'}
          </h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        {error && <div className="error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input
              type="text"
              name="title"
              className="form-input"
              value={formData.title}
              onChange={handleChange}
              placeholder="Enter lesson title"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description *</label>
            <textarea
              name="description"
              className="form-textarea"
              value={formData.description}
              onChange={handleChange}
              placeholder="Brief description of the lesson"
              rows="3"
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Subject *</label>
              <select
                name="subject"
                className="form-select"
                value={formData.subject}
                onChange={handleChange}
                required
              >
                <option value="">Select Subject</option>
                {subjects.map(subject => (
                  <option key={subject} value={subject}>{subject}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Grade Level *</label>
              <select
                name="gradeLevel"
                className="form-select"
                value={formData.gradeLevel}
                onChange={handleChange}
                required
              >
                <option value="">Select Grade</option>
                {gradeLevels.map(grade => (
                  <option key={grade} value={grade}>Grade {grade}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Difficulty</label>
              <select
                name="difficulty"
                className="form-select"
                value={formData.difficulty}
                onChange={handleChange}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Estimated Duration (minutes)</label>
            <input
              type="number"
              name="estimatedDuration"
              className="form-input"
              value={formData.estimatedDuration}
              onChange={handleChange}
              placeholder="e.g., 45"
              min="5"
              max="180"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Content *</label>
            <textarea
              name="content"
              className="form-textarea"
              value={formData.content}
              onChange={handleChange}
              placeholder="Main lesson content, instructions, and materials"
              rows="6"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Learning Objectives</label>
            <textarea
              name="learningObjectives"
              className="form-textarea"
              value={formData.learningObjectives}
              onChange={handleChange}
              placeholder="What students will learn from this lesson (one per line)"
              rows="3"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Prerequisites</label>
            <textarea
              name="prerequisites"
              className="form-textarea"
              value={formData.prerequisites}
              onChange={handleChange}
              placeholder="What students should know before taking this lesson"
              rows="2"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Additional Resources</label>
            <textarea
              name="resources"
              className="form-textarea"
              value={formData.resources}
              onChange={handleChange}
              placeholder="Links to additional materials, videos, readings, etc. (one per line)"
              rows="3"
            />
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '2rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? 'Saving...' : (lesson ? 'Update Lesson' : 'Create Lesson')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default LessonModal;
import React, { useState, useEffect } from 'react';
import { Bar } from 'react-chartjs-2';
import api from '../services/api';
import '../styles/App.css';

function Students() {
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      // Mock data - in real app, this would come from API
      const mockStudents = [
        {
          id: 1,
          name: 'Alice Johnson',
          email: 'alice@school.edu',
          grade: 8,
          overallProgress: 85,
          lessonsCompleted: 12,
          totalLessons: 15,
          avgQuizScore: 88,
          lastActivity: '2024-01-15',
          strongSubjects: ['Math', 'Science'],
          needsHelp: ['English'],
          progressData: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            data: [75, 78, 82, 85]
          }
        },
        {
          id: 2,
          name: 'Bob Smith',
          email: 'bob@school.edu',
          grade: 8,
          overallProgress: 72,
          lessonsCompleted: 10,
          totalLessons: 15,
          avgQuizScore: 76,
          lastActivity: '2024-01-14',
          strongSubjects: ['History'],
          needsHelp: ['Math', 'Science'],
          progressData: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            data: [65, 68, 70, 72]
          }
        },
        {
          id: 3,
          name: 'Carol Davis',
          email: 'carol@school.edu',
          grade: 8,
          overallProgress: 94,
          lessonsCompleted: 14,
          totalLessons: 15,
          avgQuizScore: 92,
          lastActivity: '2024-01-15',
          strongSubjects: ['English', 'History', 'Science'],
          needsHelp: [],
          progressData: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            data: [88, 90, 92, 94]
          }
        },
        {
          id: 4,
          name: 'David Wilson',
          email: 'david@school.edu',
          grade: 8,
          overallProgress: 58,
          lessonsCompleted: 7,
          totalLessons: 15,
          avgQuizScore: 62,
          lastActivity: '2024-01-12',
          strongSubjects: [],
          needsHelp: ['Math', 'Science', 'English'],
          progressData: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            data: [45, 52, 55, 58]
          }
        },
        {
          id: 5,
          name: 'Emma Brown',
          email: 'emma@school.edu',
          grade: 8,
          overallProgress: 79,
          lessonsCompleted: 11,
          totalLessons: 15,
          avgQuizScore: 81,
          lastActivity: '2024-01-15',
          strongSubjects: ['English', 'History'],
          needsHelp: ['Math'],
          progressData: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            data: [70, 74, 77, 79]
          }
        }
      ];
      setStudents(mockStudents);
    } catch (error) {
      console.error('Error fetching students:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredStudents = students.filter(student =>
    student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    student.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getProgressColor = (progress) => {
    if (progress >= 80) return '#10B981';
    if (progress >= 60) return '#F59E0B';
    return '#EF4444';
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
      },
    },
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 style={{ marginBottom: '2rem' }}>Students</h1>

      {/* Search */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="card-body">
          <input
            type="text"
            className="form-input"
            placeholder="Search students by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedStudent ? '1fr 400px' : '1fr', gap: '2rem' }}>
        {/* Students List */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Class Overview ({filteredStudents.length} students)</h3>
          </div>
          <div className="card-body">
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Grade</th>
                    <th>Progress</th>
                    <th>Lessons</th>
                    <th>Avg Quiz Score</th>
                    <th>Last Activity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map(student => (
                    <tr 
                      key={student.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedStudent(student)}
                    >
                      <td>
                        <div>
                          <div style={{ fontWeight: '600' }}>{student.name}</div>
                          <div style={{ fontSize: '0.875rem', color: '#666' }}>{student.email}</div>
                        </div>
                      </td>
                      <td>{student.grade}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{
                            width: '60px',
                            height: '8px',
                            backgroundColor: '#e9ecef',
                            borderRadius: '4px',
                            overflow: 'hidden'
                          }}>
                            <div style={{
                              width: `${student.overallProgress}%`,
                              height: '100%',
                              backgroundColor: getProgressColor(student.overallProgress)
                            }}></div>
                          </div>
                          <span style={{ 
                            fontSize: '0.875rem',
                            fontWeight: '600',
                            color: getProgressColor(student.overallProgress)
                          }}>
                            {student.overallProgress}%
                          </span>
                        </div>
                      </td>
                      <td>{student.lessonsCompleted}/{student.totalLessons}</td>
                      <td style={{ 
                        color: getProgressColor(student.avgQuizScore),
                        fontWeight: '600'
                      }}>
                        {student.avgQuizScore}%
                      </td>
                      <td>{new Date(student.lastActivity).toLocaleDateString()}</td>
                      <td>
                        <span style={{
                          padding: '0.25rem 0.75rem',
                          borderRadius: '12px',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          backgroundColor: student.overallProgress >= 80 ? '#d4edda' : 
                                          student.overallProgress >= 60 ? '#fff3cd' : '#f8d7da',
                          color: student.overallProgress >= 80 ? '#155724' : 
                                 student.overallProgress >= 60 ? '#856404' : '#721c24'
                        }}>
                          {student.overallProgress >= 80 ? 'Excellent' : 
                           student.overallProgress >= 60 ? 'Good' : 'Needs Help'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Student Detail Panel */}
        {selectedStudent && (
          <div className="card">
            <div className="card-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="card-title">{selectedStudent.name}</h3>
                <button 
                  className="modal-close"
                  onClick={() => setSelectedStudent(null)}
                >
                  ×
                </button>
              </div>
            </div>
            <div className="card-body">
              <div style={{ marginBottom: '2rem' }}>
                <h4>Progress Over Time</h4>
                <div style={{ height: '200px', marginTop: '1rem' }}>
                  <Bar
                    data={{
                      labels: selectedStudent.progressData.labels,
                      datasets: [{
                        label: 'Progress %',
                        data: selectedStudent.progressData.data,
                        backgroundColor: 'rgba(102, 126, 234, 0.7)',
                        borderColor: '#667eea',
                        borderWidth: 2,
                      }]
                    }}
                    options={chartOptions}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <h4>Strong Subjects</h4>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  {selectedStudent.strongSubjects.length > 0 ? (
                    selectedStudent.strongSubjects.map(subject => (
                      <span key={subject} style={{
                        padding: '0.25rem 0.75rem',
                        backgroundColor: '#d4edda',
                        color: '#155724',
                        borderRadius: '12px',
                        fontSize: '0.875rem'
                      }}>
                        {subject}
                      </span>
                    ))
                  ) : (
                    <span style={{ color: '#666', fontStyle: 'italic' }}>None identified yet</span>
                  )}
                </div>
              </div>

              <div>
                <h4>Needs Support In</h4>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  {selectedStudent.needsHelp.length > 0 ? (
                    selectedStudent.needsHelp.map(subject => (
                      <span key={subject} style={{
                        padding: '0.25rem 0.75rem',
                        backgroundColor: '#f8d7da',
                        color: '#721c24',
                        borderRadius: '12px',
                        fontSize: '0.875rem'
                      }}>
                        {subject}
                      </span>
                    ))
                  ) : (
                    <span style={{ color: '#666', fontStyle: 'italic' }}>All subjects are strong</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Students;
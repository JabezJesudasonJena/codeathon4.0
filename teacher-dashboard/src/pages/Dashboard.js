import React, { useState, useEffect } from 'react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { getClassAnalytics, getAtRiskStudents } from '../services/api';
import '../styles/App.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

function Dashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [atRiskStudents, setAtRiskStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [analyticsRes, atRiskRes] = await Promise.all([
        getClassAnalytics(),
        getAtRiskStudents()
      ]);
      setAnalytics(analyticsRes.data);
      setAtRiskStudents(atRiskRes.data.students);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  const progressData = {
    labels: analytics?.weeklyProgress?.map(week => `Week ${week.week}`) || [],
    datasets: [
      {
        label: 'Average Progress (%)',
        data: analytics?.weeklyProgress?.map(week => week.avgProgress) || [],
        borderColor: '#667eea',
        backgroundColor: 'rgba(102, 126, 234, 0.1)',
        tension: 0.1,
      },
    ],
  };

  const engagementData = {
    labels: ['Very High', 'High', 'Medium', 'Low'],
    datasets: [
      {
        data: analytics?.engagementLevels || [25, 35, 30, 10],
        backgroundColor: [
          '#10B981',
          '#667eea',
          '#F59E0B',
          '#EF4444',
        ],
      },
    ],
  };

  const performanceData = {
    labels: analytics?.subjectPerformance?.map(subject => subject.subject) || [],
    datasets: [
      {
        label: 'Average Score (%)',
        data: analytics?.subjectPerformance?.map(subject => subject.avgScore) || [],
        backgroundColor: 'rgba(102, 126, 234, 0.7)',
        borderColor: '#667eea',
        borderWidth: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
      },
    },
  };

  return (
    <div className="container">
      <h1 style={{ marginBottom: '2rem', color: '#333' }}>Dashboard</h1>
      
      {/* Stats Overview */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{analytics?.totalStudents || 0}</div>
          <div className="stat-label">Total Students</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{analytics?.activeLessons || 0}</div>
          <div className="stat-label">Active Lessons</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{analytics?.averageProgress || 0}%</div>
          <div className="stat-label">Average Progress</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{atRiskStudents.length}</div>
          <div className="stat-label">At-Risk Students</div>
        </div>
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem' }}>
        <div className="chart-container">
          <h3 className="chart-title">Weekly Progress Trend</h3>
          <div style={{ height: '300px' }}>
            <Line data={progressData} options={chartOptions} />
          </div>
        </div>

        <div className="chart-container">
          <h3 className="chart-title">Student Engagement Levels</h3>
          <div style={{ height: '300px' }}>
            <Doughnut data={engagementData} options={chartOptions} />
          </div>
        </div>

        <div className="chart-container">
          <h3 className="chart-title">Subject Performance</h3>
          <div style={{ height: '300px' }}>
            <Bar data={performanceData} options={chartOptions} />
          </div>
        </div>

        {/* At-Risk Students */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">At-Risk Students</h3>
          </div>
          <div className="card-body">
            {atRiskStudents.length === 0 ? (
              <p style={{ color: '#666' }}>No at-risk students identified</p>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Progress</th>
                      <th>Last Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {atRiskStudents.map((student, index) => (
                      <tr key={index}>
                        <td>{student.name}</td>
                        <td>
                          <span style={{ 
                            color: student.progress < 30 ? '#EF4444' : student.progress < 60 ? '#F59E0B' : '#10B981',
                            fontWeight: 'bold'
                          }}>
                            {student.progress}%
                          </span>
                        </td>
                        <td>{new Date(student.lastActivity).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
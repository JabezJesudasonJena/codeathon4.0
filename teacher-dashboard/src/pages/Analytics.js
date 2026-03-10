import React, { useState, useEffect } from 'react';
import { Line, Bar, Doughnut, Radar } from 'react-chartjs-2';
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
  RadialLinearScale,
} from 'chart.js';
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
  ArcElement,
  RadialLinearScale
);

function Analytics() {
  const [timeRange, setTimeRange] = useState('month');
  const [selectedMetric, setSelectedMetric] = useState('progress');
  const [loading, setLoading] = useState(false);

  // Mock analytics data
  const analyticsData = {
    engagement: {
      daily: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        data: [85, 92, 78, 88, 95, 45, 52]
      },
      weekly: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        data: [82, 86, 79, 88]
      },
      monthly: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        data: [75, 82, 86, 79, 88, 91]
      }
    },
    progress: {
      overall: 84,
      bySubject: {
        labels: ['Mathematics', 'Science', 'English', 'History', 'Geography'],
        data: [88, 82, 91, 76, 79]
      },
      byGradeLevel: {
        labels: ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9'],
        data: [92, 87, 84, 78]
      }
    },
    performance: {
      quizScores: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        datasets: [
          {
            label: 'Class Average',
            data: [78, 82, 85, 88],
            borderColor: '#667eea',
            backgroundColor: 'rgba(102, 126, 234, 0.1)',
          },
          {
            label: 'Top Performers',
            data: [95, 96, 97, 98],
            borderColor: '#10B981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
          }
        ]
      },
      difficultyDistribution: {
        labels: ['Easy', 'Medium', 'Hard', 'Very Hard'],
        data: [35, 40, 20, 5],
        backgroundColor: ['#10B981', '#F59E0B', '#EF4444', '#8B5CF6']
      }
    },
    learningPatterns: {
      labels: ['Visual', 'Auditory', 'Kinesthetic', 'Reading/Writing'],
      datasets: [{
        label: 'Learning Style Distribution',
        data: [40, 25, 20, 15],
        backgroundColor: [
          'rgba(102, 126, 234, 0.8)',
          'rgba(16, 185, 129, 0.8)',
          'rgba(245, 158, 11, 0.8)',
          'rgba(239, 68, 68, 0.8)',
        ],
        borderWidth: 2,
        borderColor: '#fff'
      }]
    },
    adaptiveLearning: {
      labels: ['Comprehension', 'Problem Solving', 'Retention', 'Application', 'Analysis', 'Synthesis'],
      datasets: [
        {
          label: 'Class Average',
          data: [85, 78, 82, 74, 79, 73],
          backgroundColor: 'rgba(102, 126, 234, 0.3)',
          borderColor: '#667eea',
          borderWidth: 2,
        },
        {
          label: 'Individual Student',
          data: [90, 75, 88, 70, 85, 78],
          backgroundColor: 'rgba(16, 185, 129, 0.3)',
          borderColor: '#10B981',
          borderWidth: 2,
        }
      ]
    }
  };

  const engagementData = {
    labels: analyticsData.engagement[timeRange].labels,
    datasets: [
      {
        label: 'Engagement Rate (%)',
        data: analyticsData.engagement[timeRange].data,
        borderColor: '#667eea',
        backgroundColor: 'rgba(102, 126, 234, 0.1)',
        tension: 0.1,
        fill: true,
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

  const radarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      r: {
        beginAtZero: true,
        max: 100,
      },
    },
    plugins: {
      legend: {
        position: 'top',
      },
    },
  };

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>Analytics Dashboard</h1>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <select
            className="form-select"
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <select
            className="form-select"
            value={selectedMetric}
            onChange={(e) => setSelectedMetric(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="progress">Progress</option>
            <option value="engagement">Engagement</option>
            <option value="performance">Performance</option>
          </select>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">84%</div>
          <div className="stat-label">Overall Progress</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">92%</div>
          <div className="stat-label">Completion Rate</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">86%</div>
          <div className="stat-label">Average Quiz Score</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">78%</div>
          <div className="stat-label">Engagement Rate</div>
        </div>
      </div>

      {/* Main Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))', gap: '2rem' }}>
        
        {/* Engagement Trends */}
        <div className="chart-container">
          <h3 className="chart-title">Student Engagement Trends</h3>
          <div style={{ height: '300px' }}>
            <Line data={engagementData} options={chartOptions} />
          </div>
        </div>

        {/* Performance Comparison */}
        <div className="chart-container">
          <h3 className="chart-title">Quiz Performance Trends</h3>
          <div style={{ height: '300px' }}>
            <Line data={analyticsData.performance.quizScores} options={chartOptions} />
          </div>
        </div>

        {/* Subject Performance */}
        <div className="chart-container">
          <h3 className="chart-title">Subject Performance</h3>
          <div style={{ height: '300px' }}>
            <Bar
              data={{
                labels: analyticsData.progress.bySubject.labels,
                datasets: [{
                  label: 'Average Score (%)',
                  data: analyticsData.progress.bySubject.data,
                  backgroundColor: 'rgba(102, 126, 234, 0.7)',
                  borderColor: '#667eea',
                  borderWidth: 2,
                }]
              }}
              options={chartOptions}
            />
          </div>
        </div>

        {/* Learning Styles */}
        <div className="chart-container">
          <h3 className="chart-title">Learning Style Distribution</h3>
          <div style={{ height: '300px' }}>
            <Doughnut data={analyticsData.learningPatterns} options={chartOptions} />
          </div>
        </div>

        {/* Adaptive Learning Profile */}
        <div className="chart-container">
          <h3 className="chart-title">Learning Competencies</h3>
          <div style={{ height: '300px' }}>
            <Radar data={analyticsData.adaptiveLearning} options={radarOptions} />
          </div>
        </div>

        {/* Grade Level Performance */}
        <div className="chart-container">
          <h3 className="chart-title">Performance by Grade Level</h3>
          <div style={{ height: '300px' }}>
            <Bar
              data={{
                labels: analyticsData.progress.byGradeLevel.labels,
                datasets: [{
                  label: 'Average Progress (%)',
                  data: analyticsData.progress.byGradeLevel.data,
                  backgroundColor: 'rgba(16, 185, 129, 0.7)',
                  borderColor: '#10B981',
                  borderWidth: 2,
                }]
              }}
              options={chartOptions}
            />
          </div>
        </div>
      </div>

      {/* Detailed Insights */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem', marginTop: '2rem' }}>
        
        {/* Learning Recommendations */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">AI-Powered Insights</h3>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ padding: '1rem', backgroundColor: '#f0f9ff', borderLeft: '4px solid #0ea5e9', borderRadius: '6px' }}>
                <h4 style={{ color: '#0284c7', marginBottom: '0.5rem' }}>📊 Pattern Detected</h4>
                <p style={{ margin: 0, color: '#0c4a6e' }}>
                  Students perform 23% better on visual content compared to text-only lessons.
                </p>
              </div>
              
              <div style={{ padding: '1rem', backgroundColor: '#f0fdf4', borderLeft: '4px solid #22c55e', borderRadius: '6px' }}>
                <h4 style={{ color: '#16a34a', marginBottom: '0.5rem' }}>💡 Recommendation</h4>
                <p style={{ margin: 0, color: '#14532d' }}>
                  Consider adding more interactive visualizations to mathematics lessons.
                </p>
              </div>
              
              <div style={{ padding: '1rem', backgroundColor: '#fffbeb', borderLeft: '4px solid #f59e0b', borderRadius: '6px' }}>
                <h4 style={{ color: '#d97706', marginBottom: '0.5rem' }}>⚠️ Alert</h4>
                <p style={{ margin: 0, color: '#92400e' }}>
                  3 students showing declining engagement in the past week.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Top Performing Content */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Top Performing Content</h3>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {[
                { title: 'Interactive Math Quiz: Algebra Basics', score: 94, engagement: 96 },
                { title: 'Science Lab: Chemical Reactions', score: 91, engagement: 89 },
                { title: 'History Timeline: World War II', score: 88, engagement: 92 },
                { title: 'English Literature: Poetry Analysis', score: 86, engagement: 78 },
              ].map((content, index) => (
                <div key={index} style={{ 
                  padding: '1rem', 
                  border: '1px solid #e5e7eb', 
                  borderRadius: '8px',
                  backgroundColor: '#f9fafb'
                }}>
                  <h4 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>{content.title}</h4>
                  <div style={{ display: 'flex', gap: '2rem', fontSize: '0.875rem' }}>
                    <span>📊 Score: <strong>{content.score}%</strong></span>
                    <span>👥 Engagement: <strong>{content.engagement}%</strong></span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Analytics;
import React, { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import '../styles/App.css';

function Navigation() {
  const { user, logout } = useContext(AuthContext);

  return (
    <nav className="nav">
      <div className="nav-content">
        <div className="nav-brand">
          📚 EduPlatform Teacher
        </div>
        
        <ul className="nav-links">
          <li>
            <NavLink to="/dashboard">Dashboard</NavLink>
          </li>
          <li>
            <NavLink to="/lessons">Lessons</NavLink>
          </li>
          <li>
            <NavLink to="/students">Students</NavLink>
          </li>
          <li>
            <NavLink to="/analytics">Analytics</NavLink>
          </li>
        </ul>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ color: '#666' }}>
            Welcome, {user?.name || user?.email || 'Teacher'}
          </span>
          <button 
            className="btn btn-secondary btn-sm"
            onClick={logout}
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navigation;
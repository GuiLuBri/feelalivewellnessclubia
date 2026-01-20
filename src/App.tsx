import React, { useState } from 'react';
import Dashboard from './components/Dashboard';
import Login from './components/Login';
import { User } from './types';

function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('neuroflow_auth_user');
    if (!saved) return null;
    try {
      return JSON.parse(saved) as User;
    } catch {
      return null;
    }
  });

  const handleLogin = (nextUser: User) => {
    setUser(nextUser);
    localStorage.setItem('neuroflow_auth_user', JSON.stringify(nextUser));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('neuroflow_auth_user');
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return <Dashboard user={user} onLogout={handleLogout} />;
}

export default App;

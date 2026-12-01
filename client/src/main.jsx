import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { EnglishAuthProvider } from './context/EnglishAuthContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <EnglishAuthProvider>
          <App />
        </EnglishAuthProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

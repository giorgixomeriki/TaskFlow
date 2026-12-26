import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { EnglishAuthProvider } from './context/EnglishAuthContext.jsx';
import OfflineSync from './offline/OfflineSync.jsx';
import './index.css';

// Both free-tier APIs sleep when idle. Wake them together as soon as the app
// opens, instead of one after the other when each is first needed.
if (import.meta.env.PROD) {
  fetch('/wake/taskflow').catch(() => {});
  fetch('/wake/english').catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <EnglishAuthProvider>
          <App />
          <OfflineSync />
        </EnglishAuthProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

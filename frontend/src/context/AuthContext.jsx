import React, { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

export const API_URL = 'http://localhost:8000';

// Set base URL for all axios requests
axios.defaults.baseURL = API_URL;

export const AuthProvider = ({ children }) => {
  const [user, setUser]   = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  // ─────────────────────────────────────────────────────────────────────────
  // Axios global interceptor for 401 (Session Expiry / Auth Desync)
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        // Only trigger auto-logout on protected API endpoints, not the login routes
        if (error.response?.status === 401 && !error.config.url.includes('/api/auth/login')) {
          delete axios.defaults.headers.common['Authorization'];
          localStorage.removeItem('token');
          setUser(null);
          setToken(null);
          if (window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // On mount / token change — hydrate user profile
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      localStorage.setItem('token', token);

      if (!user) {
        axios.get('/api/auth/me')
          .then(res => {
            setUser(res.data);
            setLoading(false);
          })
          .catch(err => {
            console.error('[AuthContext] Failed to fetch /me on mount:', err);
            logout();
            setLoading(false);
          });
      } else {
        setLoading(false);
      }
    } else {
      delete axios.defaults.headers.common['Authorization'];
      localStorage.removeItem('token');
      setUser(null);
      setLoading(false);
    }
  }, [token]);

  // ─────────────────────────────────────────────────────────────────────────
  // LOGIN — returns login-specific errors only
  // ─────────────────────────────────────────────────────────────────────────
  const login = async (email, password) => {
    setLoading(true);
    try {
      const response = await axios.post('/api/auth/login', { email, password });
      const { access_token } = response.data;

      axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
      const profileResponse = await axios.get('/api/auth/me');

      localStorage.setItem('token', access_token);
      setUser(profileResponse.data);
      setToken(access_token);
      setLoading(false);

      return { success: true, role: profileResponse.data.role };
    } catch (error) {
      setLoading(false);
      const status = error.response?.status;
      const detail = error.response?.data?.detail;

      // Map specific HTTP status codes to login-specific messages
      if (status === 403 && detail?.includes('verified')) {
        return { success: false, error: 'Your email has not been verified. Please check your inbox.' };
      }
      if (status === 403 && detail?.includes('locked')) {
        return { success: false, error: 'Your account has been locked. Contact support.' };
      }
      if (status === 401 || status === 404) {
        return { success: false, error: detail || 'Invalid email or password.' };
      }
      return { success: false, error: detail || 'Login failed. Please try again.' };
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // REGISTER — completely isolated from login.
  // NEVER calls login() internally.
  // Returns registration-specific validation messages only.
  // ─────────────────────────────────────────────────────────────────────────
  const registerUser = async ({ email, password, fullName, role }) => {
    setLoading(true);
    try {
      const response = await axios.post('/api/auth/register', {
        email,
        password,
        full_name: fullName,
        role,
      });

      const { access_token, public_id, user } = response.data;
      
      // Auto-login newly registered user
      axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
      localStorage.setItem('token', access_token);
      setUser(user);
      setToken(access_token);
      setLoading(false);

      // Success
      return {
        success: true,
        publicId: public_id,
        role: user.role,
        message: 'Account created successfully!',
      };
    } catch (error) {
      setLoading(false);
      const status = error.response?.status;
      const detail = error.response?.data?.detail;

      // Map HTTP status codes to registration-specific messages
      if (status === 409) {
        return { success: false, field: 'email', error: 'An account with this email already exists.' };
      }
      if (status === 422) {
        // Validation errors — password complexity or missing fields
        return { success: false, field: 'password', error: detail || 'Please check your registration details.' };
      }
      if (status === 400) {
        return { success: false, field: 'general', error: detail || 'Registration failed. Please check your details.' };
      }
      return { success: false, field: 'general', error: detail || 'Registration failed. Try again.' };
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Face login
  // ─────────────────────────────────────────────────────────────────────────
  const loginWithFace = async (email, faceTemplate, gesture) => {
    setLoading(true);
    try {
      const response = await axios.post('/api/face/login', {
        email,
        encrypted_embedding: faceTemplate,
        liveness_gesture: gesture,
      });
      const { access_token } = response.data;

      axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
      const profileResponse = await axios.get('/api/auth/me');

      localStorage.setItem('token', access_token);
      setUser(profileResponse.data);
      setToken(access_token);
      setLoading(false);

      return { success: true, role: profileResponse.data.role };
    } catch (error) {
      setLoading(false);
      return {
        success: false,
        error: error.response?.data?.detail || 'Face verification failed.',
      };
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Passkey login
  // ─────────────────────────────────────────────────────────────────────────
  const loginWithPasskey = async (credentialJSON) => {
    setLoading(true);
    try {
      const response = await axios.post('/api/auth/webauthn/login', credentialJSON);
      const { access_token } = response.data;

      axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
      const profileResponse = await axios.get('/api/auth/me');

      localStorage.setItem('token', access_token);
      setUser(profileResponse.data);
      setToken(access_token);
      setLoading(false);

      return { success: true, role: profileResponse.data.role };
    } catch (error) {
      setLoading(false);
      return {
        success: false,
        error: error.response?.data?.detail || 'Passkey verification failed.',
      };
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Logout
  // ─────────────────────────────────────────────────────────────────────────
  const logout = () => {
    delete axios.defaults.headers.common['Authorization'];
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setLoading(false);
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      login,
      loginWithFace,
      loginWithPasskey,
      registerUser,
      // Keep legacy `register` alias pointing to registerUser so other
      // components that may still reference `register` don't break
      register: registerUser,
      logout,
      setUser,
      setToken,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

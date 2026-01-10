import React from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { FiAlertTriangle, FiRefreshCw } from 'react-icons/fi';

const ErrorContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  padding: 40px;
  text-align: center;
  background: var(--bg-surface);
  border-radius: 16px;
  margin: 20px;
`;

const ErrorIcon = styled.div`
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ff6b6b, #ee5a5a);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 24px;
  color: white;
`;

const ErrorTitle = styled.h2`
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0 0 12px 0;
`;

const ErrorMessage = styled.p`
  font-size: 1rem;
  color: var(--text-secondary);
  margin: 0 0 24px 0;
  max-width: 400px;
  line-height: 1.6;
`;

const RetryButton = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  background: var(--primary-color);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: var(--primary-hover);
    transform: translateY(-2px);
  }

  &:active {
    transform: translateY(0);
  }
`;

const ErrorDetails = styled.details`
  margin-top: 20px;
  padding: 16px;
  background: var(--bg-main);
  border-radius: 8px;
  text-align: left;
  max-width: 500px;
  width: 100%;

  summary {
    cursor: pointer;
    color: var(--text-secondary);
    font-size: 0.9rem;
  }

  pre {
    margin-top: 12px;
    padding: 12px;
    background: var(--bg-surface);
    border-radius: 4px;
    overflow-x: auto;
    font-size: 0.8rem;
    color: var(--red-color);
  }
`;

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });

    console.error('ErrorBoundary caught an error:', error, errorInfo);

  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <ErrorContainer>
          <ErrorIcon>
            <FiAlertTriangle size={36} />
          </ErrorIcon>
          <ErrorTitle>Oops! Terjadi Kesalahan</ErrorTitle>
          <ErrorMessage>
            Maaf, terjadi kesalahan yang tidak terduga. Silakan coba muat ulang halaman atau hubungi
            tim support jika masalah berlanjut.
          </ErrorMessage>
          <RetryButton onClick={this.handleRetry}>
            <FiRefreshCw size={18} />
            Coba Lagi
          </RetryButton>

          {import.meta.env.MODE === 'development' && this.state.error && (
            <ErrorDetails>
              <summary>Detail Error (Development Only)</summary>
              <pre>
                {this.state.error.toString()}
                {this.state.errorInfo?.componentStack}
              </pre>
            </ErrorDetails>
          )}
        </ErrorContainer>
      );
    }

    return this.props.children;
  }
}

ErrorBoundary.propTypes = {
  children: PropTypes.node.isRequired,
  fallback: PropTypes.node,
};

export default ErrorBoundary;

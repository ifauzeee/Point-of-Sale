import React, { Suspense } from 'react';
import PropTypes from 'prop-types';
import styled, { keyframes } from 'styled-components';

const spin = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

const LoadingContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: ${(props) => (props.$fullScreen ? '100vh' : '200px')};
  gap: 16px;
`;

const Spinner = styled.div`
  width: 40px;
  height: 40px;
  border: 3px solid var(--border-color);
  border-top-color: var(--primary-color);
  border-radius: 50%;
  animation: ${spin} 0.8s linear infinite;
`;

const LoadingText = styled.p`
  color: var(--text-secondary);
  font-size: 0.9rem;
  margin: 0;
`;

export const PageLoader = ({ fullScreen = false, text = 'Memuat...' }) => (
  <LoadingContainer $fullScreen={fullScreen}>
    <Spinner />
    <LoadingText>{text}</LoadingText>
  </LoadingContainer>
);

PageLoader.propTypes = {
  fullScreen: PropTypes.bool,
  text: PropTypes.string,
};

const LazyLoad = ({ children, fallback }) => (
  <Suspense fallback={fallback || <PageLoader />}>{children}</Suspense>
);

LazyLoad.propTypes = {
  children: PropTypes.node.isRequired,
  fallback: PropTypes.node,
};

export default LazyLoad;

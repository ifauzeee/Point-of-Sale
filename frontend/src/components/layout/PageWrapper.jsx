import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import styled from 'styled-components';
import PropTypes from 'prop-types';

const MotionContainer = styled(motion.div)`
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  height: 100%;
`;

const PageContainer = styled.div`
  padding: 30px;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;

  @media (max-width: 600px) {
    padding: 16px;
    padding-bottom: 20px;
  }
`;

const pageVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

const pageTransition = {
  duration: 0.2,
  ease: 'easeInOut',
};

const PageWrapper = ({ children }) => {
  return (
    <AnimatePresence mode="wait">
      <MotionContainer
        key="page-content-wrapper"
        initial="initial"
        animate="animate"
        exit="exit"
        variants={pageVariants}
        transition={pageTransition}
      >
        <PageContainer>{children}</PageContainer>
      </MotionContainer>
    </AnimatePresence>
  );
};

PageWrapper.propTypes = {
  children: PropTypes.node.isRequired,
};

export default PageWrapper;

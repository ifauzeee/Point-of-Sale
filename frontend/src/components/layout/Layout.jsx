import React from 'react';
import styled from 'styled-components';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';

const AppContainer = styled.div`
  display: flex;
  height: 100vh;
  width: 100vw;
  background-color: var(--bg-main);

  @media (max-width: 1024px) {
    flex-direction: column-reverse;
  }
`;

const ContentWrapper = styled.main`
  flex: 1;
  overflow-y: auto;

  @media (max-width: 1024px) {
    padding-bottom: 80px;
  }
`;

function Layout() {
  return (
    <AppContainer>
      <Sidebar />
      <ContentWrapper>
        <Outlet />
      </ContentWrapper>
    </AppContainer>
  );
}

export default Layout;

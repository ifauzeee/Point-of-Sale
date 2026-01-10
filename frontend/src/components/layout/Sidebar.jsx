import React, { useState, useEffect, useContext } from 'react';
import styled from 'styled-components';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  FiGrid,
  FiShoppingCart,
  FiPackage,
  FiLogOut,
  FiList,
  FiSettings,
  FiZap,
  FiPower,
  FiClock,
  FiFileText,
} from 'react-icons/fi';
import { jwtDecode } from 'jwt-decode';
import { BusinessContext } from '../../context/BusinessContext';

const SidebarContainer = styled.div`
  width: 250px;
  background-color: var(--bg-surface);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  padding: 25px 15px;
  height: 100vh;
  box-sizing: border-box;

  @media (max-width: 1024px) {
    width: 100%;
    height: auto;
    padding: 0;
    flex-direction: row;
    justify-content: space-around;
    align-items: center;
    border-right: none;
    border-top: 1px solid var(--border-color);
    position: fixed;
    bottom: 0;
    left: 0;
    z-index: 9999;
    background-color: var(--bg-surface);
    box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.05);
    padding-bottom: env(safe-area-inset-bottom);
  }
`;

const Logo = styled.h1`
  font-size: 1.8rem;
  font-weight: 700;
  color: var(--primary-color);
  text-align: center;
  margin-bottom: 30px;

  @media (max-width: 1024px) {
    display: none;
  }
`;

const NavList = styled.ul`
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-grow: 1;
  overflow-y: auto;

  @media (max-width: 1024px) {
    flex-direction: row;
    flex-grow: 1;
    overflow-y: visible;
    gap: 0;
    justify-content: space-evenly;
    height: 56px;
    align-items: stretch;
  }
`;

const NavItem = styled(NavLink)`
  display: flex;
  align-items: center;
  gap: 15px;
  color: var(--text-secondary);
  text-decoration: none;
  padding: 12px 20px;
  border-radius: 10px;
  font-weight: 500;
  position: relative;
  overflow: hidden;
  transition: all 0.2s ease-in-out;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    height: 0;
    width: 4px;
    background-color: var(--primary-color);
    transition: height 0.2s ease-in-out;
  }

  &:hover {
    background-color: var(--bg-main);
    color: var(--text-primary);
  }

  &.active {
    background-color: var(--bg-main);
    color: var(--text-primary);
    font-weight: 600;

    &::before {
      height: 60%;
    }
  }

  @media (max-width: 1024px) {
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: 8px 4px;
    min-width: 60px;
    height: 100%;
    gap: 2px;
    border-radius: 0;
    font-size: 0.65rem;

    & span {
      display: block;
      font-size: 0.6rem;
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 60px;
      text-align: center;
    }

    & svg {
      width: 22px;
      height: 22px;
      flex-shrink: 0;
    }

    &::before {
      display: none;
    }

    &.active {
      color: var(--primary-color);
      background-color: transparent;

      & svg {
        color: var(--primary-color);
      }

      & span {
        font-weight: 600;
      }
    }
  }
`;

const ActionButtonsContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: auto;

  @media (max-width: 1024px) {
    display: none;
  }
`;

const LogoutButton = styled.button`
  display: flex;
  align-items: center;
  gap: 15px;
  width: 100%;
  background: none;
  border: none;
  color: var(--text-secondary);
  padding: 12px 15px;
  border-radius: 8px;
  font-weight: 500;
  font-size: 1rem;
  font-family: 'Poppins', sans-serif;
  cursor: pointer;
  transition: all 0.2s ease-in-out;

  &:hover {
    background-color: var(--bg-main);
    color: var(--red-color);
  }

  @media (max-width: 1024px) {
    flex-direction: column;
    padding: 8px;
    font-size: 0.7rem;
    gap: 4px;
    width: auto;
  }
`;

function Sidebar() {
  const { settings } = useContext(BusinessContext);
  const navigate = useNavigate();
  const [localUserRole, setLocalUserRole] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const decoded = jwtDecode(token);
        setLocalUserRole(decoded.role?.toLowerCase());
      } catch (error) {
        console.error('Invalid token:', error);
      }
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const businessName = settings?.business_name || 'Smart POS';

  return (
    <>
      <SidebarContainer>
        <Logo>{businessName}</Logo>
        <NavList>
          <li>
            <NavItem to="/pos" end>
              <FiShoppingCart size={20} /> <span>Menu Kasir</span>
            </NavItem>
          </li>
          {localUserRole && localUserRole.toLowerCase() === 'admin' && (
            <>
              <li>
                <NavItem to="/dashboard">
                  <FiGrid size={20} /> <span>Beranda</span>
                </NavItem>
              </li>
              <li>
                <NavItem to="/products">
                  <FiPackage size={20} /> <span>Produk</span>
                </NavItem>
              </li>
              <li>
                <NavItem to="/history">
                  <FiList size={20} /> <span>Riwayat</span>
                </NavItem>
              </li>
              <li>
                <NavItem to="/reports">
                  <FiFileText size={20} /> <span>Laporan</span>
                </NavItem>
              </li>

              <li>
                <NavItem to="/quick-actions">
                  <FiZap size={20} /> <span>Lainnya</span>
                </NavItem>
              </li>
              <li>
                <NavItem to="/settings">
                  <FiSettings size={20} /> <span>Setelan</span>
                </NavItem>
              </li>
            </>
          )}
        </NavList>

        <ActionButtonsContainer>
          <LogoutButton onClick={handleLogout}>
            <FiLogOut size={20} /> Logout
          </LogoutButton>
        </ActionButtonsContainer>
      </SidebarContainer>
    </>
  );
}

export default Sidebar;
